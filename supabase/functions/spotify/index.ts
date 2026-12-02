// Dúo · función "spotify": conecta cuentas, consulta lo que suena cada minuto, guarda el historial y avisa al otro.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const APP_URL = "https://argu5454.github.io/duo/";
const SCOPES = "user-read-currently-playing user-read-playback-state";
const CORS = {
  "Access-Control-Allow-Origin": "https://argu5454.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Cfg = { vapid_public: string; vapid_private: string; hook_secret: string };
let cfg: Cfg | null = null;
async function config() {
  if (cfg) return cfg;
  const { data, error } = await sb.rpc("push_config");
  if (error) throw error;
  cfg = data as Cfg;
  webpush.setVapidDetails(APP_URL, cfg.vapid_public, cfg.vapid_private);
  return cfg;
}
async function clientId(): Promise<string> {
  const { data } = await sb.from("settings").select("spotify_client_id").eq("id", 1).single();
  if (!data?.spotify_client_id) throw new Error("Spotify todavía no está configurado");
  return data.spotify_client_id;
}

const b64url = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const randomStr = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));

async function userFromJwt(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const jwt = auth.replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data } = await sb.auth.getUser(jwt);
  const id = data?.user?.id;
  if (!id) return null;
  const { data: m } = await sb.from("members").select("id").eq("id", id).maybeSingle();
  return m ? id : null;
}

async function tokenRequest(params: Record<string, string>) {
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

/* ---------- avisos ---------- */
async function push(to: string[], title: string, body: string, tag: string, url = APP_URL) {
  if (!to.length) return;
  await config();
  const { data: subs } = await sb.from("push_subscriptions").select("*").in("user_id", to);
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, tag, url }), { TTL: 60 * 30, urgency: "normal" });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    }
  }
}

/* ---------- consultar a Spotify ---------- */
type Tok = { user_id: string; refresh_token: string; access_token: string | null; expires_at: string | null };
async function accessToken(t: Tok, cid: string): Promise<string | null> {
  if (t.access_token && t.expires_at && Date.parse(t.expires_at) > Date.now() + 60_000) return t.access_token;
  const { ok, status, j } = await tokenRequest({ grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: cid });
  if (!ok) {
    if (status === 400) { // permiso retirado o caducado
      await sb.from("spotify_tokens").delete().eq("user_id", t.user_id);
      await sb.from("spotify_status").upsert({ user_id: t.user_id, connected: false, is_playing: false, updated_at: new Date().toISOString() });
    }
    return null;
  }
  const upd = { access_token: j.access_token, expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString(), updated_at: new Date().toISOString(),
    ...(j.refresh_token ? { refresh_token: j.refresh_token } : {}) };
  await sb.from("spotify_tokens").update(upd).eq("user_id", t.user_id);
  return j.access_token;
}

async function pollUser(t: Tok, cid: string, members: { id: string; name: string; music_alerts: boolean }[]) {
  const at = await accessToken(t, cid);
  if (!at) return "sin_permiso";
  const r = await fetch("https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode", { headers: { Authorization: `Bearer ${at}` } });
  if (r.status === 429 || r.status >= 500) return "ocupado";
  if (r.status === 401) { await sb.from("spotify_tokens").update({ access_token: null }).eq("user_id", t.user_id); return "token"; }
  const { data: prev } = await sb.from("spotify_status").select("*").eq("user_id", t.user_id).maybeSingle();
  const now = new Date();
  let cur: Record<string, unknown> = { is_playing: false };
  if (r.status === 200) {
    const j = await r.json().catch(() => null);
    const it = j?.item;
    if (it) {
      const isEp = it.type === "episode";
      const imgs = (isEp ? it.images : it.album?.images) || [];
      cur = {
        is_playing: !!j.is_playing, track_id: it.id || it.uri || it.name, title: it.name,
        artists: isEp ? (it.show?.name || "") : (it.artists || []).map((a: { name: string }) => a.name).join(", "),
        album: isEp ? "Podcast" : (it.album?.name || ""), image: (imgs[1] || imgs[0])?.url || null,
        url: it.external_urls?.spotify || null, progress_ms: j.progress_ms ?? null, duration_ms: it.duration_ms ?? null,
      };
    }
  } else if (r.status !== 204) return "error_" + r.status;

  const playing = !!cur.is_playing;
  const newTrack = playing && cur.track_id && cur.track_id !== prev?.track_id;
  const idleMs = prev?.last_playing_at ? now.getTime() - Date.parse(prev.last_playing_at) : Infinity;
  const sessionStart = playing && (!prev?.is_playing) && idleMs > 20 * 60_000;
  const row: Record<string, unknown> = { user_id: t.user_id, connected: true, updated_at: now.toISOString(), ...cur };
  if (!cur.track_id && prev) { // nada sonando: conservamos la última canción
    for (const k of ["track_id", "title", "artists", "album", "image", "url"]) row[k] = prev[k];
  }
  if (playing) row.last_playing_at = now.toISOString();
  if (newTrack) row.started_at = now.toISOString();

  // Historial: canción nueva, o la misma retomada tras un rato
  if (playing && (newTrack || (!prev?.is_playing && idleMs > 10 * 60_000))) {
    await sb.from("spotify_history").insert({ user_id: t.user_id, track_id: cur.track_id, title: cur.title, artists: cur.artists, image: cur.image, url: cur.url, played_at: now.toISOString() });
  }
  // Aviso al otro: al empezar a escuchar tras 20 min sin música, como mucho uno por hora
  if (sessionStart && (!prev?.last_alert_at || now.getTime() - Date.parse(prev.last_alert_at) > 60 * 60_000)) {
    const me = members.find((m) => m.id === t.user_id);
    const to = members.filter((m) => m.id !== t.user_id && m.music_alerts).map((m) => m.id);
    if (to.length) {
      await push(to, "Música", `${me?.name || "Tu pareja"} está escuchando ${cur.title}${cur.artists ? " · " + cur.artists : ""}`, "music-" + t.user_id);
      row.last_alert_at = now.toISOString();
    }
  }
  await sb.from("spotify_status").upsert(row);
  return playing ? "sonando" : "parado";
}

async function pollAll(onlyStale = false) {
  const cid = await clientId();
  const { data: toks } = await sb.from("spotify_tokens").select("*");
  const { data: members } = await sb.from("members").select("id,name,music_alerts");
  const out: Record<string, string> = {};
  for (const t of (toks || []) as Tok[]) {
    if (onlyStale) {
      const { data: s } = await sb.from("spotify_status").select("updated_at").eq("user_id", t.user_id).maybeSingle();
      if (s && Date.now() - Date.parse(s.updated_at) < 20_000) { out[t.user_id] = "reciente"; continue; }
    }
    try { out[t.user_id] = await pollUser(t, cid, members || []); } catch (e) { out[t.user_id] = "error: " + String(e); }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === "poll") {
      const c = await config();
      if (req.headers.get("x-duo-secret") !== c.hook_secret) return json({ error: "forbidden" }, 403);
      return json({ ok: true, result: await pollAll() });
    }

    if (action === "callback") {
      const nonce = String(body.state || ""), code = String(body.code || "");
      const { data: p } = await sb.from("spotify_pending").select("*").eq("nonce", nonce).maybeSingle();
      if (!p || Date.now() - Date.parse(p.created_at) > 15 * 60_000) return json({ error: "El enlace ha caducado. Vuelve a darle a Conectar Spotify." }, 400);
      const cid = await clientId();
      const { ok, j } = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: APP_URL, client_id: cid, code_verifier: p.verifier });
      await sb.from("spotify_pending").delete().eq("nonce", nonce);
      if (!ok || !j.refresh_token) return json({ error: "Spotify no ha dado permiso: " + (j.error_description || j.error || "error desconocido") }, 400);
      await sb.from("spotify_tokens").upsert({ user_id: p.user_id, refresh_token: j.refresh_token, access_token: j.access_token,
        expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString(), updated_at: new Date().toISOString() });
      await sb.from("spotify_status").upsert({ user_id: p.user_id, connected: true, updated_at: new Date(0).toISOString() });
      const result = await pollAll(true).catch((e) => ({ error: String(e) }));
      return json({ ok: true, result });
    }

    const uid = await userFromJwt(req);
    if (!uid) return json({ error: "Inicia sesión en Dúo" }, 401);

    if (action === "start") {
      const cid = await clientId();
      const verifier = randomStr(48), nonce = randomStr(24);
      const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
      await sb.from("spotify_pending").delete().lt("created_at", new Date(Date.now() - 15 * 60_000).toISOString());
      await sb.from("spotify_pending").insert({ nonce, user_id: uid, verifier });
      const url = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
        client_id: cid, response_type: "code", redirect_uri: APP_URL, code_challenge_method: "S256", code_challenge: challenge, state: nonce, scope: SCOPES,
      });
      return json({ url });
    }
    if (action === "refresh") return json({ ok: true, result: await pollAll(true) });
    if (action === "disconnect") {
      await sb.from("spotify_tokens").delete().eq("user_id", uid);
      await sb.from("spotify_status").upsert({ user_id: uid, connected: false, is_playing: false, updated_at: new Date().toISOString() });
      return json({ ok: true });
    }
    return json({ error: "acción desconocida" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
