// Puente de solo lectura hacia las fuentes públicas del Ayuntamiento de Burgos.
// Hace falta porque el navegador no puede pedirlas directamente (sin CORS).
const BASE = "https://movilidad.aytoburgos.es/rutas-en-directo?p_p_id=as_asac_isaenext_IsaenextWebPortlet&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage";
const GTFS = "https://www.aytoburgos.es/GTFS/Google_transit.zip";
const P = "&_as_asac_isaenext_IsaenextWebPortlet_";
const LINE = /^[0-9A-Z]{1,4}$/;
const cache = new Map<string, { at: number; body: string }>();

async function get(url: string, ttl: number): Promise<string> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.body;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("origen " + r.status);
  const body = await r.text();
  JSON.parse(body);
  if (cache.size > 800) cache.clear();
  cache.set(url, { at: Date.now(), body });
  return body;
}

Deno.serve(async (req) => {
  const cors = { "Access-Control-Allow-Origin": "https://argu5454.github.io", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "GET") return new Response("", { status: 405, headers: cors });
  const u = new URL(req.url);
  const what = u.searchParams.get("q");
  const json = (body: string, status = 200) => new Response(body, { status, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    if (what === "gtfs") {
      const r = await fetch(GTFS, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error("origen " + r.status);
      return new Response(r.body, { headers: { ...cors, "Content-Type": "application/zip", "Cache-Control": "public, max-age=21600" } });
    }
    if (what === "buses") {
      const lines = (u.searchParams.get("lines") ?? "").split(",").filter((l) => LINE.test(l)).slice(0, 35);
      const out: unknown[] = [];
      let failed = 0;
      await Promise.all(lines.map(async (l) => {
        try {
          const list = JSON.parse(await get(`${BASE}&p_p_resource_id=resourceVehicles${P}line=${l}${P}label=${l}`, 9000));
          for (const v of list) out.push({ id: v.id, lat: v.lat, lon: v.lng, ruta: v.ruta, line: l });
        } catch { failed++; }
      }));
      if (lines.length && failed === lines.length) throw new Error("sin respuesta del Ayuntamiento");
      return json(JSON.stringify(out));
    }
    if (what === "parada") {
      const n = u.searchParams.get("num") ?? "";
      if (!/^\d{1,5}$/.test(n)) return json('{"error":"parada"}', 400);
      return json(await get(`${BASE}&p_p_resource_id=resourceEstimations${P}line=01${P}tipo=1${P}nodoIds=${n}%2C`, 9000));
    }
    return json('{"error":"consulta desconocida"}', 400);
  } catch (e) {
    return json(JSON.stringify({ error: String((e as Error).message) }), 502);
  }
});
