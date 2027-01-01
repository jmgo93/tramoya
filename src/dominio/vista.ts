import { vozNueva } from './base';
import type { Aspecto, Campana, EstadoIA, Ficha, Id, Mensaje, Rol, Tablero, Vista } from './tipos';
import { enCanal, nombrePublico } from './motor';
export interface Presencia { conectados: Id[]; pantallas: number; audio: boolean; deshacer: string | null; estadoIA: EstadoIA | null }
const bajo = (t: Tablero, [x, y]: [number, number]): boolean => t.tapas.some(k => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h);
/** Tablero sin secretos: imagen ya tapada, solo lugares visibles y nadie que esté bajo una zona oculta. */
const tableroPublico = (t: Tablero, se: (id: Id) => boolean, propia: Id | null): Tablero => ({ ...t, img: t.tapas.length ? t.publica : t.img, publica: null, fuente: null, estilo: '', tapas: [], lugares: t.lugares.filter(l => l.visible && !bajo(t, [l.x, l.y])).map(l => ({ ...l, secreto: '', escena: null, tablero: null })), trazos: t.trazos.filter(k => !k.p.some(q => bajo(t, q))), fichas: Object.fromEntries(Object.entries(t.fichas).filter(([id, p]) => se(id) && (id === propia || !bajo(t, p)))) });
const abiertos = (l: Aspecto[]): Aspecto[] => l.filter(a => !a.oculto && a.t);
/** Construye lo que puede ver un dispositivo. Lo secreto no se marca: no se incluye. */
export const vista = (c: Campana, id: Id, rol: Rol | 'pantalla', p: Presencia): Vista => {
  const master = rol === 'master', tele = rol === 'pantalla'; const pj = c.fichas.find(f => f.clase === 'pj' && f.dueno === id && !tele)?.id ?? null; const yo = { id, rol, pj }; const anfitrion = !tele && c.ia?.anfitrion === id;
  const mensajes = c.mensajes.filter((m): boolean => tele ? m.canal === 'escena' && !m.borrado : enCanal(m.canal, id, rol) || (master && m.vm));
  if (master) return { ...c, mensajes: mensajes.slice(-400), yo, ...p };
  const enseñado = tele && c.pantalla.k === 'retrato' ? c.pantalla.id : null; const se = (i: Id): boolean => c.fichas.some(f => f.id === i && (f.clase === 'pj' || f.enEscena || i === enseñado));
  const fichas = c.fichas.filter(f => se(f.id)).map((f): Ficha => {
    if (f.clase === 'pj') return f.dueno === id && !tele ? { ...f, aspectos: f.aspectos.filter(a => !a.oculto), secreto: '' } : { ...f, aspectos: abiertos(f.aspectos), notas: '', secreto: '', frases: [] };
    return { ...f, n: nombrePublico(f), alias: '', desc: f.revelado ? f.desc : '', img: f.revelado ? f.img : null, aspectos: abiertos(f.aspectos), habs: {}, proezas: [], destino: 0, recuperacion: 0, notas: '', secreto: '', dueno: null, voz: vozNueva(), frases: [] };
  });
  const e = c.escenas.find(x => x.id === c.escena); const limpio = (m: Mensaje): Mensaje => m.como.k === 'pnj' || m.como.k === 'narrador' ? { ...m, autor: '', como: m.como.k === 'pnj' ? { k: 'pnj', id: '' } : m.como } : m;
  const accion = c.accion && !c.accion.secreta && se(c.accion.a.quien) ? c.accion : null;
  return {
    id: c.id, n: c.n, codigo: anfitrion ? c.codigo : null, v: c.v, miembros: tele ? [] : c.miembros, reglas: c.reglas, fichas,
    escenas: e ? [{ ...e, secreto: '', pnjs: [], voz: null, ambiente: null, tablero: null, aspectos: abiertos(e.aspectos), zonas: e.zonas.map(z => ({ ...z, aspectos: abiertos(z.aspectos) })) }] : [], escena: c.escena,
    papeles: c.papeles.filter(x => tele ? c.pantalla.k === 'papel' && c.pantalla.id === x.id : x.para === 'todos' || (Array.isArray(x.para) && x.para.includes(id))).map(x => ({ ...x, para: 'todos' as const, escena: null })),
    relojes: c.relojes.filter(r => r.publico), conflicto: c.conflicto ? { ...c.conflicto, participan: c.conflicto.participan.filter(se), hechos: c.conflicto.hechos.filter(se), turno: c.conflicto.turno && se(c.conflicto.turno) ? c.conflicto.turno : null, deuda: {} } : null,
    accion, historial: tele ? [] : c.historial.filter(a => !a.secreta && se(a.a.quien)), forzar: c.forzar.filter(f => f.para === pj), destinoMaster: c.destinoMaster, pantalla: tele ? c.pantalla : { k: 'escena' },
    mensajes: mensajes.slice(tele ? -5 : -400).map(limpio), masterLee: c.masterLee, sesion: c.sesion, pausa: c.pausa, hora: c.hora, medios: [], tableros: c.tableros.filter(t => t.id === c.tablero).map(t => tableroPublico(t, i => se(i) && i !== enseñado || c.fichas.some(f => f.id === i && f.enEscena), pj)), tablero: c.tablero, ambiente: c.ambiente, sonido: c.sonido, tutorial: null, peticiones: c.peticiones, ia: c.ia ? { ...c.ia, memoria: [] } : null, yo, ...p, deshacer: anfitrion ? p.deshacer : null, estadoIA: p.estadoIA && { ...p.estadoIA, ...(anfitrion ? {} : { gasto: null, tope: null, aviso: p.estadoIA.aviso ? 'La IA se ha parado. Avisa a quien organiza la mesa.' : '' }) },
  };
};
