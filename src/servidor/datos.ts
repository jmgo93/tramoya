import { DatabaseSync } from 'node:sqlite';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Campana } from '../dominio/tipos';
import { alDia } from '../dominio/base';
import type { Orden } from '../dominio/motor';

export interface Usuario { id: string; nombre: string; invitado: boolean }
export const azarId = (n = 12): string => randomBytes(n).toString('base64url').replace(/[-_]/g, 'x');
const huella = (t: string): string => createHash('sha256').update(t).digest('hex');
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const codigo = (n: number): string => { let s = ''; while (s.length < n) for (const b of randomBytes(n)) if (b < 248 && s.length < n) s += LETRAS[b % 31]; return s; };
const DIA = 864e5;

export const abrirDatos = (ruta: string) => {
  const db = new DatabaseSync(ruta);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS usuario(id TEXT PRIMARY KEY, nombre TEXT NOT NULL, cuenta TEXT UNIQUE, clave TEXT, creado INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS acceso(token TEXT PRIMARY KEY, usuario TEXT NOT NULL REFERENCES usuario ON DELETE CASCADE, caduca INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS campana(id TEXT PRIMARY KEY, codigo TEXT UNIQUE NOT NULL, nombre TEXT NOT NULL, estado TEXT NOT NULL, tocada INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS miembro(campana TEXT NOT NULL REFERENCES campana ON DELETE CASCADE, usuario TEXT NOT NULL REFERENCES usuario ON DELETE CASCADE, PRIMARY KEY(campana,usuario));
    CREATE TABLE IF NOT EXISTS suceso(campana TEXT NOT NULL REFERENCES campana ON DELETE CASCADE, n INTEGER NOT NULL, orden TEXT NOT NULL, actor TEXT NOT NULL, tipo TEXT NOT NULL, datos TEXT NOT NULL, creado INTEGER NOT NULL, PRIMARY KEY(campana,n), UNIQUE(campana,orden));
    CREATE TABLE IF NOT EXISTS instantanea(campana TEXT NOT NULL REFERENCES campana ON DELETE CASCADE, n INTEGER NOT NULL, tipo TEXT NOT NULL, estado BLOB NOT NULL, PRIMARY KEY(campana,n));
    CREATE TABLE IF NOT EXISTS pantalla(token TEXT PRIMARY KEY, campana TEXT NOT NULL REFERENCES campana ON DELETE CASCADE, creada INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS ajuste(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS gasto(campana TEXT NOT NULL, sesion INTEGER NOT NULL, usuario TEXT NOT NULL, modelo TEXT NOT NULL, entrada INTEGER NOT NULL, cache INTEGER NOT NULL, escribe INTEGER NOT NULL, salida INTEGER NOT NULL, usd REAL NOT NULL, creado INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS gasto_campana ON gasto(campana,sesion); CREATE INDEX IF NOT EXISTS gasto_creado ON gasto(creado);
    INSERT OR IGNORE INTO usuario VALUES('ia','Dirección (IA)',NULL,NULL,0);`);
  const q = <T>(sql: string) => { const s = db.prepare(sql); return { uno: (...p: (string | number | null | Uint8Array)[]) => s.get(...p) as T | undefined, todos: (...p: (string | number | null | Uint8Array)[]) => s.all(...p) as T[], haz: (...p: (string | number | null | Uint8Array)[]) => s.run(...p) }; };
  const S = {
    usuario: q<{ id: string; nombre: string; cuenta: string | null }>('SELECT id,nombre,cuenta FROM usuario WHERE id=?'), porCuenta: q<{ id: string; clave: string }>('SELECT id,clave FROM usuario WHERE cuenta=?'), alta: q('INSERT INTO usuario VALUES(?,?,?,?,?)'), consolida: q('UPDATE usuario SET cuenta=?,clave=? WHERE id=? AND cuenta IS NULL'),
    acceso: q<{ usuario: string }>('SELECT usuario FROM acceso WHERE token=? AND caduca>?'), nuevoAcceso: q('INSERT INTO acceso VALUES(?,?,?)'), quitaAcceso: q('DELETE FROM acceso WHERE token=? OR caduca<?'),
    lee: q<{ estado: string }>('SELECT estado FROM campana WHERE id=?'), porCodigo: q<{ id: string }>('SELECT id FROM campana WHERE codigo=?'), crea: q('INSERT INTO campana VALUES(?,?,?,?,?)'), graba: q('UPDATE campana SET estado=?,nombre=?,tocada=? WHERE id=?'), borra: q('DELETE FROM campana WHERE id=?'),
    mias: q<{ id: string; nombre: string; tocada: number }>('SELECT c.id,c.nombre,c.tocada FROM campana c JOIN miembro m ON m.campana=c.id WHERE m.usuario=? ORDER BY c.tocada DESC'), une: q('INSERT OR IGNORE INTO miembro VALUES(?,?)'), saca: q('DELETE FROM miembro WHERE campana=? AND usuario=?'),
    suceso: q('INSERT INTO suceso VALUES(?,?,?,?,?,?,?)'), hubo: q<{ n: number }>('SELECT n FROM suceso WHERE campana=? AND orden=?'),
    foto: q('INSERT OR REPLACE INTO instantanea VALUES(?,?,?,?)'), ultima: q<{ n: number; tipo: string; estado: Uint8Array }>('SELECT n,tipo,estado FROM instantanea WHERE campana=? ORDER BY n DESC LIMIT 1'), quitaFoto: q('DELETE FROM instantanea WHERE campana=? AND n=?'), poda: q('DELETE FROM instantanea WHERE campana=? AND n NOT IN (SELECT n FROM instantanea WHERE campana=? ORDER BY n DESC LIMIT 50)'),
    ajuste: q<{ v: string }>('SELECT v FROM ajuste WHERE k=?'), ponAjuste: q('INSERT OR REPLACE INTO ajuste VALUES(?,?)'), admin: q<{ id: string }>('SELECT id FROM usuario WHERE cuenta IS NOT NULL ORDER BY creado,rowid LIMIT 1'),
    apunta: q('INSERT INTO gasto VALUES(?,?,?,?,?,?,?,?,?,?)'), gasto: q<{ usd: number; n: number }>('SELECT COALESCE(SUM(usd),0) usd,COUNT(*) n FROM gasto WHERE campana=? AND sesion=?'), mes: q<{ usd: number }>('SELECT COALESCE(SUM(usd),0) usd FROM gasto WHERE creado>=?'),
    nuevaPantalla: q('INSERT INTO pantalla VALUES(?,?,?)'), pantalla: q<{ campana: string }>('SELECT campana FROM pantalla WHERE token=?'), sueltaPantallas: q('DELETE FROM pantalla WHERE campana=?'),
  };
  const junto = <T>(f: () => T): T => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const cifra = (clave: string, sal = randomBytes(16).toString('hex')): string => `${sal}:${scryptSync(clave, sal, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex')}`;
  const FALSA = cifra('no existe');
  const acceso = (id: string): string => { const t = randomBytes(32).toString('base64url'); S.nuevoAcceso.haz(huella(t), id, Date.now() + 60 * DIA); return t; };
  const usuario = (id: string): Usuario | null => { const u = S.usuario.uno(id); return u ? { id: u.id, nombre: u.nombre, invitado: !u.cuenta } : null; };
  return {
    usuario, acceso,
    quien: (token: string): Usuario | null => { const a = token ? S.acceso.uno(huella(token), Date.now()) : undefined; return a ? usuario(a.usuario) : null; },
    sale: (token: string): void => { S.quitaAcceso.haz(huella(token), Date.now()); },
    alta: (nombre: string, cuenta: string | null, clave: string | null): string | null => { if (cuenta && S.porCuenta.uno(cuenta)) return null; const id = azarId(); S.alta.haz(id, nombre, cuenta, clave ? cifra(clave) : null, Date.now()); return id; },
    consolida: (id: string, cuenta: string, clave: string): boolean => !S.porCuenta.uno(cuenta) && Number(S.consolida.haz(cuenta, cifra(clave), id).changes) > 0,
    entra: (cuenta: string, clave: string): string | null => { const u = S.porCuenta.uno(cuenta); const g = u?.clave ?? FALSA; const ok = timingSafeEqual(Buffer.from(cifra(clave, g.split(':')[0])), Buffer.from(g)); return ok && u ? u.id : null; },
    mias: (id: string) => S.mias.todos(id),
    lee: (id: string): Campana | null => { const r = S.lee.uno(id); return r ? alDia(JSON.parse(r.estado) as Campana) : null; },
    porCodigo: (c: string): string | null => S.porCodigo.uno(c)?.id ?? null,
    crea: (c: Campana): void => junto(() => { S.crea.haz(c.id, c.codigo, c.n, JSON.stringify(c), Date.now()); for (const m of c.miembros) S.une.haz(c.id, m.id); }),
    borra: (id: string): void => { S.borra.haz(id); },
    /** Guarda una orden, su resultado y, si se puede deshacer, el estado anterior. */
    graba: (antes: Campana, c: Campana, o: Orden & { id: string }, actor: string, deshacible: boolean): void => junto(() => {
      S.suceso.haz(c.id, c.v, `${actor}:${o.id}`, actor, o.tipo, JSON.stringify(o.datos), Date.now()); S.graba.haz(JSON.stringify(c), c.n, Date.now(), c.id);
      if (deshacible) { S.foto.haz(c.id, c.v, o.tipo, gzipSync(JSON.stringify({ ...antes, mensajes: [], historial: [] }), { level: 3 })); S.poda.haz(c.id, c.id); }
      for (const m of c.miembros) if (!antes.miembros.some(k => k.id === m.id)) S.une.haz(c.id, m.id); for (const m of antes.miembros) if (!c.miembros.some(k => k.id === m.id)) S.saca.haz(c.id, m.id);
    }),
    hubo: (c: string, actor: string, id: string): boolean => !!S.hubo.uno(c, `${actor}:${id}`),
    ultima: (c: string): string | null => S.ultima.uno(c)?.tipo ?? null,
    anterior: (id: string): { c: Campana; quita(): void } | null => { const r = S.ultima.uno(id); return r ? { c: alDia(JSON.parse(gunzipSync(r.estado).toString()) as Campana), quita: () => { S.quitaFoto.haz(id, r.n); } } : null; },
    nuevaPantalla: (c: string): string => { const t = randomBytes(32).toString('base64url'); S.nuevaPantalla.haz(huella(t), c, Date.now()); return t; },
    pantalla: (t: string): string | null => S.pantalla.uno(huella(t))?.campana ?? null, sueltaPantallas: (c: string): void => { S.sueltaPantallas.haz(c); },
    /** Quien creó la primera cuenta administra el servidor. */
    admin: (id: string): boolean => S.admin.uno()?.id === id,
    ajuste: (k: string): unknown => { const r = S.ajuste.uno(k); return r ? JSON.parse(r.v) as unknown : null; }, ponAjuste: (k: string, v: unknown): void => { S.ponAjuste.haz(k, JSON.stringify(v)); },
    apuntaGasto: (campana: string, sesion: number, usuario: string, modelo: string, u: { entrada: number; cache: number; escribe: number; salida: number }, usd: number): void => { S.apunta.haz(campana, sesion, usuario, modelo, u.entrada, u.cache, u.escribe, u.salida, usd, Date.now()); },
    gasto: (campana: string, sesion: number): { usd: number; n: number } => S.gasto.uno(campana, sesion)!, gastoMes: (): number => { const d = new Date(); return S.mes.uno(new Date(d.getFullYear(), d.getMonth(), 1).getTime())!.usd; },
    cierra: (): void => db.close(),
  };
};
export type Datos = ReturnType<typeof abrirDatos>;
