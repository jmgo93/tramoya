/** Consultas a OpenStreetMap, siempre a petición de una persona, de una en una y con memoria. Se apagan con MAPAS=no. */
const BUSCADOR = process.env.MAPAS_BUSCADOR ?? 'https://nominatim.openstreetmap.org/search', DATOS = process.env.MAPAS_DATOS ?? 'https://overpass-api.de/api/interpreter';
export const crearMapas = (agente: string) => {
  const memoria = new Map<string, { v: unknown; t: number }>(); let turno: Promise<unknown> = Promise.resolve();
  const guarda = (k: string, v: unknown): unknown => { memoria.set(k, { v, t: Date.now() }); while (memoria.size > 40) memoria.delete(memoria.keys().next().value!); return v; };
  const enCola = <T>(f: () => Promise<T>): Promise<T> => { const p = turno.then(f, f); turno = p.catch(() => undefined).then(() => new Promise(r => setTimeout(r, 1100))); return p; };
  const pide = async (u: string, cuerpo?: string): Promise<unknown> => {
    let r: Response; try { r = await fetch(u, { method: cuerpo ? 'POST' : 'GET', headers: { 'user-agent': agente, 'accept-language': 'es', ...(cuerpo ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, body: cuerpo, signal: AbortSignal.timeout(40000), redirect: 'error' }); } catch { throw new Error('No se puede llegar a OpenStreetMap ahora'); }
    if (r.status === 429 || r.status === 504) throw new Error('OpenStreetMap está ocupado. Prueba en un minuto o con una zona menor'); if (!r.ok || !r.body) throw new Error('OpenStreetMap ha rechazado la petición'); const l: Uint8Array[] = []; let n = 0; for await (const b of r.body) { n += b.length; if (n > 25e6) throw new Error('Esa zona tiene demasiados datos. Elige una menor'); l.push(b); } return JSON.parse(Buffer.concat(l).toString()) as unknown;
  };
  const una = (k: string, f: () => Promise<unknown>): Promise<unknown> => { const m = memoria.get(k); return m && Date.now() - m.t < 864e5 ? Promise.resolve(m.v) : enCola(async () => guarda(k, await f())); };
  return {
    busca: (t: string): Promise<unknown> => una('b' + t.toLowerCase(), async () => ((await pide(`${BUSCADOR}?format=jsonv2&limit=6&q=${encodeURIComponent(t)}`)) as { display_name: string; lat: string; lon: string }[]).map(x => ({ n: String(x.display_name).slice(0, 160), lat: Number(x.lat), lon: Number(x.lon) }))),
    zona: ([s, w, n, e]: [number, number, number, number]): Promise<unknown> => { const b = [s, w, n, e].map(x => x.toFixed(5)).join(','); return una('z' + b, () => pide(DATOS, 'data=' + encodeURIComponent(`[out:json][timeout:30][maxsize:60000000];(way[highway](${b});way[building](${b});way[waterway](${b});way[railway=rail](${b});way[natural~"^(water|wood|scrub|beach)$"](${b});way[landuse~"^(forest|grass|meadow|farmland|cemetery|orchard|vineyard)$"](${b});way[leisure~"^(park|garden|pitch)$"](${b});way[historic](${b});way[barrier=city_wall](${b});relation[natural=water](${b});relation[landuse=forest](${b});relation[building](${b});node[name][~"^(amenity|tourism|historic|place|natural|railway|man_made)$"~"."](${b}););out geom;`))); },
  };
};
