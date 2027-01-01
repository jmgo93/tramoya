import { bt, h, poner, type Hijo } from './ui';
import { subeImagen } from './red';
export const aviso = (t: string, mal = false): void => { let z = document.querySelector('.avisos'); if (!z) { z = h('div.avisos', { role: 'status', 'aria-live': 'polite' }); document.body.append(z); } const e = h('div', { class: mal ? 'mal' : '' }, t); const d = [...document.querySelectorAll('dialog[open]')].at(-1); (d ?? document.body).append(z); z.append(e); setTimeout(() => e.remove(), 4200); };
export const intenta = async (f: () => Promise<unknown>): Promise<boolean> => { try { await f(); return true; } catch (e) { aviso(e instanceof Error ? e.message : 'Error', true); return false; } };
export const abre = (titulo: string, cuerpo: Hijo, cls = ''): (() => void) => {
  const cierra = (): void => { d.close(); }; const d = h('dialog', { class: cls, 'aria-label': titulo, onclose: () => { const z = d.querySelector('.avisos'); if (z) document.body.append(z); d.remove(); } }, h('header', null, h('h2', null, titulo), bt('Cerrar', cierra, 'llano')), h('div.cuerpo', null, cuerpo)); document.body.append(d); d.showModal(); return cierra;
};
export const confirma = (t: string, si: string, f: () => void): void => { const c = abre(t, h('div.fila', null, bt(si, () => { c(); f(); }, 'peligro'), bt('Volver', () => c())), 'chico'); };
let cuenta = 0;
export const campo = (n: string, e: HTMLElement, ayuda = ''): HTMLElement => { e.id ||= `c${++cuenta}`; return h('div.campo', null, h('label', { for: e.id }, n), e, ayuda && h('small', null, ayuda)); };
export const entrada = (v: string, max = 100, atr: Record<string, unknown> = {}): HTMLInputElement => h('input', { value: v, maxlength: max, ...atr });
export const area = (v: string, max = 4000, filas = 5): HTMLTextAreaElement => h('textarea', { value: v, maxlength: max, rows: filas });
export const elige = (ops: [string, string][], v: string, f?: (v: string) => void, atr: Record<string, unknown> = {}): HTMLSelectElement => h('select', { value: v, onchange: (e: Event) => f?.((e.target as HTMLSelectElement).value), ...atr }, ops.map(([k, n]) => h('option', { value: k }, n)));
export const marca = (n: string, v: boolean): { e: HTMLElement; v(): boolean } => { const i = h('input', { type: 'checkbox', checked: v }); return { e: h('label.marca', null, i, n), v: () => i.checked }; };
/** La mesa la rellena para poder elegir de la biblioteca. */
export const galeria: { abre: ((usa: (u: string) => void) => void) | null } = { abre: null };
/** Lista de elementos que se pueden añadir y quitar dentro de un formulario. */
export const filas = <T>(ini: T[], pinta: (x: T | null) => { e: HTMLElement; lee(): Record<string, unknown> | null }, mas: string): { e: HTMLElement; lee(): Record<string, unknown>[] } => {
  const l: { e: HTMLElement; lee(): Record<string, unknown> | null }[] = []; const z = h('div.filas'); const pon = (x: T | null): void => { const f = pinta(x); l.push(f); z.append(h('div.linea', null, f.e, bt('Quitar', () => { l.splice(l.indexOf(f), 1); f.e.parentElement!.remove(); }, 'llano'))); }; ini.forEach(pon);
  return { e: h('div', null, z, bt(mas, () => { pon(null); z.lastElementChild?.querySelector<HTMLElement>('input,textarea')?.focus(); })), lee: () => l.map(f => f.lee()).filter(k => k !== null) };
};
export const imagen = (v: string | null): { e: HTMLElement; v(): string | null } => { let u = v; const z = h('div.imagen'); const pinta = (): void => poner(z, u ? h('img', { src: u, alt: '' }) : h('span', null, 'Sin imagen'), bt(u ? 'Cambiar imagen' : 'Subir imagen', () => { const i = h('input', { type: 'file', accept: 'image/*', onchange: () => { const f = i.files?.[0]; if (f) void intenta(async () => { u = await subeImagen(f); pinta(); }); } }); i.click(); }), galeria.abre ? bt('De la biblioteca', () => galeria.abre!(x => { u = x; pinta(); })) : '', u ? bt('Quitar', () => { u = null; pinta(); }, 'llano') : ''); pinta(); return { e: z, v: () => u }; };
