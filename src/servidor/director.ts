import type { Campana, EstadoIA } from '../dominio/tipos';
import { ErrorRegla } from '../dominio/tipos';
import { ejecuta, type Actor, type Mundo, type Orden } from '../dominio/motor';
import { automatico, claves, contextoEscena, contextoTurno, IA, leeTurno, NORMAS, siguienteTurno, traduce, type Motivo, type Turno } from '../dominio/ia';
import { coste, ErrorIA, pregunta, techo, type Modelo, type Pregunta, type Uso } from './proveedores';
import type { Ajustes } from './ajustes';
import type { Datos } from './datos';
export const ACTOR: Actor = { id: IA, n: 'Dirección (IA)', rol: 'master' };
/** Lo que el director necesita de la mesa. */
export interface Escenario { lee(): Campana; graba(c: Campana, ordenes: Orden[]): void; aplica(o: Orden): void; publica(): void; mundo(): Mundo; jugadores(): number }
export interface Aplicado { c: Campana; ordenes: Orden[]; fallos: string[]; cuenta: boolean }
/** Aplica los actos uno a uno. Los que no valen se apartan y se le explican a la IA. */
export const aplicaTurno = (ini: Campana, t: Turno, m: Mundo): Aplicado => {
  let c = ini, cuenta = false; const k = claves(ini); const ordenes: Orden[] = [], fallos: string[] = [];
  if (ini.pantalla.k === 'video' || ini.pantalla.k === 'imagen') { const o = { tipo: 'pantalla.pon', datos: { k: 'escena' } }; c = ejecuta(c, o, ACTOR, m); ordenes.push(o); }
  for (const a of t.actos) try { const l = traduce(c, a, k); let d = c; for (const o of l) d = ejecuta(d, o, ACTOR, m); c = d; ordenes.push(...l); if (['narra', 'habla', 'susurra', 'escena', 'fin', 'ataca'].includes(a.tipo)) cuenta = true; if (a.tipo === 'fin') break; } catch (e) { if (!(e instanceof ErrorRegla)) throw e; fallos.push(`${a.tipo}: ${e.message}`); }
  return { c, ordenes, fallos, cuenta };
};
export const formula = (c: Campana, motivo: Motivo, fallos: string[], clave: string): Pregunta => ({ normas: NORMAS, escena: contextoEscena(c), turno: contextoTurno(c, motivo, fallos), clave, sesion: `t-${c.id}` });
const LARGO = 280;
/** Los momentos que marcan la partida van al modelo bueno; el resto, al rápido. */
export const importante = (c: Campana, motivo: Motivo, escenaNueva: boolean): boolean => escenaNueva || motivo === 'forzar' || motivo === 'concede' || (motivo === 'tirada' && ['fallo', 'estilo'].includes((c.accion ?? c.historial[0])?.desenlace ?? '')) || (motivo === 'habla' && (c.mensajes.at(-1)?.txt.length ?? 0) > LARGO);

export const crearDirector = (datos: Datos, ajustes: Ajustes, puede: (usuario: string) => boolean, url?: string) => {
  interface Mesa { piensa: boolean; aviso: string; pendiente: Motivo | null; reloj: NodeJS.Timeout | null; fallos: string[]; escena: string | null; seguidos: number }
  const mesas = new Map<string, Mesa>(); const M = (id: string): Mesa => { let m = mesas.get(id); if (!m) mesas.set(id, m = { piensa: false, aviso: '', pendiente: null, reloj: null, fallos: [], escena: null, seguidos: 0 }); return m; };
  /** Primero lo que no necesita IA: defensas y golpes de los PNJ, y a quién le toca. */
  const mecanica = (e: Escenario, /** la IA ya ha tenido ocasión de actuar en este turno */ trasIA: boolean): void => { for (let i = 0; i < 12; i++) { const c = e.lee(); const o = automatico(c) ?? (i === 0 || c.conflicto ? siguienteTurno(c, trasIA && i === 0) : null); if (!o) return; e.aplica(o); if (o.tipo === 'conflicto.pasa' || o.tipo === 'conflicto.acaba') return; } };
  const espera = (c: Campana): boolean => !!c.accion && c.accion.fase !== 'hecha';
  const llama = async (e: Escenario, m: Mesa, mod: Modelo, motivo: Motivo): Promise<Turno | null> => {
    const c = e.lee(), a = ajustes.lee(), q = { ...formula(c, motivo, m.fallos, ajustes.clave(mod.p)), ...(url ? { url } : {}) }, t = techo(mod, q);
    if (datos.gasto(c.id, c.sesion).usd + t > a.topeSesion) throw new ErrorIA('La sesión ha llegado al tope de gasto'); if (datos.gastoMes() + t > a.topeMes) throw new ErrorIA('Se ha llegado al tope de gasto del mes');
    const apunta = (u: Uso): void => datos.apuntaGasto(c.id, c.sesion, c.ia?.anfitrion ?? '', mod.id, u, coste(mod, u)); try { const r = await pregunta(mod, q); apunta(r.uso); return leeTurno(r.v); } catch (x) { if (x instanceof ErrorIA && x.uso) apunta(x.uso); if (x instanceof ErrorRegla) { m.fallos = [x.message]; return null; } throw x; }
  };
  const turno = async (e: Escenario, motivo: Motivo): Promise<void> => {
    const c0 = e.lee(), m = M(c0.id); if (m.piensa) { m.pendiente = motivo; return; } if (!c0.ia?.marcha || c0.pausa || espera(c0)) return; m.piensa = true; m.aviso = ''; e.publica(); let otra: Motivo | null = null;
    try {
      if (!puede(c0.ia.anfitrion)) throw new ErrorIA('Tu cuenta no tiene acceso a la IA de este servidor'); const ms = ajustes.modelos(); if (!ms) throw new ErrorIA('Falta la clave de la IA. Se pone en la página de inicio'); const nueva = m.escena !== c0.escena; m.escena = c0.escena; const orden = importante(c0, motivo, nueva) ? [ms.fuerte, ms.rapido] : [ms.rapido, ms.fuerte]; let hecho = false;
      for (const mod of orden) {
        let t: Turno | null; try { t = await llama(e, m, mod, motivo); } catch (x) { if (x instanceof ErrorIA && x.repite && mod !== orden[1]) { m.fallos = []; continue; } throw x; } const c = e.lee(); if (!c.ia?.marcha || c.pausa) return; if (!t) continue;
        const r = aplicaTurno(c, t, e.mundo()); m.fallos = r.fallos; if (r.fallos.length) console.warn('IA', mod.id, r.fallos.join(' | ')); if (!r.cuenta) continue; e.graba(r.c, r.ordenes); hecho = true; break;
      }
      if (!hecho) throw new ErrorIA('La IA no ha dado una respuesta válida'); const k = e.lee().conflicto; mecanica(e, !!k && k.id === c0.conflicto?.id && k.turno === c0.conflicto.turno); const d = e.lee(), toca = d.fichas.find(f => f.id === d.conflicto?.turno); if (toca?.clase === 'pnj' && !espera(d) && ++m.seguidos < 4) otra = 'turno'; else if (toca?.clase !== 'pnj') m.seguidos = 0;
    } catch (x) { if (!(x instanceof ErrorIA)) console.error('director', x); m.aviso = x instanceof ErrorIA ? x.message : 'La IA ha fallado. Inténtalo otra vez'; m.pendiente = null; }
    finally { m.piensa = false; e.publica(); const p = m.pendiente ?? otra; m.pendiente = null; if (p) avisa(e, p, 50); }
  };
  const avisa = (e: Escenario, motivo: Motivo, ms: number): void => { const m = M(e.lee().id); if (m.piensa) { m.pendiente = motivo; return; } if (m.reloj) clearTimeout(m.reloj); m.reloj = setTimeout(() => { m.reloj = null; void turno(e, motivo); }, ms); };
  return {
    estado: (c: Campana): EstadoIA | null => { if (!c.ia) return null; const m = M(c.id), g = datos.gasto(c.id, c.sesion); return { piensa: m.piensa || !!m.reloj, aviso: m.aviso, gasto: Math.round(g.usd * 1e4) / 1e4, tope: ajustes.lee().topeSesion, turnos: g.n }; },
    /** Mira cada orden de los jugadores y decide si le toca hablar a la IA. */
    oye: (e: Escenario, o: Orden, q: Actor, antes: Campana): void => {
      const c = e.lee(); if (!c.ia || q.id === IA) return; const m = M(c.id); if (o.tipo === 'ia.para' || o.tipo === 'ia.releva' || (o.tipo === 'campana.pausa' && c.pausa)) { if (m.reloj) clearTimeout(m.reloj); m.reloj = null; m.pendiente = null; m.aviso = ''; return; } if (!c.ia.marcha) return;
      const pj = o.tipo.startsWith('accion.') || o.tipo.startsWith('conflicto.'); if (pj) try { mecanica(e, false); } catch (x) { console.error('mecanica', x); } const d = e.lee(), hecha = d.accion?.fase === 'hecha' || (!d.accion && !!antes.accion);
      if (o.tipo === 'mensaje.envia') { const k = String(o.datos.canal); if ((k === 'escena' || k.split(/[:,]/).includes(IA)) && String(o.datos.txt ?? '').trim()) { m.seguidos = 0; avisa(e, 'habla', e.jugadores() > 1 ? 2500 : 700); } }
      else if (o.tipo === 'ia.sigue') { m.seguidos = 0; m.aviso = ''; if (antes.escena) avisa(e, 'sigue', 50); }
      else if (o.tipo === 'campana.pausa') avisa(e, 'sigue', 50); else if (o.tipo === 'forzar.responde') avisa(e, 'forzar', 300); else if (o.tipo === 'conflicto.concede') avisa(e, 'concede', 300); else if (pj && o.tipo !== 'conflicto.pasa' && hecha && antes.accion?.fase !== 'hecha') avisa(e, 'tirada', 1200); else if (o.tipo === 'conflicto.pasa' && d.fichas.find(f => f.id === d.conflicto?.turno)?.clase === 'pnj') avisa(e, 'turno', 300);
    },
    olvida: (id: string): void => { const m = mesas.get(id); if (m?.reloj) clearTimeout(m.reloj); mesas.delete(id); },
  };
};
export type Director = ReturnType<typeof crearDirector>;
