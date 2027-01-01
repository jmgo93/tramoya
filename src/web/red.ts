import type { Vista } from '../dominio/tipos';
export class ErrorApi extends Error {}
export const pide = async <T>(ruta: string, metodo = 'GET', datos?: unknown): Promise<T> => {
  const blob = datos instanceof Blob; const r = await fetch(ruta, { method: metodo, ...(datos === undefined ? {} : { body: blob ? datos : JSON.stringify(datos), headers: blob ? { 'content-type': datos.type || 'application/octet-stream' } : { 'content-type': 'application/json' } }) }).catch(() => { throw new ErrorApi('No hay conexión con el servidor'); });
  const v = await r.json().catch(() => ({})) as T & { error?: string }; if (!r.ok) throw new ErrorApi(v.error ?? 'Error del servidor'); return v;
};
interface Espera { ok(): void; mal(e: Error): void; x: string }
export interface Linea { orden(tipo: string, datos?: Record<string, unknown>): Promise<void>; cierra(): void }
/** Conexión con la mesa. Reenvía lo pendiente al volver: el servidor descarta lo que ya aplicó. */
export const enlaza = (id: string, al: { vista(v: Vista): void; estado(e: 'lista' | 'cortada' | 'fuera'): void }): Linea => {
  let ws: WebSocket | null = null, v: Partial<Vista> = {}, fin = false, n = 0; const cola = new Map<string, Espera>();
  const abre = (): void => {
    if (fin) return; const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?campana=${id}`);
    s.onopen = () => { n = 0; al.estado('lista'); for (const e of cola.values()) s.send(e.x); };
    s.onmessage = e => { const m = JSON.parse(String(e.data)) as { t: string; todo?: boolean; d?: Partial<Vista>; de?: string; e?: string }; if (m.t === 'vista') { v = m.todo ? m.d! : { ...v, ...m.d }; al.vista(v as Vista); } else if (m.de) { const k = cola.get(m.de); cola.delete(m.de); if (m.t === 'ok') k?.ok(); else k?.mal(new ErrorApi(m.e ?? 'Error')); } };
    s.onclose = e => { if (fin) return; if (e.code === 4003) { fin = true; al.estado('fuera'); return; } al.estado('cortada'); setTimeout(abre, Math.min(8000, 400 * 2 ** n++)); };
  };
  abre(); addEventListener('online', () => { if (ws && ws.readyState > 1) abre(); });
  return { orden: (tipo, datos = {}) => new Promise((ok, mal) => { const o = crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); const x = JSON.stringify({ id: o, tipo, datos }); cola.set(o, { ok, mal, x }); if (ws?.readyState === 1) ws.send(x); }), cierra: () => { fin = true; ws?.close(); } };
};
export const subeArchivo = async (b: Blob): Promise<string> => (await pide<{ url: string }>('/api/archivo', 'POST', b)).url;
export const lienzoAJpg = (c: HTMLCanvasElement, q = .86): Promise<Blob> => new Promise((ok, mal) => c.toBlob(x => x ? ok(x) : mal(new ErrorApi('No se puede preparar la imagen')), 'image/jpeg', q));
export const subeImagen = async (f: Blob, max = 1600): Promise<string> => (await subeImagenMedida(f, max)).url;
export const subeImagenMedida = async (f: Blob, max: number): Promise<{ url: string; w: number; h: number }> => {
  const b = await createImageBitmap(f).catch(() => { throw new ErrorApi('No se puede leer esa imagen'); }); const k = Math.min(1, max / Math.max(b.width, b.height)); const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
  return { url: await subeArchivo(await lienzoAJpg(c)), w: c.width, h: c.height };
};
