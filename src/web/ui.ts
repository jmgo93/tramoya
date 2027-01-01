export type Hijo = Node | string | number | false | null | undefined | Hijo[];
type Atr = Record<string, unknown>;
export const h = <K extends keyof HTMLElementTagNameMap>(sel: K | `${K}.${string}`, atr?: Atr | null, ...hijos: Hijo[]): HTMLElementTagNameMap[K] => {
  const [tag, ...cls] = sel.split('.'); const e = document.createElement(tag as K); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(atr || {})) { if (v === false || v === null || v === undefined) continue; if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener); else if (k !== 'value') e.setAttribute(k, v === true ? '' : String(v)); }
  mete(e, hijos); if (atr && 'value' in atr) (e as unknown as HTMLInputElement).value = String(atr.value ?? ''); return e;
};
const mete = (e: Element, l: Hijo[]): void => { for (const x of l) if (Array.isArray(x)) mete(e, x); else if (x !== false && x !== null && x !== undefined) e.appendChild(x instanceof Node ? x : document.createTextNode(String(x))); };
export const poner = (e: Element, ...x: Hijo[]): void => { while (e.firstChild) e.removeChild(e.firstChild); mete(e, x); };
export const bt = (t: string, f: () => void, cls = '', atr: Atr = {}): HTMLButtonElement => h('button', { type: 'button', class: 'bt ' + cls, onclick: f, ...atr }, t);
export const signo = (n: number): string => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
const CARAS = [-1, 0, 1, -1, 0, 1], GIRO = ['rotateY(0deg)', 'rotateY(-90deg)', 'rotateY(-180deg)', 'rotateY(90deg)', 'rotateX(-90deg)', 'rotateX(90deg)'];
/** Dados Fate en tres dimensiones con CSS. El valor lo manda el servidor. */
export const dados = (v: number[], nuevos: boolean): HTMLElement => h('div', { class: 'dados' + (nuevos ? ' ruedan' : ''), role: 'img', 'aria-label': 'Dados: ' + v.map(signo).join(', ') }, v.map((x, i) => {
  const c = CARAS.indexOf(x) + (i % 2 ? 3 : 0); return h('div.dado', { style: `--i:${i}` }, h('div.cubo', { style: `transform:${GIRO[c]!}` }, CARAS.map((k, j) => h('i', { class: 'c' + j }, k > 0 ? '+' : k < 0 ? '−' : ''))));
}));
