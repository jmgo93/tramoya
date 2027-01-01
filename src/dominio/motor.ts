import type { Accion, Aspecto, Campana, Como, Ficha, Id, Lado, Papel, Reglas, Rol, Tablero, TipoAccion, Tirada, Trazo, Zona } from './tipos';
import { ErrorRegla } from './tipos';
import { escenaNueva, fichaNueva, tableroNuevo } from './base';

export interface Actor { id: Id; n: string; rol: Rol }
export interface Mundo { dado(): number; uid(): Id; ahora: number }
export interface Orden { tipo: string; datos: Record<string, unknown> }

const falla = (t: string): never => { throw new ErrorRegla(t); };
const exige: (v: unknown, t: string) => asserts v = (v, t) => { if (!v) falla(t); };

// ---------- lectura segura de lo que llega de la red
type D = Record<string, unknown>;
const obj = (v: unknown): D => (v && typeof v === 'object' && !Array.isArray(v) ? v as D : falla('Datos no válidos'));
const txt = (v: unknown, max = 200, vacio = true): string => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim() : falla('Falta un texto'); exige(vacio || s, 'Falta un texto'); exige(s.length <= max, `Texto demasiado largo. Máximo: ${max}`); return s; };
const num = (v: unknown, a: number, b: number): number => { const n = Number(v); exige(Number.isInteger(n) && n >= a && n <= b, `Número fuera de rango (${a} a ${b})`); return n; };
const lista = (v: unknown, max = 60): unknown[] => { const l = Array.isArray(v) ? v : falla('Falta una lista'); exige(l.length <= max, 'Lista demasiado larga'); return l; };
const uno = <T extends string>(v: unknown, l: readonly T[]): T => l.includes(v as T) ? v as T : falla('Opción no válida');
const clave = (v: unknown): Id => { const s = txt(v, 60, false); exige(/^[\w:-]+$/.test(s) && !['__proto__', 'constructor', 'prototype'].includes(s), 'Identificador no válido'); return s; };
const RUTA = { imagen: /^\/(archivo|demo)\/[\w-]{1,60}\.(jpg|png|webp)$/, audio: /^\/(archivo|demo)\/[\w-]{1,60}\.(mp3|m4a|ogg|weba|wav)$/, video: /^\/(archivo|demo)\/[\w-]{1,60}\.(mp4|webm)$/, json: /^\/(archivo|demo)\/[\w-]{1,60}\.json$/ };
const ruta = (v: unknown, k: keyof typeof RUTA): string | null => { if (v === null || v === '' || v === undefined) return null; const s = txt(v, 120); exige(RUTA[k].test(s), 'Archivo no válido'); return s; };
const dec = (v: unknown, a: number, b: number): number => { const n = Number(v); exige(Number.isFinite(n), 'Número no válido'); return Math.round(Math.max(a, Math.min(b, n)) * 1e4) / 1e4; };
const img = (v: unknown): string | null => { if (v === null || v === '' || v === undefined) return null; const s = txt(v, 120); exige(RUTA.imagen.test(s), 'Imagen no válida'); return s; };

// ---------- consultas
export const total = (t: Tirada): number => t.nivel + t.dados.reduce((a, b) => a + b, 0) + t.bonos.reduce((a, b) => a + b.v, 0);
export const casillas = (f: Ficha, r: Reglas, pista: Id): number => { const p = r.pistas.find(x => x.id === pista); if (!p) return 0; const n = p.hab ? f.habs[p.hab] ?? 0 : 0; return p.base + (n >= 3 ? 3 : n >= 1 ? 1 : 0); };
export const huecos = (f: Ficha, r: Reglas, tipo: Id): number => { const menor = [...r.consecuencias].sort((a, b) => a.valor - b.valor)[0]; const extra = tipo === menor?.id ? r.pistas.filter(p => p.hab && (f.habs[p.hab] ?? 0) >= 5).length : 0; return (r.consecuencias.some(c => c.id === tipo) ? 1 : 0) + extra; };
export const recuperacion = (f: Ficha, r: Reglas): number => Math.max(1, r.recuperacion - Math.max(0, f.proezas.length - r.proezasGratis));
export const nivel = (r: Reglas, v: number): string => r.escala[String(Math.max(-4, Math.min(8, v)))] ?? '';
export const avisosFicha = (f: Ficha, r: Reglas): string[] => {
  const o: string[] = []; const cuenta = (n: number): number => Object.entries(f.habs).filter(([k, v]) => v === n && r.habilidades.some(h => h.id === k)).length;
  for (const [n, c] of r.piramide) if (cuenta(n) !== c) o.push(`Habilidades a +${n}: ${cuenta(n)} de ${c}`);
  if (r.piramide.length) { const max = Math.max(...r.piramide.map(x => x[0])); const pasa = Object.values(f.habs).filter(v => v > max).length; if (pasa) o.push(`${pasa} por encima de +${max}`); }
  if (r.recuperacion - (f.proezas.length - r.proezasGratis) < 1) o.push('Demasiadas proezas: la recuperación no puede bajar de 1'); return o;
};
export interface Hallado { a: Aspecto; dueno: Ficha | null; quita(): void }
/** Todos los aspectos que hay en juego. Las consecuencias también lo son. */
export const aspectos = (c: Campana): Hallado[] => {
  const e = c.escenas.find(x => x.id === c.escena); const de = (l: Aspecto[], dueno: Ficha | null): Hallado[] => l.filter(a => a.t).map(a => ({ a, dueno, quita: () => { l.splice(l.indexOf(a), 1); } }));
  return [...(e ? [...de(e.aspectos, null), ...e.zonas.flatMap(z => de(z.aspectos, null))] : []), ...c.fichas.filter(f => f.clase === 'pj' || f.enEscena).flatMap(f => de(f.aspectos, f))];
};
export const visiblePj = (f: Ficha): boolean => f.clase === 'pj' || f.enEscena;
export const nombrePublico = (f: Ficha): string => f.clase === 'pj' || f.revelado ? f.n : f.alias || 'Alguien';
export const canalPrivado = (ids: Id[]): string => 'p:' + [...new Set(ids)].sort().join(',');
export const enCanal = (canal: string, id: Id, rol: Rol): boolean => canal === 'escena' || canal === 'mesa' || (canal === 'direccion' ? rol === 'master' : canal.startsWith('p:') && canal.slice(2).split(',').includes(id));

// ---------- ayudas de las órdenes
interface Ctx { c: Campana; q: Actor; m: Mundo; d: D }
const ficha = (c: Campana, id: unknown): Ficha => c.fichas.find(f => f.id === id) ?? falla('Ese personaje no existe');
const esMaster = (q: Actor): boolean => q.rol === 'master';
const manda = ({ q }: Ctx): void => exige(esMaster(q), 'Solo puede hacerlo quien dirige');
/** Con la IA al mando, quien organiza la mesa conserva lo que no toca la historia. */
export const organiza = (c: Campana, q: Actor): boolean => esMaster(q) || c.ia?.anfitrion === q.id;
const gestiona = ({ c, q }: Ctx): void => exige(organiza(c, q), 'Solo puede hacerlo quien organiza la mesa');
const IA = 'ia';
const suya = ({ q }: Ctx, f: Ficha): void => exige(esMaster(q) || f.dueno === q.id, 'Ese personaje no es tuyo');
const impulso = (x: Ctx, t: string): void => { const e = x.c.escenas.find(s => s.id === x.c.escena); e?.aspectos.push({ id: x.m.uid(), t, gratis: 1, efimero: true }); };
const tira = (x: Ctx, f: Ficha, hab: unknown, proezas: unknown, extra: unknown, accion: TipoAccion | 'defender'): Tirada => {
  const h = hab ? x.c.reglas.habilidades.find(k => k.id === hab) ?? falla('Esa habilidad no existe') : null; const bonos: Tirada['bonos'] = [];
  for (const id of new Set(lista(proezas ?? [], 10))) { const p = f.proezas.find(q => q.id === id) ?? falla('Esa proeza no existe'); exige(p.bono && (!p.hab || p.hab === h?.id) && (!p.accion || p.accion === accion), `«${p.n}» no se aplica a esta tirada`); bonos.push({ n: p.n, v: p.bono }); }
  const e = num(extra ?? 0, -8, 8); if (e) bonos.push({ n: 'Ajuste', v: e });
  return { quien: f.id, hab: h?.id ?? null, nivel: h ? f.habs[h.id] ?? 0 : 0, dados: [0, 0, 0, 0].map(() => x.m.dado()), bonos, repetidas: 0 };
};
const guardaHecha = (c: Campana, a: Accion): void => { a.fase = 'hecha'; c.historial = [structuredClone(a), ...c.historial].slice(0, 40); if (c.conflicto && c.conflicto.participan.includes(a.a.quien) && !c.conflicto.hechos.includes(a.a.quien)) c.conflicto.hechos.push(a.a.quien); };
const finEscena = (c: Campana): void => {
  if (c.conflicto) { for (const [id, n] of Object.entries(c.conflicto.deuda)) { const f = c.fichas.find(y => y.id === id); if (f) f.destino += n; } c.conflicto = null; }
  for (const f of c.fichas) { f.marcas = {}; if (f.clase === 'pj') f.fuera = false; } for (const e of c.escenas) e.aspectos = e.aspectos.filter(a => !a.efimero); c.accion = null;
};
const leeAspectos = (v: unknown, x: Ctx, antes: Aspecto[], master: boolean): Aspecto[] => lista(v, 20).map(k => { const o = obj(k), id = o.id ? clave(o.id) : x.m.uid(), a = antes.find(y => y.id === id); return { id, t: txt(o.t, 160), ...(o.clase ? { clase: txt(o.clase, 40) } : {}), gratis: master ? num(o.gratis ?? 0, 0, 9) : a?.gratis ?? 0, ...((master ? o.oculto : a?.oculto) ? { oculto: true } : {}), ...(a?.efimero ? { efimero: true } : {}) }; });
/** Pone en el tablero a quienes están en la escena y aún no tienen sitio. */
const coloca = (c: Campana): void => {
  const t = c.tableros.find(k => k.id === c.tablero); if (!t) return; const pon = (l: Ficha[], y: number): void => { const n = l.filter(f => !t.fichas[f.id]); n.forEach((f, i) => { t.fichas[f.id] = [Math.min(.95, Math.max(.05, .5 + (i - (n.length - 1) / 2) * .11)), y]; }); };
  pon(c.fichas.filter(f => f.clase === 'pj' && (f.dueno || c.tutorial)), .86); pon(c.fichas.filter(f => f.clase === 'pnj' && f.enEscena), .16);
};
const tablero = (c: Campana, id: unknown): Tablero => c.tableros.find(t => t.id === id) ?? falla('Ese tablero no existe');
const suena = (x: Ctx, url: string, t: string): void => { x.c.sonido = { id: x.m.uid(), url, t }; };
const leeHabs = (v: unknown, r: Reglas): Record<Id, number> => { const o = obj(v), s: Record<Id, number> = {}; for (const h of r.habilidades) { const n = num(o[h.id] ?? 0, -4, 8); if (n) s[h.id] = n; } return s; };

// ---------- órdenes
const ORDENES: Record<string, (x: Ctx) => void> = {
  // campaña
  'campana.ajusta': x => { manda(x); const { c, d } = x; if ('n' in d) c.n = txt(d.n, 80, false); if ('hora' in d) c.hora = txt(d.hora, 60); if ('masterLee' in d) { const v = d.masterLee === true; if (v !== c.masterLee) { c.masterLee = v; c.mensajes.push({ id: x.m.uid(), canal: 'mesa', autor: '', como: { k: 'narrador' }, n: 'Aviso de la mesa', img: null, txt: v ? 'Desde ahora, quien dirige puede leer los privados entre jugadores. Los anteriores siguen siendo privados.' : 'Desde ahora, quien dirige no puede leer los privados entre jugadores.', ts: x.m.ahora, vm: true }); } } },
  'campana.pausa': ({ c, q, d }) => { exige(q.rol !== 'espectador', 'No puedes hacer eso'); c.pausa = d.si === true; },
  'miembro.rol': x => { gestiona(x); const m = x.c.miembros.find(k => k.id === x.d.id) ?? falla('No está en la mesa'); exige(m.id !== x.q.id, 'No puedes cambiar tu propio papel'); exige(m.id !== IA && !(x.c.ia && x.d.rol === 'master'), 'Ahora dirige la IA'); m.rol = uno(x.d.rol, ['master', 'jugador', 'espectador'] as const); },
  'miembro.echa': x => { gestiona(x); exige(x.d.id !== x.q.id, 'No puedes echarte'); exige(x.d.id !== IA, 'Para eso, toma tú la dirección'); x.c.miembros = x.c.miembros.filter(m => m.id !== x.d.id); for (const f of x.c.fichas) if (f.dueno === x.d.id) f.dueno = null; },
  'reglas.guarda': x => {
    manda(x); const { c, d } = x, r = obj(d.reglas); const ids = (l: { id: Id }[]): void => exige(new Set(l.map(k => k.id)).size === l.length, 'Hay dos elementos con el mismo identificador');
    const habilidades = lista(r.habilidades, 60).map(k => { const o = obj(k); return { id: o.id ? clave(o.id) : x.m.uid(), n: txt(o.n, 40, false), nota: txt(o.nota ?? '', 160) }; }); ids(habilidades); exige(habilidades.length, 'Hace falta al menos una habilidad');
    const pistas = lista(r.pistas, 8).map(k => { const o = obj(k); const hab = o.hab ? clave(o.hab) : null; exige(!hab || habilidades.some(h => h.id === hab), 'Una pista de estado depende de una habilidad que ya no existe'); return { id: o.id ? clave(o.id) : x.m.uid(), n: txt(o.n, 40, false), hab, base: num(o.base, 1, 12) }; }); ids(pistas); exige(pistas.length, 'Hace falta al menos una pista de estado');
    const consecuencias = lista(r.consecuencias, 8).map(k => { const o = obj(k); return { id: o.id ? clave(o.id) : x.m.uid(), n: txt(o.n, 40, false), valor: num(o.valor, 1, 12) }; }); ids(consecuencias);
    const usada = c.fichas.find(f => f.consecuencias.some(k => !consecuencias.some(t => t.id === k.tipo))); exige(!usada, `${usada?.n} tiene una consecuencia de un tipo que quieres borrar`); exige(!c.accion || c.accion.fase === 'hecha', 'Termina antes la acción en curso');
    const piramide = lista(r.piramide, 10).map(k => { const [a, b] = lista(k, 2); return [num(a, 1, 8), num(b, 1, 20)] as [number, number]; });
    c.reglas = { n: txt(r.n, 60, false), habilidades, piramide, pistas, consecuencias, escala: Object.fromEntries(Array.from({ length: 13 }, (_, i) => String(i - 4)).map(k => [k, txt(obj(r.escala)[k] ?? '', 30)])), recuperacion: num(r.recuperacion, 1, 10), proezasGratis: num(r.proezasGratis, 0, 10), pistasEsenciales: r.pistasEsenciales === true };
    for (const f of c.fichas) { f.habs = Object.fromEntries(Object.entries(f.habs).filter(([k]) => habilidades.some(h => h.id === k))); f.recuperacion = recuperacion(f, c.reglas); for (const k of Object.keys(f.marcas)) f.marcas[k] = Math.min(f.marcas[k]!, casillas(f, c.reglas, k)); }
  },
  'sesion.empieza': x => { gestiona(x); x.c.sesion++; for (const f of x.c.fichas) if (f.clase === 'pj') f.destino = Math.max(f.destino, f.recuperacion); x.c.destinoMaster = x.c.fichas.filter(f => f.clase === 'pj' && f.dueno).length; },
  // personajes
  'ficha.crea': x => { const { c, q, d } = x, clase = uno(d.clase, ['pj', 'pnj'] as const); if (!esMaster(q)) { exige(q.rol === 'jugador' && clase === 'pj', 'Solo puede hacerlo quien dirige'); exige(!c.fichas.some(f => f.dueno === q.id), 'Ya tienes un personaje'); } exige(c.fichas.length < 200, 'Demasiados personajes'); const f = fichaNueva(x.m.uid(), clase, txt(d.n, 60, false), c.reglas); if (!esMaster(q)) f.dueno = q.id; c.fichas.push(f); },
  'ficha.toma': ({ c, q, d }) => { const f = ficha(c, d.id); exige(q.rol === 'jugador' && f.clase === 'pj' && !f.dueno, 'Ese personaje ya tiene jugador'); exige(!c.fichas.some(k => k.dueno === q.id), 'Ya tienes un personaje'); f.dueno = q.id; },
  'ficha.asigna': x => { gestiona(x); const f = ficha(x.c, x.d.id); exige(f.clase === 'pj', 'Los PNJ los lleva quien dirige'); const a = x.d.dueno ? clave(x.d.dueno) : null; exige(!a || x.c.miembros.some(m => m.id === a), 'No está en la mesa'); f.dueno = a; },
  'ficha.guarda': x => {
    const { c, q, d } = x, f = ficha(c, d.id), g = esMaster(q); suya(x, f); const libre = g || c.sesion === 0;
    if ('n' in d) f.n = txt(d.n, 60, false); if ('desc' in d) f.desc = txt(d.desc, 1500); if ('img' in d) f.img = img(d.img); if ('notas' in d) f.notas = txt(d.notas, 5000);
    if ('aspectos' in d) { exige(libre, 'Con la partida empezada, los aspectos los cambia quien dirige'); f.aspectos = leeAspectos(d.aspectos, x, f.aspectos, g); }
    if ('habs' in d) { exige(libre, 'Con la partida empezada, las habilidades las cambia quien dirige'); f.habs = leeHabs(d.habs, c.reglas); }
    if ('proezas' in d) { exige(libre, 'Con la partida empezada, las proezas las cambia quien dirige'); f.proezas = lista(d.proezas, 12).map(k => { const o = obj(k), hab = o.hab ? clave(o.hab) : ''; exige(!hab || c.reglas.habilidades.some(h => h.id === hab), 'Esa habilidad no existe'); const bono = num(o.bono ?? 0, 0, 4); return { id: o.id ? clave(o.id) : x.m.uid(), n: txt(o.n, 60, false), t: txt(o.t ?? '', 400), ...(hab ? { hab } : {}), ...(o.accion ? { accion: uno(o.accion, ['superar', 'ventaja', 'atacar', 'defender'] as const) } : {}), ...(bono ? { bono } : {}) }; }); const antes = f.recuperacion; f.recuperacion = recuperacion(f, c.reglas); if (c.sesion === 0 && f.clase === 'pj' && f.destino === antes) f.destino = f.recuperacion; }
    if (g) { if ('alias' in d) f.alias = txt(d.alias, 60); if ('secreto' in d) f.secreto = txt(d.secreto, 4000); if ('revelado' in d) f.revelado = d.revelado === true; if ('enEscena' in d) { f.enEscena = d.enEscena === true; coloca(c); } if ('voz' in d) { const v = obj(d.voz); f.voz = { tono: dec(v.tono, -12, 12), velocidad: dec(v.velocidad, .5, 2), caracter: uno(v.caracter, ['limpio', 'telefono', 'radio', 'fantasma', 'monstruo', 'cueva'] as const), eco: dec(v.eco, 0, 1) }; } if ('frases' in d) f.frases = lista(d.frases, 40).map(k => { const o = obj(k); return { id: o.id ? clave(o.id) : x.m.uid(), t: txt(o.t, 500, false), voz: ruta(o.voz, 'audio') }; }); if ('fuera' in d) f.fuera = d.fuera === true; }
  },
  'ficha.borra': x => { manda(x); const f = ficha(x.c, x.d.id); exige(!x.c.accion || x.c.accion.fase === 'hecha' || (x.c.accion.a.quien !== f.id && x.c.accion.objetivo !== f.id), 'Está en la acción en curso'); x.c.fichas = x.c.fichas.filter(k => k !== f); if (x.c.accion && (x.c.accion.a.quien === f.id || x.c.accion.objetivo === f.id)) x.c.accion = null; if (x.c.conflicto) { x.c.conflicto.participan = x.c.conflicto.participan.filter(i => i !== f.id); if (x.c.conflicto.turno === f.id) x.c.conflicto.turno = null; } x.c.forzar = x.c.forzar.filter(k => k.para !== f.id); x.c.peticiones = x.c.peticiones.filter(k => k.para !== f.id); for (const e of x.c.escenas) e.pnjs = e.pnjs.filter(i => i !== f.id); if (x.c.pantalla.k === 'retrato' && x.c.pantalla.id === f.id) x.c.pantalla = { k: 'escena' }; },
  'ficha.marca': x => { const f = ficha(x.c, x.d.id); suya(x, f); const p = clave(x.d.pista); f.marcas[p] = num(x.d.n, 0, casillas(f, x.c.reglas, p)); },
  'ficha.destino': x => { manda(x); const f = ficha(x.c, x.d.id); f.destino = num(f.destino + num(x.d.d, -5, 5), 0, 30); },
  'ficha.mueve': x => { const f = ficha(x.c, x.d.id); suya(x, f); const e = x.c.escenas.find(k => k.id === x.c.escena); exige(!x.d.zona || e?.zonas.some(z => z.id === x.d.zona), 'Esa zona no existe'); f.zona = x.d.zona ? clave(x.d.zona) : null; },
  'consecuencia.trata': x => { manda(x); const k = ficha(x.c, x.d.id).consecuencias.find(y => y.id === x.d.cons) ?? falla('No existe'); k.tratada = true; const a = ficha(x.c, x.d.id).aspectos.find(y => y.id === k.id); if (x.d.t) { k.t = txt(x.d.t, 160, false); if (a) a.t = k.t; } },
  'consecuencia.quita': x => { manda(x); const f = ficha(x.c, x.d.id); f.consecuencias = f.consecuencias.filter(y => y.id !== x.d.cons); f.aspectos = f.aspectos.filter(y => y.id !== x.d.cons); },
  // escenas
  'escena.guarda': x => {
    manda(x); const { c, d } = x; const id = d.id ? clave(d.id) : x.m.uid(); let e = c.escenas.find(k => k.id === id); if (!e) { exige(c.escenas.length < 200, 'Demasiadas escenas'); e = escenaNueva(id); c.escenas.push(e); }
    if ('t' in d || !e.t) e.t = txt(d.t, 100, false); if ('leer' in d) e.leer = txt(d.leer, 4000); if ('secreto' in d) e.secreto = txt(d.secreto, 8000); if ('img' in d) e.img = img(d.img); if ('voz' in d) e.voz = ruta(d.voz, 'audio'); if ('ambiente' in d) e.ambiente = ruta(d.ambiente, 'audio'); if ('tablero' in d) e.tablero = d.tablero ? tablero(c, d.tablero).id : null; if ('aspectos' in d) e.aspectos = leeAspectos(d.aspectos, x, e.aspectos, true).filter(a => a.t);
    if ('zonas' in d) { const antes = e.zonas; e.zonas = lista(d.zonas, 12).map((k): Zona => { const o = obj(k), zid = o.id ? clave(o.id) : x.m.uid(); return { id: zid, n: txt(o.n, 60, false), aspectos: leeAspectos(o.aspectos ?? [], x, antes.find(z => z.id === zid)?.aspectos ?? [], true).filter(a => a.t) }; }); for (const f of c.fichas) if (f.zona && antes.some(z => z.id === f.zona) && !e.zonas.some(z => z.id === f.zona)) f.zona = null; }
    if ('pnjs' in d) e.pnjs = lista(d.pnjs).map(k => ficha(c, k).id);
  },
  'escena.pon': x => { manda(x); const { c, d } = x, e = c.escenas.find(k => k.id === d.id) ?? falla('Esa escena no existe'); finEscena(c); c.peticiones = []; c.forzar = []; c.escena = e.id; c.destinoMaster = c.fichas.filter(f => f.clase === 'pj' && f.dueno).length; for (const f of c.fichas) { f.zona = null; if (f.clase === 'pnj') { f.enEscena = e.pnjs.includes(f.id); } } c.pantalla = { k: 'escena' }; if (e.tablero) c.tablero = e.tablero; coloca(c); c.ambiente = e.ambiente ? { url: e.ambiente, vol: c.ambiente?.vol ?? .4 } : null; c.sonido = null; if (e.voz) suena(x, e.voz, e.t); },
  'escena.borra': x => { manda(x); exige(x.c.escena !== x.d.id, 'Es la escena actual'); x.c.escenas = x.c.escenas.filter(e => e.id !== x.d.id); for (const p of x.c.papeles) if (p.escena === x.d.id) p.escena = null; for (const t of x.c.tableros) for (const l of t.lugares) if (l.escena === x.d.id) l.escena = null; },
  // tableros
  'tablero.guarda': x => {
    manda(x); const { c, d } = x; const id = d.id ? clave(d.id) : x.m.uid(); let t = c.tableros.find(k => k.id === id); if (!t) { exige(c.tableros.length < 60, 'Demasiados tableros'); t = tableroNuevo(id); c.tableros.push(t); }
    if ('t' in d || !t.t) t.t = txt(d.t, 80, false); if ('img' in d) { t.img = img(d.img); t.publica = null; } if ('publica' in d) t.publica = img(d.publica); if ('w' in d) t.w = num(d.w, 100, 8000); if ('h' in d) t.h = num(d.h, 100, 8000); if ('credito' in d) t.credito = txt(d.credito, 200); if ('fuente' in d) t.fuente = ruta(d.fuente, 'json'); if ('estilo' in d) t.estilo = txt(d.estilo, 200); if ('rejilla' in d) t.rejilla = num(d.rejilla, 0, 80); if ('libre' in d) t.libre = d.libre === true;
    if ('tapas' in d) { t.tapas = lista(d.tapas, 60).map(k => { const o = obj(k); return { id: o.id ? clave(o.id) : x.m.uid(), x: dec(o.x, 0, 1), y: dec(o.y, 0, 1), w: dec(o.w, 0, 1), h: dec(o.h, 0, 1) }; }); if (!('publica' in d)) t.publica = null; }
    if ('trazos' in d) t.trazos = lista(d.trazos, 300).map((k): Trazo => { const o = obj(k), c1 = txt(o.c, 7); exige(/^#[0-9a-f]{6}$/i.test(c1), 'Color no válido'); return { id: o.id ? clave(o.id) : x.m.uid(), k: uno(o.k, ['linea', 'area', 'texto'] as const), p: lista(o.p, 400).map(q => { const [a, b] = lista(q, 2); return [dec(a, 0, 1), dec(b, 0, 1)] as [number, number]; }), c: c1, g: dec(o.g, 1, 60), t: txt(o.t ?? '', 80) }; });
    if ('lugares' in d) t.lugares = lista(d.lugares, 120).map(k => { const o = obj(k), e = o.escena ? clave(o.escena) : null, b = o.tablero ? clave(o.tablero) : null; exige(!e || c.escenas.some(s => s.id === e), 'Esa escena no existe'); exige(!b || c.tableros.some(s => s.id === b), 'Ese tablero no existe'); return { id: o.id ? clave(o.id) : x.m.uid(), n: txt(o.n, 80, false), x: dec(o.x, 0, 1), y: dec(o.y, 0, 1), desc: txt(o.desc ?? '', 1500), img: img(o.img), visible: o.visible === true, secreto: txt(o.secreto ?? '', 3000), escena: e, tablero: b }; });
  },
  'tablero.borra': x => { manda(x); const { c, d } = x; c.tableros = c.tableros.filter(t => t.id !== d.id); if (c.tablero === d.id) c.tablero = null; for (const e of c.escenas) if (e.tablero === d.id) e.tablero = null; for (const t of c.tableros) for (const l of t.lugares) if (l.tablero === d.id) l.tablero = null; },
  'tablero.pon': x => { manda(x); x.c.tablero = x.d.id ? tablero(x.c, x.d.id).id : null; coloca(x.c); },
  'tablero.ficha': x => { const { c, q, d } = x, t = tablero(c, d.tablero), f = ficha(c, d.ficha); suya(x, f); if (!esMaster(q)) { exige(c.tablero === t.id, 'Ese tablero no está en juego'); exige(t.libre, 'Quien dirige ha bloqueado el movimiento'); exige(!c.pausa, 'La partida está en pausa'); exige(t.fichas[f.id], 'Tu ficha no está en este tablero'); } if (d.x === null) { manda(x); delete t.fichas[f.id]; } else t.fichas[f.id] = [dec(d.x, 0, 1), dec(d.y, 0, 1)]; },
  // medios y sonido
  'medio.guarda': x => { manda(x); const { c, d } = x, id = d.id ? clave(d.id) : x.m.uid(); const m = c.medios.find(k => k.id === id); if (m) { m.t = txt(d.t, 80, false); m.credito = txt(d.credito ?? '', 200); return; } exige(c.medios.length < 300, 'Demasiados medios'); const clase = uno(d.clase, ['imagen', 'audio', 'video'] as const); c.medios.push({ id, t: txt(d.t, 80, false), clase, url: ruta(d.url, clase) ?? falla('Falta el archivo'), credito: txt(d.credito ?? '', 200) }); },
  'medio.borra': x => { manda(x); x.c.medios = x.c.medios.filter(m => m.id !== x.d.id); },
  'sonido.pon': x => { manda(x); suena(x, ruta(x.d.url, 'audio') ?? falla('Falta el audio'), txt(x.d.t ?? '', 100)); },
  'sonido.para': x => { manda(x); x.c.sonido = null; },
  'ambiente.pon': x => { manda(x); const u = ruta(x.d.url, 'audio'); x.c.ambiente = u ? { url: u, vol: dec(x.d.vol ?? .4, 0, 1) } : null; },
  'tutorial.cierra': x => { manda(x); x.c.tutorial = null; },
  'aspecto.pon': x => { manda(x); const { c, d } = x, e = c.escenas.find(k => k.id === c.escena) ?? falla('No hay ninguna escena en juego'); const l = d.zona ? (e.zonas.find(z => z.id === d.zona) ?? falla('Esa zona no existe')).aspectos : e.aspectos; exige(l.length < 20, 'Demasiados aspectos'); l.push({ id: x.m.uid(), t: txt(d.t, 160, false), gratis: num(d.gratis ?? 0, 0, 9), ...(d.oculto ? { oculto: true } : {}) }); },
  'aspecto.cambia': x => { manda(x); const h = aspectos(x.c).find(k => k.a.id === x.d.id) ?? falla('Ese aspecto ya no está'); if ('gratis' in x.d) h.a.gratis = num(x.d.gratis, 0, 9); if ('oculto' in x.d) { if (x.d.oculto) h.a.oculto = true; else delete h.a.oculto; } if (x.d.quita) { exige(!h.dueno, 'Los aspectos de un personaje se cambian en su ficha'); h.quita(); } },
  // acciones con dados
  'accion.tira': x => {
    const { c, q, d } = x, f = ficha(c, d.quien); exige(!c.pausa, 'La partida está en pausa'); suya(x, f); exige(!f.fuera, `${f.n} está fuera de la escena`); exige(c.escena, 'No hay ninguna escena en juego'); exige(!c.accion || c.accion.fase === 'hecha', 'Hay una acción sin terminar'); const pe = d.peticion ? c.peticiones.find(k => k.id === d.peticion && k.para === f.id) ?? falla('Esa petición ya no está') : null; const tipo = pe ? pe.accion : uno(d.accion, ['superar', 'ventaja', 'atacar'] as const); const conIA = !!c.ia && !esMaster(q); exige(!conIA || pe || tipo !== 'superar' || c.conflicto, 'Cuenta en el chat qué intentas. Si hace falta tirar, la IA te lo pedirá');
    if (c.conflicto && !esMaster(q)) { exige(c.conflicto.participan.includes(f.id), 'No participas en este conflicto'); exige(c.conflicto.turno === f.id, 'Ahora actúa otra persona'); exige(!c.conflicto.hechos.includes(f.id), 'Ya has actuado en esta ronda'); }
    const ob = d.objetivo && !pe ? ficha(c, d.objetivo) : null; exige(!ob || (visiblePj(ob) && !ob.fuera && ob.id !== f.id), 'No puedes elegir ese objetivo'); exige(tipo !== 'atacar' || ob, 'Un ataque necesita un objetivo'); const que = pe ? pe.que : txt(d.que ?? '', 160); exige(tipo !== 'ventaja' || que, 'Escribe el aspecto que quieres crear'); const pista = d.pista ? clave(d.pista) : c.reglas.pistas[0]!.id; exige(c.reglas.pistas.some(p => p.id === pista), 'Esa pista de estado no existe');
    c.accion = { id: x.m.uid(), tipo, que, a: tira(x, f, d.hab, d.proezas, d.extra, tipo), objetivo: ob?.id ?? null, dif: pe ? pe.dif : conIA ? 2 : num(d.dif ?? 2, -4, 12), d: null, fase: ob ? 'defensa' : 'ajuste', pista, usados: [], desenlace: null, margen: 0, golpe: 0, secreta: esMaster(q) && d.secreta === true && !ob };
    if (pe) c.peticiones = c.peticiones.filter(k => k !== pe);
  },
  'accion.defiende': x => { const { c, d } = x, a = c.accion; exige(a && a.fase === 'defensa' && a.objetivo, 'Nadie está atacando'); const f = ficha(c, a.objetivo); suya(x, f); a.d = tira(x, f, d.hab, d.proezas, d.extra, 'defender'); a.fase = 'ajuste'; },
  'accion.dif': x => { manda(x); const a = x.c.accion; exige(a && a.fase === 'ajuste' && !a.objetivo, 'No hay dificultad que cambiar'); a.dif = num(x.d.dif, -4, 12); },
  'accion.invoca': x => {
    const { c, q, d } = x, a = c.accion; exige(a && a.fase === 'ajuste', 'Ahora no se puede invocar'); const lado: Lado = uno(d.lado, ['a', 'd'] as const), t = lado === 'a' ? a.a : a.d; exige(t, 'Ese lado no tira dados'); const quien = ficha(c, t.quien), g = esMaster(q);
    const paga = g ? null : c.fichas.find(f => f.dueno === q.id && f.clase === 'pj') ?? falla('No tienes personaje'); if (paga && paga.id !== quien.id) { exige(quien.clase === 'pj', 'No puedes ayudar a ese personaje'); exige(d.efecto === 'mas2', 'A otra persona solo puedes darle +2'); }
    const h = aspectos(c).find(k => k.a.id === d.aspecto); exige(h && (g || !h.a.oculto), 'Ese aspecto no está en juego'); delete h.a.oculto; const u = `${lado}:${h.a.id}`;
    if (d.gratis === true) { exige(h.a.gratis > 0, 'No le quedan invocaciones gratuitas'); h.a.gratis--; if (h.a.efimero && !h.a.gratis) h.quita(); }
    else {
      exige(!h.a.efimero, 'Un impulso solo se usa gratis'); exige(!a.usados.includes(u), 'Ya se ha pagado por ese aspecto en esta tirada'); if (paga) { exige(paga.destino > 0, 'No te quedan puntos de destino'); paga.destino--; } else if (quien.clase === 'pj' && d.delPj === true) { exige(quien.destino > 0, `A ${quien.n} no le quedan puntos de destino`); quien.destino--; } else { exige(c.destinoMaster > 0, 'No te quedan puntos de destino para esta escena'); c.destinoMaster--; } a.usados.push(u);
      const contra = lado === 'a' ? a.objetivo : a.a.quien; if (h.dueno?.clase === 'pj' && h.dueno.id === contra) { if (c.conflicto) c.conflicto.deuda[contra] = (c.conflicto.deuda[contra] ?? 0) + 1; else h.dueno.destino++; }
    }
    if (uno(d.efecto, ['mas2', 'repite'] as const) === 'mas2') t.bonos.push({ n: h.a.t, v: 2 }); else { t.dados = [0, 0, 0, 0].map(() => x.m.dado()); t.repetidas++; }
  },
  'accion.cierra': x => {
    const { c, q } = x, a = c.accion; exige(a && a.fase === 'ajuste', 'No hay ninguna tirada que cerrar'); const f = c.fichas.find(k => k.id === a.a.quien); exige(esMaster(q) || (f?.dueno === q.id && !a.objetivo) || (c.ia && [f?.dueno, c.fichas.find(k => k.id === a.objetivo)?.dueno].includes(q.id)), 'La cierra quien dirige, por si alguien quiere invocar'); const m = total(a.a) - (a.d ? total(a.d) : a.dif); a.margen = m; a.desenlace = m < 0 ? 'fallo' : m === 0 ? 'empate' : m < 3 ? 'exito' : 'estilo'; const e = c.escenas.find(k => k.id === c.escena);
    if (a.tipo === 'ventaja') { if (m > 0) { const ya = aspectos(c).find(h => h.a.t.toLowerCase() === a.que.toLowerCase() && !h.a.efimero); const n = m >= 3 ? 2 : 1; if (ya) { ya.a.gratis += n; delete ya.a.oculto; } else e?.aspectos.push({ id: x.m.uid(), t: a.que, gratis: n }); } else if (m === 0) impulso(x, `Impulso: ${a.que}`.slice(0, 160)); }
    if (a.tipo === 'atacar') { if (m > 0) { a.golpe = m; a.fase = 'dano'; return; } if (m === 0) impulso(x, 'Impulso: por poco'); }
    if (a.tipo === 'superar' && m >= 3) impulso(x, 'Impulso: con estilo'); if (a.d && m <= -3) impulso(x, 'Impulso: buena defensa'); guardaHecha(c, a);
  },
  'accion.impulso': x => { const a = x.c.accion; exige(a && a.fase === 'dano' && a.desenlace === 'estilo' && a.golpe === a.margen, 'Solo al atacar con estilo, y una vez'); suya(x, ficha(x.c, a.a.quien)); a.golpe--; impulso(x, 'Impulso: golpe con estilo'); },
  'accion.encaja': x => {
    const { c, d } = x, a = c.accion; exige(a && a.fase === 'dano' && a.objetivo, 'No hay daño que encajar'); const f = ficha(c, a.objetivo); suya(x, f);
    if (d.fuera === true) { f.fuera = true; if (c.conflicto && !c.conflicto.hechos.includes(f.id)) c.conflicto.hechos.push(f.id); guardaHecha(c, a); return; }
    const n = num(d.casillas ?? 0, 0, 20), libres = casillas(f, c.reglas, a.pista) - (f.marcas[a.pista] ?? 0); exige(n <= libres, 'No te quedan tantas casillas'); let s = n; const nuevas = lista(d.consecuencias ?? [], 6).map(k => { const o = obj(k), t = c.reglas.consecuencias.find(y => y.id === o.tipo) ?? falla('Esa consecuencia no existe'); exige(txt(o.t ?? '', 160), `Escribe la consecuencia ${t.n.toLowerCase()}`); s += t.valor; return { id: x.m.uid(), tipo: t.id, t: txt(o.t, 160, false), tratada: false, ...(c.conflicto ? { conflicto: c.conflicto.id } : {}) }; });
    for (const t of c.reglas.consecuencias) exige(f.consecuencias.filter(k => k.tipo === t.id).length + nuevas.filter(k => k.tipo === t.id).length <= huecos(f, c.reglas, t.id), `No te queda hueco para una consecuencia ${t.n.toLowerCase()}`); exige(s >= a.golpe, `Faltan ${a.golpe - s} por encajar`);
    if (n) f.marcas[a.pista] = (f.marcas[a.pista] ?? 0) + n; f.consecuencias.push(...nuevas); f.aspectos.push(...nuevas.map((k): Aspecto => ({ id: k.id, t: k.t, clase: 'Consecuencia ' + c.reglas.consecuencias.find(t => t.id === k.tipo)!.n.toLowerCase(), gratis: 1 }))); guardaHecha(c, a);
  },
  'accion.anula': x => { gestiona(x); x.c.accion = null; },
  // conflicto
  'conflicto.empieza': x => { manda(x); const { c, d } = x; exige(c.escena, 'No hay ninguna escena en juego'); const p = [...new Set(lista(d.participan).map(k => ficha(c, k)))]; exige(p.length > 1, 'Hacen falta al menos dos'); exige(p.every(visiblePj), 'Algún PNJ no está en la escena'); const t = clave(d.turno); exige(p.some(f => f.id === t), 'Quien empieza debe participar'); c.conflicto = { id: x.m.uid(), ronda: 1, turno: t, hechos: [], participan: p.map(f => f.id), deuda: {} }; },
  'conflicto.pasa': x => { const { c, q, d } = x, k = c.conflicto; exige(k, 'No hay conflicto'); const f = k.turno ? c.fichas.find(y => y.id === k.turno) : null; exige(esMaster(q) || f?.dueno === q.id, 'Lo decide quien acaba de actuar'); exige(!c.accion || c.accion.fase === 'hecha', 'Hay una acción sin terminar'); if (k.turno && !k.hechos.includes(k.turno)) k.hechos.push(k.turno); const vivos = k.participan.filter(i => !c.fichas.find(y => y.id === i)?.fuera), s = clave(d.a); exige(vivos.includes(s), 'No puede actuar'); if (vivos.every(i => k.hechos.includes(i))) { k.ronda++; k.hechos = []; } exige(!k.hechos.includes(s), 'Ya ha actuado en esta ronda'); k.turno = s; c.accion = null; },
  'conflicto.concede': x => { const { c, d } = x, k = c.conflicto; exige(k, 'No hay conflicto'); const f = ficha(c, d.id); suya(x, f); exige(k.participan.includes(f.id) && !f.fuera, 'No está en el conflicto'); exige(!c.accion || c.accion.fase === 'hecha' || c.accion.objetivo !== f.id || c.accion.fase === 'defensa', 'Ya se han tirado los dados: es tarde para conceder'); if (c.accion?.objetivo === f.id || c.accion?.a.quien === f.id) c.accion = null; if (f.clase === 'pj') f.destino += 1 + f.consecuencias.filter(y => y.conflicto === k.id).length; f.fuera = true; if (!k.hechos.includes(f.id)) k.hechos.push(f.id); },
  'conflicto.acaba': x => { manda(x); exige(x.c.conflicto, 'No hay conflicto'); finEscena(x.c); },
  'forzar.propone': x => { manda(x); const f = ficha(x.c, x.d.para); exige(f.clase === 'pj' && f.dueno, 'Solo se fuerza a personajes con jugador'); exige(x.c.forzar.length < 10, 'Hay demasiadas propuestas abiertas'); x.c.forzar.push({ id: x.m.uid(), para: f.id, aspecto: txt(x.d.aspecto, 160, false), t: txt(x.d.t, 400, false), ofrece: 1 }); },
  'forzar.responde': x => { const k = x.c.forzar.find(y => y.id === x.d.id) ?? falla('Esa propuesta ya no está'); const f = ficha(x.c, k.para); exige(f.dueno === x.q.id, 'Lo decide quien lleva al personaje'); if (x.d.acepta === true) f.destino += k.ofrece; else { exige(f.destino > 0, 'Para rechazarlo hace falta un punto de destino'); f.destino--; } x.c.forzar = x.c.forzar.filter(y => y !== k); },
  'forzar.retira': x => { manda(x); x.c.forzar = x.c.forzar.filter(y => y.id !== x.d.id); },
  // tiradas pedidas
  'peticion.pon': x => { manda(x); const { c, d } = x, f = ficha(c, d.para); exige(f.clase === 'pj' && f.dueno, 'Solo se piden tiradas a personajes con jugador'); exige(!f.fuera, `${f.n} está fuera de la escena`); const hab = d.hab ? clave(d.hab) : null; exige(!hab || c.reglas.habilidades.some(h => h.id === hab), 'Esa habilidad no existe'); c.peticiones = [...c.peticiones.filter(k => k.para !== f.id), { id: x.m.uid(), para: f.id, hab, accion: uno(d.accion, ['superar', 'ventaja'] as const), dif: num(d.dif, -4, 12), que: txt(d.que, 160, false) }]; },
  'peticion.quita': x => { const k = x.c.peticiones.find(y => y.id === x.d.id) ?? falla('Esa petición ya no está'); exige(organiza(x.c, x.q) || ficha(x.c, k.para).dueno === x.q.id, 'Esa tirada no es tuya'); x.c.peticiones = x.c.peticiones.filter(y => y !== k); },
  // dirección por IA
  'ia.empieza': x => {
    manda(x); const { c, q } = x; exige(!c.ia, 'Ya dirige la IA'); exige(c.escenas.length, 'Prepara al menos una escena'); exige(c.fichas.some(f => f.clase === 'pj'), 'Prepara al menos un personaje jugador'); c.ia = { anfitrion: q.id, marcha: false, acabada: false, memoria: [] }; for (const m of c.miembros) if (m.rol === 'master') m.rol = 'jugador'; c.miembros = [...c.miembros.filter(m => m.id !== IA), { id: IA, n: 'Dirección (IA)', rol: 'master' }]; c.masterLee = false; c.tutorial = null;
    c.mensajes.push({ id: x.m.uid(), canal: 'mesa', autor: '', como: { k: 'narrador' }, n: 'Aviso de la mesa', img: null, txt: 'Esta partida la dirige una inteligencia artificial. Lee lo que escribís en Escena y lo que le mandéis a ella en privado. No lee Mesa ni los privados entre jugadores. Puede equivocarse. Si algo os incomoda, usad Pausa.', ts: x.m.ahora, vm: true });
  },
  'ia.sigue': x => { gestiona(x); const { c } = x; exige(c.ia, 'No dirige ninguna IA'); exige(!c.ia.acabada, 'La aventura ha terminado'); const con = c.fichas.filter(f => f.clase === 'pj' && f.dueno); exige(con.length, 'Elige antes un personaje'); c.ia.marcha = true; const y: Ctx = { ...x, q: { id: IA, n: 'Dirección (IA)', rol: 'master' } }; if (!c.sesion) ORDENES['sesion.empieza']!(y); if (!c.escena) ORDENES['escena.pon']!({ ...y, d: { id: c.escenas[0]!.id } }); },
  'ia.para': x => { gestiona(x); exige(x.c.ia, 'No dirige ninguna IA'); x.c.ia.marcha = false; },
  'ia.recuerda': x => { manda(x); exige(x.c.ia, 'No dirige ninguna IA'); x.c.ia.memoria = [...x.c.ia.memoria, txt(x.d.t, 300, false)].slice(-40); },
  'ia.acaba': x => { manda(x); exige(x.c.ia, 'No dirige ninguna IA'); x.c.ia.marcha = false; x.c.ia.acabada = true; x.c.peticiones = []; },
  'ia.releva': x => { gestiona(x); const { c, q } = x; exige(c.ia, 'No dirige ninguna IA'); c.miembros = c.miembros.filter(m => m.id !== IA).map(m => m.id === q.id ? { ...m, rol: 'master' as const } : m); for (const f of c.fichas) if (f.dueno === q.id) f.dueno = null; c.ia = null; c.mensajes.push({ id: x.m.uid(), canal: 'mesa', autor: '', como: { k: 'narrador' }, n: 'Aviso de la mesa', img: null, txt: `Desde ahora dirige ${q.n}.`, ts: x.m.ahora, vm: true }); },
  // papeles, relojes y pantalla
  'papel.guarda': x => { manda(x); const { c, d } = x, id = d.id ? clave(d.id) : x.m.uid(); let p = c.papeles.find(k => k.id === id); if (!p) { exige(c.papeles.length < 200, 'Demasiados papeles'); p = { id, t: '', txt: '', para: 'nadie' }; c.papeles.push(p); } if ('t' in d || !p.t) p.t = txt(d.t, 100, false); if ('txt' in d) p.txt = txt(d.txt, 8000); if ('escena' in d) { const e = d.escena ? clave(d.escena) : null; exige(!e || c.escenas.some(s => s.id === e), 'Esa escena no existe'); p.escena = e; } if ('para' in d) p.para = d.para === 'todos' || d.para === 'nadie' ? d.para : lista(d.para, 20).map(clave); },
  'papel.borra': x => { manda(x); x.c.papeles = x.c.papeles.filter(p => p.id !== x.d.id); if (x.c.pantalla.k === 'papel' && x.c.pantalla.id === x.d.id) x.c.pantalla = { k: 'escena' }; },
  'reloj.guarda': x => { manda(x); const { c, d } = x, id = d.id ? clave(d.id) : x.m.uid(); let r = c.relojes.find(k => k.id === id); if (!r) { exige(c.relojes.length < 30, 'Demasiados relojes'); r = { id, n: '', total: 6, val: 0, publico: false }; c.relojes.push(r); } if ('n' in d || !r.n) r.n = txt(d.n, 80, false); if ('total' in d) r.total = num(d.total, 2, 12); if ('val' in d) r.val = num(d.val, 0, r.total); r.val = Math.min(r.val, r.total); if ('publico' in d) r.publico = d.publico === true; },
  'reloj.borra': x => { manda(x); x.c.relojes = x.c.relojes.filter(r => r.id !== x.d.id); },
  'pantalla.pon': x => { manda(x); const { c, d } = x, k = uno(d.k, ['portada', 'negro', 'escena', 'texto', 'retrato', 'papel', 'tablero', 'video', 'imagen'] as const); c.pantalla = k === 'texto' ? { k, t: txt(d.t ?? '', 100), txt: txt(d.txt ?? '', 4000) } : k === 'retrato' ? { k, id: ficha(c, d.id).id } : k === 'papel' ? { k, id: (c.papeles.find(p => p.id === d.id) ?? falla('Ese papel no existe') as Papel).id } : k === 'video' || k === 'imagen' ? { k, url: ruta(d.url, k) ?? falla('Falta el archivo') } : { k }; },
  // conversación
  'mensaje.envia': x => {
    const { c, q, d } = x; const canal = txt(d.canal, 400, false); exige(enCanal(canal, q.id, q.rol) && q.rol !== 'espectador', 'No estás en ese chat'); const g = esMaster(q); if (canal.startsWith('p:')) { const ids = canal.slice(2).split(','); exige(ids.length > 1 && canal === canalPrivado(ids) && ids.every(i => c.miembros.some(m => m.id === i)), 'Ese chat no existe'); }
    const o = obj(d.como), k = uno(o.k, ['yo', 'pj', 'pnj', 'narrador'] as const); let como: Como = { k: 'yo' }, n = q.n, im: string | null = null;
    if (k === 'narrador') { exige(g, 'Solo narra quien dirige'); como = { k }; n = 'Narrador'; } else if (k === 'pj') { const f = ficha(c, o.id); exige(f.clase === 'pj' && (f.dueno === q.id || (g && !f.dueno)), 'Ese personaje no es tuyo'); como = { k, id: f.id }; n = f.n; im = f.img; } else if (k === 'pnj') { exige(g, 'Los PNJ los lleva quien dirige'); const f = ficha(c, o.id); exige(f.clase === 'pnj', 'No es un PNJ'); como = { k, id: f.id }; n = nombrePublico(f); im = f.revelado ? f.img : null; }
    const au = d.audio ? obj(d.audio) : null, audio = au ? { url: ruta(au.url, 'audio') ?? falla('Falta el audio'), s: dec(au.s, 0, 600) } : null; if (audio && canal === 'escena') suena(x, audio.url, n);
    c.mensajes.push({ id: x.m.uid(), canal, autor: q.id, como, n, img: im, ...(audio ? { audio } : {}), txt: txt(d.txt ?? '', 4000, !!audio), ts: x.m.ahora, vm: !canal.startsWith('p:') || canal.slice(2).split(',').some(i => c.miembros.find(m => m.id === i)?.rol === 'master') || c.masterLee }); c.mensajes = c.mensajes.slice(-1500);
  },
  'mensaje.borra': x => { const k = x.c.mensajes.find(y => y.id === x.d.id) ?? falla('Ese mensaje no existe'); exige(k.autor === x.q.id || (esMaster(x.q) && k.vm), 'Ese mensaje no es tuyo'); k.borrado = true; k.txt = ''; delete k.audio; },
};
export const NOMBRES: Record<string, string> = { 'ia.turno': 'el último turno de la IA', 'accion.tira': 'la tirada', 'accion.cierra': 'el resultado', 'accion.encaja': 'el daño encajado', 'accion.invoca': 'la invocación', 'escena.pon': 'el cambio de escena', 'conflicto.acaba': 'el fin del conflicto', 'conflicto.pasa': 'el turno', 'ficha.guarda': 'un cambio de ficha', 'ficha.borra': 'un personaje borrado', 'reglas.guarda': 'el cambio de reglas', 'escena.guarda': 'un cambio de escena', 'escena.borra': 'una escena borrada', 'papel.borra': 'un papel borrado', 'papel.guarda': 'un cambio de papel', 'reloj.guarda': 'un reloj', 'conflicto.empieza': 'el inicio del conflicto', 'conflicto.concede': 'una concesión', 'tablero.guarda': 'un cambio de tablero', 'tablero.borra': 'un tablero borrado', 'tablero.pon': 'el cambio de tablero' };
/** Aplica una orden y devuelve una campaña nueva. No modifica la que recibe. */
export const ejecuta = (antes: Campana, o: Orden, q: Actor, m: Mundo): Campana => {
  const f = Object.hasOwn(ORDENES, o.tipo) ? ORDENES[o.tipo]! : falla('Orden desconocida'); const c = structuredClone(antes); f({ c, q, m, d: obj(o.datos) }); c.v = antes.v + 1; if (c.tutorial) { const d = o.datos, n = [o.tipo, ...(o.tipo === 'escena.pon' && antes.tutorial?.includes('escena.pon') && antes.escena !== d.id ? ['escena.pon.2'] : []), ...(o.tipo === 'mensaje.envia' ? [`como.${String((d.como as D | undefined)?.k)}`, ...(d.audio ? ['mensaje.audio'] : [])] : []), ...(o.tipo === 'ficha.guarda' ? Object.keys(d).map(k => `ficha.${k}`) : []), ...(o.tipo === 'tablero.guarda' ? Object.keys(d).map(k => `tablero.${k}`) : []), ...(o.tipo === 'pantalla.pon' ? [`pantalla.${String(d.k)}`] : [])].filter(k => k.length < 40 && !c.tutorial!.includes(k)); if (n.length) c.tutorial = [...c.tutorial, ...n].slice(0, 200); } return c;
};
