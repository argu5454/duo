// Dúo · función "notify": envía las notificaciones push.
// La llaman la base de datos (toques, fotos, deseos) y un reloj cada hora (recordatorios).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const APP_URL = "https://argu5454.github.io/duo/";
const TZ = "Europe/Madrid";
const DAY = 864e5;

type Cfg = { vapid_public: string; vapid_private: string; hook_secret: string };
let cfg: Cfg | null = null;
async function config(): Promise<Cfg> {
  if (cfg) return cfg;
  const { data, error } = await sb.rpc("push_config");
  if (error) throw error;
  cfg = data as Cfg;
  webpush.setVapidDetails(APP_URL, cfg.vapid_public, cfg.vapid_private);
  return cfg;
}

/* ---------- fechas en hora de España ---------- */
const madridDate = (t: number | string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const madridHour = () => Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(new Date()));
const strDn = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const dn = (t: number | string) => strDn(madridDate(t));
const dDate = (n: number) => new Date(n * DAY);
const dayStr = (n: number) => dDate(n).toISOString().slice(0, 10);
const mi = (n: number) => { const d = dDate(n); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const miStart = (m: number) => Math.round(Date.UTC(Math.floor(m / 12), m % 12, 1) / DAY);
const monday = (n: number) => n - (dDate(n).getUTCDay() + 6) % 7;

type Routine = { id: string; title: string; who: string | null; target: number; n: number; unit: string; start_at: string; created_at: string };
function win(r: Routine, d: number, o = 0) {
  const n = Math.max(1, r.n || 1), u = r.unit || "m", a = dn(r.start_at || r.created_at);
  if (u === "m") { const A = mi(a), k = Math.floor((mi(d) - A) / n) + o, s = A + k * n; return { s: miStart(s), e: miStart(s + n) }; }
  if (u === "w") { const A = monday(a), L = 7 * n, k = Math.floor((d - A) / L) + o; return { s: A + k * L, e: A + (k + 1) * L }; }
  const k = Math.floor((d - a) / n) + o; return { s: a + k * n, e: a + (k + 1) * n };
}

/* ---------- envío ---------- */
type Msg = { to: string[]; title: string; body: string; tag: string; url?: string };
async function send(msgs: Msg[]) {
  if (!msgs.length) return { sent: 0 };
  const users = [...new Set(msgs.flatMap((m) => m.to))];
  const { data: subs } = await sb.from("push_subscriptions").select("*").in("user_id", users);
  let sent = 0;
  for (const m of msgs) {
    for (const s of (subs || []).filter((x) => m.to.includes(x.user_id))) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: m.title, body: m.body, tag: m.tag, url: m.url || APP_URL }),
          { TTL: 60 * 60 * 6, urgency: "high" },
        );
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        else console.error("push error", code, String(e));
      }
    }
  }
  return { sent };
}

function streakFor(photos: { user_id: string; day: string }[], ids: string[], today: number) {
  const byDay = new Map<string, Set<string>>();
  for (const p of photos) { if (!byDay.has(p.day)) byDay.set(p.day, new Set()); byDay.get(p.day)!.add(p.user_id); }
  const both = (n: number) => { const s = byDay.get(dayStr(n)); return !!s && ids.length === 2 && ids.every((i) => s.has(i)); };
  if (!byDay.size) return 0;
  const first = Math.min(...[...byDay.keys()].map(strDn));
  let d = today, c = 0; const used = new Set<number>();
  if (both(d)) c++;
  d--;
  while (d >= first) { if (both(d)) c++; else { const w = monday(d); if (used.has(w)) break; used.add(w); } d--; }
  return c;
}

Deno.serve(async (req) => {
  try {
    const c = await config();
    if (req.headers.get("x-duo-secret") !== c.hook_secret) return new Response("forbidden", { status: 403 });
    const body = await req.json();
    const { data: members } = await sb.from("members").select("id,name");
    const ms = members || [];
    const name = (id: string) => ms.find((m) => m.id === id)?.name || "Tu pareja";
    const others = (id: string) => ms.filter((m) => m.id !== id).map((m) => m.id);
    const msgs: Msg[] = [];
    const rec = body.record || {};

    if (body.type === "test") {
      msgs.push({ to: [body.user], title: "Dúo", body: "¡Los avisos funcionan en este dispositivo!", tag: "test" });
    } else if (body.type === "poke") {
      msgs.push({ to: others(rec.from_id), title: "Un toque", body: `${name(rec.from_id)} está pensando en ti`, tag: "poke" });
    } else if (body.type === "photo") {
      const to = others(rec.user_id);
      const { data: theirs } = await sb.from("daily_photos").select("user_id").eq("day", rec.day).in("user_id", to);
      const done = (theirs || []).length > 0;
      msgs.push({ to, title: "Foto del día", tag: "photo-" + rec.day,
        body: Number(rec.attempt) === 2 ? `${name(rec.user_id)} ha cambiado su foto del día`
          : done ? `${name(rec.user_id)} ha subido su foto. Ya podéis ver las dos` : `${name(rec.user_id)} ha subido su foto. Sube la tuya para verla` });
    } else if (body.type === "message") {
      const txt = String(rec.body || "");
      msgs.push({ to: others(rec.from_id), title: name(rec.from_id), tag: "chat", url: APP_URL + "#recuerdos",
        body: txt.length > 140 ? txt.slice(0, 139) + "…" : txt });
    } else if (body.type === "wish") {
      msgs.push({ to: others(rec.owner), title: "Lo que quiero", tag: "wish", url: APP_URL + "#quiero",
        body: `${name(rec.owner)} ha añadido algo a su lista: ${String(rec.title || "").slice(0, 60)}` });
    } else if (body.type === "tick") {
      const h = madridHour(), today = strDn(madridDate(Date.now())), ts = dayStr(today);
      if (h === 21 || h === 23) {
        const since = dayStr(today - 120);
        const { data: photos } = await sb.from("daily_photos").select("user_id,day").gte("day", since);
        const ids = ms.map((m) => m.id);
        const st = streakFor(photos || [], ids, today - 1);
        for (const m of ms) {
          const mine = (photos || []).some((p) => p.user_id === m.id && p.day === ts);
          if (mine) continue;
          if (h === 23 && st < 2) continue;
          msgs.push({ to: [m.id], title: "Foto del día", tag: "photo-" + ts,
            body: h === 21 ? (st ? `Te falta la foto de hoy. Lleváis ${st} días de racha` : "Te falta la foto de hoy")
                           : `Última hora: sube la foto para no perder la racha de ${st} días` });
        }
      }
      if (h === 10) {
        const { data: routines } = await sb.from("routines").select("*");
        const { data: marks } = await sb.from("routine_marks").select("routine_id,at");
        for (const r of (routines || []) as Routine[]) {
          const goal = r.target || 1, rm = (marks || []).filter((m) => m.routine_id === r.id);
          const count = (w: { s: number; e: number }) => rm.filter((m) => { const x = dn(m.at); return x >= w.s && x < w.e; }).length;
          const w = win(r, today), to = r.who ? [r.who] : ms.map((m) => m.id);
          const c = count(w);
          if (w.e - today === 1 && c < goal && w.e - w.s > 1)
            msgs.push({ to, title: "Último día", tag: "rut-" + r.id, url: APP_URL + "#planes", body: `Hoy es el último día para: ${r.title} (${c}/${goal})` });
          if (today === w.s) {
            const p = win(r, today, -1), cre = dn(r.created_at || r.start_at);
            if (cre <= p.s + Math.floor((p.e - p.s) / 2) && count(p) < goal)
              msgs.push({ to, title: "No lo cumplisteis", tag: "late-" + r.id, url: APP_URL + "#planes", body: `${r.title}: ${count(p)}/${goal} en el periodo pasado` });
          }
        }
      }
    }
    const res = await send(msgs);
    return new Response(JSON.stringify({ ok: true, type: body.type, messages: msgs.length, ...res }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ ok: false, error: String(e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
