import { ESQUEMA } from '../dominio/ia';
/** Conectores con los modelos. Cada uno recibe lo mismo y devuelve texto JSON y consumo. */
export type Proveedor = 'openai' | 'anthropic' | 'google' | 'deepseek';
export const PROVEEDORES: Record<Proveedor, { n: string; url: string; variable: string }> = {
  openai: { n: 'OpenAI', url: 'https://api.openai.com/v1', variable: 'OPENAI_API_KEY' }, anthropic: { n: 'Anthropic', url: 'https://api.anthropic.com/v1', variable: 'ANTHROPIC_API_KEY' },
  google: { n: 'Google', url: 'https://generativelanguage.googleapis.com/v1beta/openai', variable: 'GEMINI_API_KEY' }, deepseek: { n: 'DeepSeek', url: 'https://api.deepseek.com', variable: 'DEEPSEEK_API_KEY' },
};
export interface Modelo { id: string; n: string; p: Proveedor; /** dólares por millón de tokens */ entrada: number; cache: number; escribe: number; salida: number; esfuerzo: string | null }
/** Precios de lista consultados el 29-12-2026. Gemini, con la tarifa que anuncia desde el 1-1-2027; DeepSeek, en hora punta. */
export const MODELOS: Modelo[] = [
  { id: 'gpt-6-luna', n: 'GPT-6 Luna', p: 'openai', entrada: .1, cache: .01, escribe: .125, salida: .5, esfuerzo: 'low' }, { id: 'gpt-6.2-sol', n: 'GPT-6.2 Sol', p: 'openai', entrada: 2, cache: .1, escribe: 2.5, salida: 10, esfuerzo: 'low' },
  { id: 'claude-haiku-5-5', n: 'Claude Haiku 5.5', p: 'anthropic', entrada: .1, cache: .01, escribe: .125, salida: .5, esfuerzo: 'low' }, { id: 'claude-sonnet-5-6', n: 'Claude Sonnet 5.6', p: 'anthropic', entrada: 2, cache: .1, escribe: 2.5, salida: 10, esfuerzo: 'low' },
  { id: 'gemini-3.8-flash', n: 'Gemini 3.8 Flash', p: 'google', entrada: 1.5, cache: .15, escribe: 1.5, salida: 7.5, esfuerzo: 'low' }, { id: 'deepseek-flash', n: 'DeepSeek Flash', p: 'deepseek', entrada: .3, cache: .006, escribe: .3, salida: 1.2, esfuerzo: null },
];
export const modelo = (id: string): Modelo | undefined => MODELOS.find(m => m.id === id);
export interface Uso { entrada: number; cache: number; escribe: number; salida: number }
export interface Pregunta { normas: string; escena: string; turno: string; clave: string; url?: string; max?: number; sesion?: string }
export class ErrorIA extends Error { constructor(t: string, public repite = false, public uso: Uso | null = null) { super(t); } }
export const coste = (m: Modelo, u: Uso): number => (u.entrada * m.entrada + u.cache * m.cache + u.escribe * m.escribe + u.salida * m.salida) / 1e6;
export const MAXIMO_SALIDA = 4000;
/** Lo más que puede costar una llamada. Se calcula por lo alto, antes de hacerla. */
export const techo = (m: Modelo, q: Pregunta): number => ((q.normas.length + q.escena.length + q.turno.length) / 2.5 * Math.max(m.entrada, m.escribe) + (q.max ?? MAXIMO_SALIDA) * m.salida) / 1e6;

type J = Record<string, unknown>;
const n = (v: unknown): number => typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0; const o = (v: unknown): J => v && typeof v === 'object' ? v as J : {}; const l = (v: unknown): J[] => Array.isArray(v) ? v as J[] : [];
const lee = (t: string): unknown => { const s = t.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''); return JSON.parse(s.slice(Math.max(0, s.indexOf('{')), s.lastIndexOf('}') + 1)); };
const prepara = (m: Modelo, q: Pregunta): { ruta: string; cab: Record<string, string>; cuerpo: J } => {
  const max = q.max ?? MAXIMO_SALIDA, bearer = { authorization: `Bearer ${q.clave}` };
  if (m.p === 'openai') return { ruta: '/responses', cab: bearer, cuerpo: { model: m.id, store: false, max_output_tokens: max, reasoning: { effort: m.esfuerzo }, ...(q.sesion ? { prompt_cache_key: q.sesion } : {}), input: [{ role: 'developer', content: q.normas }, { role: 'developer', content: q.escena }, { role: 'user', content: q.turno }], text: { format: { type: 'json_schema', name: 'turno', strict: true, schema: ESQUEMA } } } };
  if (m.p === 'anthropic') return { ruta: '/messages', cab: { 'x-api-key': q.clave, 'anthropic-version': '2026-10-21' }, cuerpo: { model: m.id, max_tokens: max, system: [q.normas, q.escena].map(text => ({ type: 'text', text, cache_control: { type: 'ephemeral' } })), messages: [{ role: 'user', content: q.turno }], output_config: { effort: m.esfuerzo, format: { type: 'json_schema', schema: ESQUEMA } } } };
  return { ruta: '/chat/completions', cab: bearer, cuerpo: { model: m.id, max_tokens: max, messages: [{ role: 'system', content: `${q.normas}\n\n${q.escena}` }, { role: 'user', content: q.turno }], ...(m.esfuerzo ? { reasoning_effort: m.esfuerzo } : {}), response_format: m.p === 'deepseek' ? { type: 'json_object' } : { type: 'json_schema', json_schema: { name: 'turno', strict: true, schema: ESQUEMA } } } };
};
const extrae = (m: Modelo, r: J): { txt: string; corta: boolean; niega: boolean; uso: Uso } => {
  const u = o(r.usage);
  if (m.p === 'openai') { const p = l(r.output).filter(x => x.type === 'message').flatMap(x => l(x.content)), d = o(u.input_tokens_details), c = n(d.cached_tokens), w = n(d.cache_write_tokens); return { txt: p.filter(x => x.type === 'output_text').map(x => String(x.text)).join(''), corta: r.status !== 'completed', niega: p.some(x => x.type === 'refusal'), uso: { entrada: Math.max(0, n(u.input_tokens) - c - w), cache: c, escribe: w, salida: n(u.output_tokens) } }; }
  if (m.p === 'anthropic') return { txt: l(r.content).filter(x => x.type === 'text').map(x => String(x.text)).join(''), corta: r.stop_reason !== 'end_turn' && r.stop_reason !== 'refusal', niega: r.stop_reason === 'refusal', uso: { entrada: n(u.input_tokens), cache: n(u.cache_read_input_tokens), escribe: n(u.cache_creation_input_tokens), salida: n(u.output_tokens) } };
  const e = l(r.choices)[0] ?? {}, c = n(o(u.prompt_tokens_details).cached_tokens) || n(u.prompt_cache_hit_tokens); return { txt: String(o(e.message).content ?? ''), corta: e.finish_reason === 'length', niega: e.finish_reason === 'content_filter', uso: { entrada: Math.max(0, n(u.prompt_tokens) - c), cache: c, escribe: 0, salida: Math.max(n(u.completion_tokens), n(u.total_tokens) - n(u.prompt_tokens)) } };
};
/** Hace la pregunta. Reintenta una vez los fallos pasajeros. Lanza ErrorIA con el consumo si ya se ha pagado algo. */
export const pregunta = async (m: Modelo, q: Pregunta): Promise<{ v: unknown; uso: Uso; ms: number }> => {
  const { ruta, cab, cuerpo } = prepara(m, q), t = Date.now(), nombre = PROVEEDORES[m.p].n;
  for (let i = 0; ; i++) {
    let r: Response;
    try { r = await fetch((q.url ?? PROVEEDORES[m.p].url) + ruta, { method: 'POST', headers: { 'content-type': 'application/json', ...cab }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(75000) }); }
    catch { throw new ErrorIA(`No hay respuesta de ${nombre}`, true); }
    if (!r.ok) {
      const e = o(o(await r.json().catch(() => ({}))).error); if (i === 0 && (r.status === 429 || r.status >= 500) && e.code !== 'insufficient_quota') { await new Promise(k => setTimeout(k, Math.min(8000, (Number(r.headers.get('retry-after')) || 2) * 1000))); continue; }
      console.error('IA', m.id, r.status, String(e.message ?? '').replaceAll(q.clave, '…').slice(0, 300)); throw new ErrorIA(r.status === 401 || r.status === 403 ? `${nombre} no acepta la clave` : e.code === 'insufficient_quota' || r.status === 402 ? `No queda saldo en ${nombre}` : r.status === 429 ? `${nombre} pide esperar un poco` : r.status === 404 ? `${nombre} no ofrece ${m.n} a esta cuenta` : r.status >= 500 ? `${nombre} tiene problemas ahora mismo` : `${nombre} ha rechazado la petición (${r.status})`, r.status === 429 || r.status >= 500);
    }
    const x = extrae(m, o(await r.json().catch(() => { throw new ErrorIA(`${nombre} ha contestado algo ilegible`, true); }))); if (x.niega) throw new ErrorIA(`${m.n} no ha querido contestar`, true, x.uso); if (x.corta) throw new ErrorIA(`${m.n} ha dejado la respuesta a medias`, true, x.uso);
    try { return { v: lee(x.txt), uso: x.uso, ms: Date.now() - t }; } catch { throw new ErrorIA(`${m.n} no ha respetado el formato`, true, x.uso); }
  }
};
