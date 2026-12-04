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

const MOODS: Record<string, string> = { genial: "😄 genial", bien: "🙂 bien", normal: "😐 normal", cansado: "😴 cansad@", regular: "😕 regular", mal: "😢 mal" };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fmtDate = (s: string) => { const [, m, d] = s.slice(0, 10).split("-").map(Number); return `${d} de ${MESES[m - 1]}`; };

/* ---------- envío ---------- */
type Msg = { to: string[]; title: string; body: string; tag: string; url?: string };
async function send(msgs: Msg[], table = "push_subscriptions") {
  if (!msgs.length) return { sent: 0 };
  const users = [...new Set(msgs.flatMap((m) => m.to))];
  const { data: subs } = await sb.from(table).select("*").in("user_id", users);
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
        if (code === 404 || code === 410) await sb.from(table).delete().eq("endpoint", s.endpoint);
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
    const msgs: Msg[] = [], jmsgs: Msg[] = [];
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
        body: Number(rec.attempt) >= 2 ? `${name(rec.user_id)} ha subido otra foto del día`
          : done ? `${name(rec.user_id)} ha subido su foto. Ya podéis ver las dos` : `${name(rec.user_id)} ha subido su foto. Sube la tuya para verla` });
    } else if (body.type === "message" && rec.kind === "reaction") {
      const txt = String(rec.body || "");
      msgs.push({ to: others(rec.from_id), title: "❤️ " + name(rec.from_id), tag: "react-" + rec.photo_id, url: APP_URL + "#recuerdos",
        body: txt && txt !== "❤️" ? `Ha reaccionado a tu foto: «${txt.slice(0, 120)}»` : "Ha reaccionado a tu foto con un ❤️" });
    } else if (body.type === "rec") {
      msgs.push({ to: [rec.to_id], title: "Una recomendación para ti", tag: "rec-" + rec.id, url: APP_URL + "#recos",
        body: `${name(rec.from_id)} te recomienda «${String(rec.title).slice(0, 80)}»${rec.note ? " · 📌 " + String(rec.note).slice(0, 70) : ""}` });
    } else if (body.type === "rec_done") {
      msgs.push({ to: [rec.from_id], title: "Recomendación terminada", tag: "recd-" + rec.id, url: APP_URL + "#recos",
        body: `${name(rec.to_id)} ha terminado «${String(rec.title).slice(0, 80)}»${rec.rating ? " · " + "★".repeat(rec.rating) : ""}` });
    } else if (body.type === "rec_reply") {
      msgs.push({ to: [rec.from_id], title: `${name(rec.to_id)} sobre «${String(rec.title).slice(0, 40)}»`, tag: "recr-" + rec.id, url: APP_URL + "#recos",
        body: String(rec.reply || "").slice(0, 140) });
    } else if (body.type === "message") {
      const txt = String(rec.body || "");
      msgs.push({ to: others(rec.from_id), title: name(rec.from_id), tag: "chat", url: APP_URL + "#recuerdos",
        body: txt.length > 140 ? txt.slice(0, 139) + "…" : txt });
    } else if (body.type === "wish") {
      msgs.push({ to: others(rec.owner), title: "Lo que quiero", tag: "wish", url: APP_URL + "#quiero",
        body: `${name(rec.owner)} ha añadido algo a su lista: ${String(rec.title || "").slice(0, 60)}` });
    } else if (body.type === "mood") {
      const m = MOODS[rec.mood] || rec.mood;
      // Si cambia varias veces seguidas, solo se avisa una vez cada 15 minutos
      const { data: prevM } = await sb.from("moods").select("at").eq("user_id", rec.user_id).lt("at", rec.at).order("at", { ascending: false }).limit(1);
      if (!(prevM && prevM[0] && Date.parse(rec.at) - Date.parse(prevM[0].at) < 15 * 60_000)) msgs.push({ to: others(rec.user_id), title: "Cómo está hoy", tag: "mood-" + rec.user_id, url: APP_URL + "#hoy",
        body: `${name(rec.user_id)} está ${m.replace("@", /[aа]$/i.test(name(rec.user_id)) ? "a" : "o")} hoy${rec.note ? ": " + String(rec.note).slice(0, 80) : ""}` });
    } else if (body.type === "letter") {
      msgs.push({ to: [rec.to_id], title: "Una carta con candado", tag: "letter-" + rec.id, url: APP_URL + "#hoy",
        body: `${name(rec.from_id)} te ha escrito «${rec.title}». Se abre ${rec.unlock_kind === "date" ? "el " + fmtDate(madridDate(rec.unlock_at)) : String(rec.moment || "").toLowerCase()}` });
    } else if (body.type === "letter_opened") {
      msgs.push({ to: [rec.from_id], title: "Carta abierta", tag: "letter-open-" + rec.id, url: APP_URL + "#hoy",
        body: `${name(rec.to_id)} acaba de abrir tu carta «${rec.title}»` });
    } else if (body.type === "game" || body.type === "game_move") {
      const G: Record<string, string> = { ttt: "tres en raya", c4: "4 en raya", dots: "puntos y cajas" };
      const g = G[rec.kind] || "un juego";
      if (body.type === "game") {
        const to = [rec.p1, rec.p2].filter((x: string) => x !== rec.created_by);
        msgs.push({ to, title: "🎮 Partida nueva", tag: "game-" + rec.id, url: APP_URL + "#juegos", body: `${name(rec.created_by)} te reta a ${g}${rec.turn === to[0] ? ". Empiezas tú" : ""}` });
      } else if (rec.status === "done") {
        const to = [rec.p1, rec.p2].filter((x: string) => x !== rec.last_by);
        msgs.push({ to, title: "🎮 Fin de la partida", tag: "game-" + rec.id, url: APP_URL + "#juegos",
          body: rec.winner ? (rec.winner === rec.last_by ? `${name(rec.last_by)} te ha ganado a ${g}. ¿Revancha?` : `¡Has ganado a ${g}!`) : `Empate a ${g}` });
      } else if (rec.turn && rec.turn !== rec.last_by) {
        msgs.push({ to: [rec.turn], title: "🎮 Te toca", tag: "game-" + rec.id, url: APP_URL + "#juegos", body: `${name(rec.last_by)} ha movido en ${g}. Te toca` });
      }
    } else if (body.type === "note") {
      msgs.push({ to: [rec.to_id], title: "Una nota para ti", tag: "note", url: APP_URL + "#hoy", body: `${name(rec.from_id)} te ha dejado una nota. Ábrela 💌` });
    } else if (body.type === "tick") {
      const h = madridHour(), today = strDn(madridDate(Date.now() - 4 * 36e5)), ts = dayStr(today); // el día cambia a las 4:00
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
                           : `Tienes hasta las 4:00 para subir la foto y no perder la racha de ${st} días` });
        }
      }
      // Pétalo: recordatorio para escribir el diario, solo si ese día aún no se ha escrito nada
      const { data: jset } = await sb.from("journal_settings").select("user_id").eq("reminder_hour", h);
      for (const j of jset || []) {
        const { count } = await sb.from("journal_entries").select("kind", { count: "exact", head: true }).eq("user_id", j.user_id).eq("day", ts);
        if (!count) jmsgs.push({ to: [j.user_id], title: "Pétalo", body: "🌸 ¿Qué tal ha ido el día? Escribe un poquito en tu diario", tag: "petalo-rem", url: "https://argu5454.github.io/duo/diario/" });
      }
      // Cartas que ya se pueden abrir
      const { data: ready } = await sb.from("letters").select("*").eq("unlock_kind", "date").eq("ready_notified", false).is("opened_at", null).lte("unlock_at", new Date().toISOString());
      for (const l of ready || []) {
        msgs.push({ to: [l.to_id], title: "Ya puedes abrir tu carta", tag: "letter-" + l.id, url: APP_URL + "#hoy", body: `La carta de ${name(l.from_id)} «${l.title}» ya se puede abrir 🔓` });
        await sb.from("letters").update({ ready_notified: true }).eq("id", l.id);
      }
      if (h === 9) {
        // Notas escondidas del día: primero las programadas para hoy; si no, una al azar del bote.
        // Si el bote se ha acabado, vuelve a salir una ya leída (que no haya salido en los últimos 45 días).
        const { data: all } = await sb.from("notes").select("id,from_id,to_id,body,show_on,shown_on");
        const notes = all || [];
        const pairs = new Map<string, { from: string; to: string }>();
        for (const n of notes) pairs.set(n.from_id + ">" + n.to_id, { from: n.from_id, to: n.to_id });
        for (const { from, to } of pairs.values()) {
          const pair = notes.filter((n) => n.from_id === from && n.to_id === to);
          if (pair.some((n) => n.shown_on === ts)) continue;
          const mine = pair.filter((n) => !n.shown_on);
          let pick = mine.filter((n) => n.show_on && n.show_on <= ts).map((n) => n.id);
          if (!pick.length) { const pool = mine.filter((n) => !n.show_on); if (pool.length) pick = [pool[Math.floor(Math.random() * pool.length)].id]; }
          if (pick.length) {
            await sb.from("notes").update({ shown_on: ts }).in("id", pick);
            msgs.push({ to: [to], title: "Una nota para ti", tag: "note", url: APP_URL + "#hoy", body: `${name(from)} te ha dejado una nota. Ábrela 💌` });
            continue;
          }
          const used = pair.filter((n) => !n.show_on && n.shown_on);
          if (!used.length) continue;
          const recent = new Set(used.filter((n) => strDn(n.shown_on) > today - 45).map((n) => n.body));
          const cand = used.filter((n) => !recent.has(n.body)), src = (cand.length ? cand : used)[Math.floor(Math.random() * (cand.length || used.length))];
          await sb.from("notes").insert({ from_id: from, to_id: to, body: src.body, shown_on: ts }); // el aviso lo manda el disparador
        }
        // Fechas redondas desde que estáis juntos
        const { data: st } = await sb.from("settings").select("together_since").eq("id", 1).single();
        if (st?.together_since) {
          const s0 = strDn(st.together_since), days = today - s0, a = dDate(s0), t0 = dDate(today);
          const months = (t0.getUTCFullYear() - a.getUTCFullYear()) * 12 + t0.getUTCMonth() - a.getUTCMonth();
          let txt = "";
          if (days > 0 && t0.getUTCDate() === a.getUTCDate() && months > 0) txt = months % 12 === 0 ? `Hoy hacéis ${months / 12} ${months === 12 ? "año" : "años"} juntos 💞` : `Hoy hacéis ${months} ${months === 1 ? "mes" : "meses"} juntos`;
          else if (days > 0 && days % 100 === 0) txt = `Hoy hacéis ${days} días juntos`;
          if (t0.getUTCDate() === 1) { const pm = MESES[(t0.getUTCMonth() + 11) % 12]; txt = txt ? `${txt}. Ya tenéis el resumen de ${pm} 📄` : `Ya tenéis el resumen de ${pm} en Dúo 📄`; }
          if (txt) msgs.push({ to: ms.map((m) => m.id), title: "Juntos", body: txt, tag: "together", url: APP_URL + "#hoy" });
        }
      }
      if (h === 9 || h === 21) {
        // Cuentas atrás: hoy (9:00) y mañana (21:00)
        const target = h === 9 ? today : today + 1, md = dayStr(target).slice(5);
        const { data: cds } = await sb.from("countdowns").select("*");
        const { data: set } = await sb.from("settings").select("together_since").eq("id", 1).single();
        for (const c of cds || []) {
          const hit = c.monthly ? String(c.date).slice(8, 10) === dayStr(target).slice(8, 10) && strDn(c.date) < target
            : c.yearly ? String(c.date).slice(5) === md && strDn(c.date) <= target : c.date === dayStr(target);
          if (!hit) continue;
          // El mismo día del mesversario ya llega «Hoy hacéis X meses juntos»
          if (c.monthly && h === 9 && set?.together_since && String(set.together_since).slice(8, 10) === String(c.date).slice(8, 10)) continue;
          msgs.push({ to: ms.map((m) => m.id), title: h === 9 ? "Hoy es el día" : "Mañana", tag: "cd-" + c.id, url: APP_URL + "#hoy",
            body: `${c.icon ? c.icon + " " : ""}${h === 9 ? "Hoy" : "Mañana"}: ${c.title}` });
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
    if (jmsgs.length) await send(jmsgs, "journal_push");
    return new Response(JSON.stringify({ ok: true, type: body.type, messages: msgs.length, ...res }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ ok: false, error: String(e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
