import type { Ficha, Lugar, Tablero, Trazo } from '../dominio/tipos';
import { h, poner } from './ui';
// Compartido con la pantalla de la tele: nada de sintaxis de biblioteca posterior a 2018
const NS = 'http://www.w3.org/2000/svg';
const s = (t: string, a: Record<string, string | number>): SVGElement => { const e = document.createElementNS(NS, t); for (const k of Object.keys(a)) e.setAttribute(k, String(a[k])); return e; };
export const trazoSvg = (k: Trazo, w: number, a: number): SVGElement => {
  const p = k.p.map(q => `${(q[0] * w).toFixed(1)},${(q[1] * a).toFixed(1)}`).join(' ');
  if (k.k === 'texto') { const q = k.p[0] || [0, 0], e = s('text', { x: q[0] * w, y: q[1] * a, fill: k.c, 'font-size': k.g * w / 500, 'text-anchor': 'middle', 'font-family': 'Bricolage,Arial,sans-serif', 'font-weight': 800, stroke: '#0b1110', 'stroke-width': k.g * w / 3200, 'paint-order': 'stroke' }); e.textContent = k.t; return e; }
  return k.k === 'area' ? s('polygon', { points: p, fill: k.c, 'fill-opacity': .38, stroke: k.c, 'stroke-width': w / 500, 'stroke-linejoin': 'round' }) : s('polyline', { points: p, fill: 'none', stroke: k.c, 'stroke-width': k.g * w / 2400, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
};
export interface OpcionesPlano { master: boolean; mia(f: Ficha): boolean; lugar(l: Lugar): void; elegido?: string | null }
/** Tablero en porcentajes: cabe en cualquier tamaño. Las fichas se conservan entre pintadas para que se deslicen al moverse. */
export const crearPlano = () => {
  const img = h('img.fondo1', { alt: '', draggable: 'false' }), svg = s('svg', { class: 'trazos', preserveAspectRatio: 'none' }), tapas = h('div.capa'), lugares = h('div.capa'), fichas = h('div.capa'), nota = h('p.espera', { hidden: true }, 'Preparando el tablero'), e = h('div.plano'); [img, svg, tapas, lugares, fichas, nota].forEach(x => { e.appendChild(x); });
  const M: { [id: string]: HTMLButtonElement } = {}; let firma = '', src = '';
  const pon = (t: Tablero, fs: Ficha[], o: OpcionesPlano): void => {
    e.style.width = t.w + 'px'; e.style.height = t.h + 'px'; const u = t.img || ''; if (u !== src) { src = u; if (u) img.src = u; else img.removeAttribute('src'); img.setAttribute('alt', t.t); } img.hidden = !u; nota.hidden = !!u || o.master;
    const f1 = JSON.stringify([t.trazos, t.rejilla, t.w, t.h]); if (f1 !== firma) { firma = f1; while (svg.firstChild) svg.removeChild(svg.firstChild); svg.setAttribute('viewBox', `0 0 ${t.w} ${t.h}`); if (t.rejilla) { const q = t.w / t.rejilla; let d = ''; for (let i = 1; i < t.rejilla; i++) d += `M${i * q} 0V${t.h}`; for (let y = q; y < t.h; y += q) d += `M0 ${y}H${t.w}`; svg.appendChild(s('path', { d, stroke: '#ffffff', 'stroke-opacity': .2, 'stroke-width': t.w / 1600, fill: 'none' })); } t.trazos.forEach(k => { const g = trazoSvg(k, t.w, t.h); g.setAttribute('data-id', k.id); svg.appendChild(g); }); }
    poner(tapas, t.tapas.map(k => h('div.tapa', { 'data-id': k.id, style: `left:${k.x * 100}%;top:${k.y * 100}%;width:${k.w * 100}%;height:${k.h * 100}%` })));
    poner(lugares, t.lugares.map(l => h('button', { type: 'button', class: 'lugar' + (l.visible ? '' : ' oculto') + (o.elegido === l.id ? ' elegido' : ''), 'data-id': l.id, style: `left:${l.x * 100}%;top:${l.y * 100}%`, 'aria-label': `Lugar: ${l.n}${l.visible ? '' : ', oculto'}`, onclick: () => o.lugar(l) }, h('i'), h('span', null, l.n))));
    const van: { [id: string]: boolean } = {}; for (const f of fs) { const p = t.fichas[f.id]; if (!p) continue; van[f.id] = true; let b = M[f.id]; if (!b) { b = M[f.id] = h('button.ficha1', { type: 'button', 'data-id': f.id }); fichas.appendChild(b); } const mia = o.mia(f), fa = [f.n, f.img, f.clase, f.fuera, mia, o.master && f.clase === 'pnj' && !f.enEscena].join('|'); if (b.dataset.f !== fa) { b.dataset.f = fa; b.className = `ficha1 ${f.clase}${f.fuera ? ' fuera' : ''}${mia ? ' mia' : ''}${o.master && f.clase === 'pnj' && !f.enEscena ? ' oculto' : ''}`; b.setAttribute('aria-label', `Ficha de ${f.n}${mia ? '. Muévela con las flechas' : ''}`); poner(b, f.img ? h('img', { src: f.img, alt: '', draggable: 'false' }) : h('b', null, f.n.slice(0, 1)), h('span', null, f.n)); } if (!b.classList.contains('arrastra')) { b.style.left = p[0] * 100 + '%'; b.style.top = p[1] * 100 + '%'; } }
    for (const id of Object.keys(M)) if (!van[id]) { fichas.removeChild(M[id]!); delete M[id]; }
  };
  return { e, svg, pon };
};
