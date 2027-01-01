import { randomInt } from 'node:crypto';
import type { WebSocket } from 'ws';
import { ErrorRegla, type Campana, type Vista } from '../dominio/tipos';
import { ejecuta, NOMBRES, organiza, type Actor, type Orden } from '../dominio/motor';
import { vista, type Presencia } from '../dominio/vista';
import { azarId, codigo, type Datos } from './datos';
import { ACTOR, type Director, type Escenario } from './director';

interface Cliente { ws: WebSocket; usuario: string | null; env: Map<string, string>; suena: boolean; cubo: number; t: number }
interface Mesa { c: Campana; clientes: Set<Cliente> }
const SIN_DESHACER = /^(mensaje\.|miembro\.|campana\.|deshacer|pantalla\.|sonido\.|ambiente\.|medio\.|tutorial\.|tablero\.ficha|ia\.(?!turno)|peticion\.)/;
const manda = (ws: WebSocket, x: unknown): void => { if (ws.readyState === 1) ws.send(JSON.stringify(x)); };

export const crearMesas = (datos: Datos, director: Director) => {
  const mesas = new Map<string, Mesa>(), espera = new Map<string, WebSocket>();
  const mesa = (id: string): Mesa | null => { const m = mesas.get(id); if (m) return m; const c = datos.lee(id); if (!c) return null; const n = { c, clientes: new Set<Cliente>() }; mesas.set(id, n); return n; };
  const publica = (m: Mesa): void => {
    const base: Presencia = { conectados: [...new Set([...m.clientes].flatMap(k => k.usuario ? [k.usuario] : []))].sort(), pantallas: [...m.clientes].filter(k => !k.usuario).length, audio: [...m.clientes].some(k => !k.usuario && k.suena), deshacer: null, estadoIA: director.estado(m.c) }; const u = datos.ultima(m.c.id); const deshacer = u ? NOMBRES[u] ?? 'el último cambio' : null;
    for (const k of m.clientes) {
      const yo = k.usuario ? m.c.miembros.find(x => x.id === k.usuario) : null; if (k.usuario && !yo) { m.clientes.delete(k); k.ws.close(4003, 'fuera'); continue; }
      const v = vista(m.c, k.usuario ?? 'pantalla', yo?.rol ?? 'pantalla', { ...base, deshacer }); const d: Partial<Record<keyof Vista, unknown>> = {}; const todo = !k.env.size;
      for (const [q, x] of Object.entries(v) as [keyof Vista, unknown][]) { const j = JSON.stringify(x); if (k.env.get(q) !== j) { k.env.set(q, j); d[q] = x; } } if (Object.keys(d).length) manda(k.ws, { t: 'vista', todo, d });
    }
  };
  const mundo = () => ({ dado: () => randomInt(3) - 1, uid: () => azarId(9), ahora: Date.now() });
  const aplica = (m: Mesa, o: Orden & { id: string }, q: Actor): void => { const c = ejecuta(m.c, o, q, mundo()); datos.graba(m.c, c, o, q.id, !SIN_DESHACER.test(o.tipo)); m.c = c; };
  /** Lo que ve el director de esta mesa. Vuelve a buscarla en cada paso por si se cerró mientras pensaba. */
  const escenario = (id: string): Escenario => { const M = (): Mesa => { const m = mesa(id); if (!m) throw new ErrorRegla('Esa mesa ya no existe'); return m; }; const suelta = (m: Mesa): void => { if (!m.clientes.size) mesas.delete(id); }; return { lee: () => M().c, mundo, aplica: o => { const m = M(); aplica(m, { ...o, id: azarId() }, ACTOR); }, graba: (c, ordenes) => { const m = M(); datos.graba(m.c, c, { id: azarId(), tipo: 'ia.turno', datos: { ordenes } }, ACTOR.id, true); m.c = c; }, publica: () => { const m = mesa(id); if (m) { publica(m); suelta(m); } }, jugadores: () => new Set([...M().clientes].flatMap(k => k.usuario && m1(M(), k.usuario) ? [k.usuario] : [])).size }; };
  const m1 = (m: Mesa, u: string): boolean => m.c.fichas.some(f => f.dueno === u);
  const deshace = (m: Mesa, id: string, q: Actor): void => { if (!organiza(m.c, q)) throw new ErrorRegla('Solo puede hacerlo quien dirige'); const a = datos.anterior(m.c.id); if (!a) throw new ErrorRegla('No hay nada que deshacer'); const h = m.c; const c: Campana = { ...a.c, v: h.v + 1, mensajes: h.mensajes, historial: h.historial, miembros: h.miembros, masterLee: h.masterLee, pausa: h.pausa, n: h.n, hora: h.hora }; const estan = new Set(h.miembros.map(x => x.id)); for (const f of c.fichas) if (f.dueno && !estan.has(f.dueno)) f.dueno = null; for (const t of c.tableros) { const ya = h.tableros.find(k => k.id === t.id); if (ya) t.fichas = { ...t.fichas, ...ya.fichas }; } c.medios = h.medios; c.ia = h.ia; c.ambiente = h.ambiente; c.sonido = null; c.tutorial = h.tutorial ? [...new Set([...h.tutorial, 'deshacer'])] : null; c.pantalla = h.pantalla; const vale = (k: 'retrato' | 'papel', l: { id: string }[]): void => { if (c.pantalla.k === k && !l.some(y => y.id === (c.pantalla as { id: string }).id)) c.pantalla = { k: 'escena' }; }; vale('retrato', c.fichas); vale('papel', c.papeles); a.quita(); datos.graba(h, c, { id, tipo: 'deshacer', datos: {} }, q.id, false); m.c = c; };
  const late = (ws: WebSocket): void => { let vivo = true; ws.on('pong', () => { vivo = true; }); const t = setInterval(() => { if (!vivo) return ws.terminate(); vivo = false; ws.ping(); }, 20000); ws.on('close', () => clearInterval(t)); ws.on('error', () => undefined); };
  const conecta = (ws: WebSocket, id: string, usuario: string | null): boolean => {
    const m = mesa(id); if (!m || (usuario && !m.c.miembros.some(k => k.id === usuario))) return false; const k: Cliente = { ws, usuario, env: new Map(), suena: false, cubo: 30, t: Date.now() }; m.clientes.add(k); ws.on('close', () => { if (m.clientes.delete(k)) publica(m); if (!m.clientes.size) mesas.delete(id); });
    ws.on('message', b => {
      if (!usuario) { if (String(b) === 'suena' || String(b) === 'calla') { const s = String(b) === 'suena'; if (s !== k.suena) { k.suena = s; publica(m); } } return; } const ya = Date.now(); k.cubo = Math.min(30, k.cubo + (ya - k.t) / 100); k.t = ya; let o: Orden & { id: string };
      try { o = JSON.parse(String(b)) as Orden & { id: string }; if (typeof o.id !== 'string' || !/^[\w-]{4,40}$/.test(o.id) || typeof o.tipo !== 'string') throw new Error(); } catch { return ws.close(4000, 'mensaje no válido'); }
      if (k.cubo < 1) return manda(ws, { t: 'error', de: o.id, e: 'Demasiado deprisa. Espera un momento' }); k.cubo--;
      try {
        const yo = m.c.miembros.find(x => x.id === usuario); if (!yo) return; const antes = m.c; if (datos.hubo(id, usuario, o.id)) return manda(ws, { t: 'ok', de: o.id });
        if (o.tipo === 'pantalla.empareja') { if (!organiza(m.c, yo)) throw new ErrorRegla('Solo puede hacerlo quien dirige'); const c = String((o.datos as { codigo?: unknown })?.codigo ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); k.cubo -= 5; const p = espera.get(c); if (!p) throw new ErrorRegla('Ese código no corresponde a ninguna pantalla encendida'); espera.delete(c); manda(p, { t: 'token', token: datos.nuevaPantalla(id) }); conecta(p, id, null); if (m.c.tutorial && !m.c.tutorial.includes(o.tipo)) m.c = { ...m.c, tutorial: [...m.c.tutorial, o.tipo] }; }
        else if (o.tipo === 'pantalla.suelta') { if (!organiza(m.c, yo)) throw new ErrorRegla('Solo puede hacerlo quien dirige'); datos.sueltaPantallas(id); for (const p of [...m.clientes]) if (!p.usuario) p.ws.close(4004, 'desemparejada'); }
        else if (o.tipo === 'deshacer') deshace(m, o.id, yo); else { aplica(m, o, yo); director.oye(escenario(id), o, yo, antes); }
        manda(ws, { t: 'ok', de: o.id }); publica(m);
      } catch (e) { if (!(e instanceof ErrorRegla)) console.error('orden', o.tipo, e); manda(ws, { t: 'error', de: o.id, e: e instanceof ErrorRegla ? e.message : 'No se ha podido aplicar. Inténtalo otra vez' }); }
    });
    publica(m); return true;
  };
  return {
    mesa, conecta, late, publica,
    /** Pantalla nueva: enseña un código hasta que alguien que dirige lo escribe. */
    recibe: (ws: WebSocket): void => { let c = codigo(5); while (espera.has(c)) c = codigo(5); espera.set(c, ws); manda(ws, { t: 'codigo', c }); ws.on('close', () => { if (espera.get(c) === ws) espera.delete(c); }); },
    entra: (id: string, u: { id: string; nombre: string }): void => { const m = mesa(id); if (!m || m.c.miembros.some(k => k.id === u.id)) return; const c: Campana = structuredClone(m.c); c.v++; let n = u.nombre, i = 2; while (c.miembros.some(k => k.n === n)) n = `${u.nombre} ${i++}`; c.miembros.push({ id: u.id, n, rol: 'jugador' }); datos.graba(m.c, c, { id: azarId(), tipo: 'miembro.entra', datos: {} }, u.id, false); m.c = c; publica(m); if (!m.clientes.size) mesas.delete(id); },
    cierra: (id: string): void => { director.olvida(id); for (const k of mesas.get(id)?.clientes ?? []) k.ws.close(4003, 'borrada'); mesas.delete(id); },
  };
};
