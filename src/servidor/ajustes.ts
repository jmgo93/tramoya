import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Datos } from './datos';
import { MODELOS, modelo, PROVEEDORES, type Modelo, type Proveedor } from './proveedores';
export interface AjustesIA { rapido: string; fuerte: string; topeSesion: number; topeMes: number; quien: 'admin' | 'todos'; claves: Partial<Record<Proveedor, string>> }
const BASE: AjustesIA = { rapido: 'gpt-6-luna', fuerte: 'gpt-6.2-sol', topeSesion: 1, topeMes: 20, quien: 'admin', claves: {} };
/** Ajustes de la IA. Las claves se guardan cifradas y nunca salen del servidor. */
export const crearAjustes = (datos: Datos, archivo: string) => {
  // el secreto vive fuera de la base de datos: una copia de la base sola no sirve para leer las claves
  const secreto = (): Buffer => { if (!existsSync(archivo)) writeFileSync(archivo, randomBytes(32), { mode: 0o600, flag: 'wx' }); return readFileSync(archivo); };
  const cifra = (t: string): string => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', secreto(), iv), b = Buffer.concat([c.update(t, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); };
  const abre = (t: string): string => { try { const b = Buffer.from(t, 'base64'), d = createDecipheriv('aes-256-gcm', secreto(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); } catch { return ''; } };
  const lee = (): AjustesIA => ({ ...BASE, ...(datos.ajuste('ia') as Partial<AjustesIA> | null) });
  const clave = (p: Proveedor): string => { const k = lee().claves[p]; return (k ? abre(k) : '') || process.env[PROVEEDORES[p].variable] || ''; };
  const elegido = (id: string): Modelo | null => { const m = modelo(id); return m && clave(m.p) ? m : null; };
  return {
    lee, clave,
    modelos: (): { rapido: Modelo; fuerte: Modelo } | null => { const a = lee(), r = elegido(a.rapido), f = elegido(a.fuerte); return r || f ? { rapido: (r ?? f)!, fuerte: (f ?? r)! } : null; },
    /** Lo que se puede enseñar en la aplicación: de cada clave, solo si está y cómo acaba. */
    publico: () => { const { claves: _, ...a } = lee(); return { ...a, gastoMes: datos.gastoMes(), proveedores: (Object.keys(PROVEEDORES) as Proveedor[]).map(p => { const k = clave(p); return { id: p, n: PROVEEDORES[p].n, fin: k ? k.slice(-4) : '', delSistema: !!k && !lee().claves[p] }; }), modelos: MODELOS.map(m => ({ id: m.id, n: m.n, p: m.p, entrada: m.entrada, salida: m.salida })) }; },
    guarda: (d: Record<string, unknown>): string | null => {
      const a = lee(); for (const k of ['rapido', 'fuerte'] as const) if (k in d) { if (!modelo(String(d[k]))) return 'Ese modelo no existe'; a[k] = String(d[k]); }
      for (const [k, max] of [['topeSesion', 50], ['topeMes', 1000]] as const) if (k in d) { const v = Number(d[k]); if (!(v > 0 && v <= max)) return `El tope debe estar entre 0,01 y ${max} dólares`; a[k] = Math.round(v * 100) / 100; } if (d.quien === 'admin' || d.quien === 'todos') a.quien = d.quien;
      const p = d.proveedor; if (typeof p === 'string') { if (!Object.hasOwn(PROVEEDORES, p)) return 'Ese proveedor no existe'; const k = String(d.clave ?? '').trim(); if (!k) delete a.claves[p as Proveedor]; else { if (!/^[\x21-\x7e]{16,400}$/.test(k)) return 'Eso no parece una clave de API'; a.claves[p as Proveedor] = cifra(k); } } datos.ponAjuste('ia', a); return null;
    },
  };
};
export type Ajustes = ReturnType<typeof crearAjustes>;
