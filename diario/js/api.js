// Pétalo · datos. Usa la misma cuenta y el mismo servidor que Dúo. Con ?demo guarda todo en este navegador.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../js/config.js';

export const TABLES = ['members', 'moods', 'journal_settings', 'journal_entries', 'habits', 'habit_checks', 'journal_photos', 'journal_custom', 'journal_admins', 'journal_folders', 'journal_saves'];
export const keyOf = (t, r) => t === 'journal_entries' ? `${r.user_id}|${r.day}|${r.kind}` : t === 'habit_checks' ? `${r.habit_id}|${r.day}` : t === 'journal_settings' ? r.user_id : r.id;

export async function createApi() {
  return new URLSearchParams(location.search).has('demo') ? demoApi() : supabaseApi();
}

async function supabaseApi() {
  const { createClient } = await import('../../js/vendor/supabase.js');
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true} });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const cache = new Map();
  return {
    mode: 'supabase',
    async session() { const { data } = await sb.auth.getSession(); return data.session ? data.session.user : null; },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); },
    async loadTable(t) {
      let q = sb.from(t).select('*');
      if (t === 'moods') q = q.order('at', { ascending: false }).limit(5000);
      if (t === 'journal_entries') q = q.order('day', { ascending: false }).limit(10000);
      if (t === 'habit_checks') q = q.order('day', { ascending: false }).limit(20000);
      return ok(await q) || [];
    },
    async insert(t, row) { return ok(await sb.from(t).insert(row).select().single()); },
    async upsert(t, row) { return ok(await sb.from(t).upsert(row).select().single()); },
    async update(t, match, patch) { let q = sb.from(t).update(patch); for (const [k, v] of Object.entries(match)) q = q.eq(k, v); return ok(await q); },
    async remove(t, match) { let q = sb.from(t).delete(); for (const [k, v] of Object.entries(match)) q = q.eq(k, v); return ok(await q); },
    async rpc(name, args) { return ok(await sb.rpc(name, args)); },
    async upload(path, blob) { ok(await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false })); return path; },
    async removeFile(path) { await sb.storage.from('photos').remove([path]); },
    async urls(paths) {
      const now = Date.now(), out = {}, need = [];
      for (const p of paths) { const c = cache.get(p); if (c && c.exp > now) out[p] = c.url; else need.push(p); }
      for (let i = 0; i < need.length; i += 100) {
        const { data } = await sb.storage.from('photos').createSignedUrls(need.slice(i, i + 100), 3600);
        for (const d of data || []) if (d.signedUrl) { out[d.path] = d.signedUrl; cache.set(d.path, { url: d.signedUrl, exp: now + 3300e3 }); }
      }
      return out;
    },
    async savePush(sub) { const j = sub.toJSON(); ok(await sb.from('journal_push').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200), updated_at: new Date().toISOString() })); },
    async removePush(endpoint) { await sb.from('journal_push').delete().eq('endpoint', endpoint); },
    async myToken() { return ok(await sb.from('journal_tokens').select('token,last_used').maybeSingle()); },
    async saveLink(url, folder_id) { const { data, error } = await sb.functions.invoke('petalo-save', { body: { url, folder_id } }); if (error) throw new Error(error.message); if (data && data.error) throw new Error(data.error); return data.row; },
    onChange(cb) {
      const ch = sb.channel('petalo');
      for (const t of TABLES) ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => cb(t));
      ch.subscribe();
    },
  };
}

/* ---------- modo de prueba ---------- */
function demoApi() {
  const KEY = 'petalo.demo.v5';
  const me = () => { try { return JSON.parse(localStorage.getItem('petalo.demo.me')) || 'g'; } catch { return 'g'; } };
  const D = 864e5, now = Date.now();
  const dayOf = (ms) => { const d = new Date(ms - 4 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const iso = (ms) => new Date(ms).toISOString();
  const uid = () => Math.random().toString(36).slice(2, 10);
  const seed = () => {
    const db = { members: [{ id: 'g', name: 'Guille', color: '#2c4a7a' }, { id: 'e', name: 'Eвa', color: '#c2185b' }], moods: [], journal_settings: [], journal_entries: [], habits: [], habit_checks: [], journal_photos: [], journal_custom: [], journal_admins: [{ user_id: 'g' }], journal_folders: [{ id: 'f1', user_id: 'e', name: 'Pelo', emoji: '💇‍♀️', color: '#f9c8d6', sort: 0, shared: false }, { id: 'f2', user_id: 'e', name: 'Skincare', emoji: '🧴', color: '#d4f0dc', sort: 1, shared: true }, { id: 'f3', user_id: 'e', name: 'Tejer', emoji: '🧶', color: '#e3d7fb', sort: 2, shared: false }, { id: 'f4', user_id: 'e', name: null, emoji: '🏋️‍♀️', color: '#cfe6fb', sort: 3, shared: false }], journal_saves: [{ id: 's1', user_id: 'e', folder_id: 'f2', url: 'https://www.tiktok.com/@demo/video/7300000000000000000', provider: 'tiktok', video_id: '7300000000000000000', title: 'Rutina de noche', created_at: iso(now) }], blobs: {} };
    const MO = ['genial', 'bien', 'normal', 'cansado', 'regular', 'mal'], W = ['sol', 'nubes', 'nublado', 'lluvia', 'sol', 'sol', 'niebla'];
    db.habits.push({ id: 'h1', user_id: 'e', name: 'Beber agua', emoji: '💧', color: '#9cc8f2', days: [1, 2, 3, 4, 5, 6, 7], sort: 0, archived: false, shared: true },
      { id: 'h2', user_id: 'e', name: 'Leer 10 páginas', emoji: '📖', color: '#c3a9ec', days: [1, 2, 3, 4, 5, 6, 7], sort: 1, archived: false, shared: true },
      { id: 'h3', user_id: 'e', name: 'Skincare', emoji: '🧴', color: '#f7a8c0', days: [1, 2, 3, 4, 5, 6, 7], sort: 2, archived: false, shared: true },
      { id: 'h4', user_id: 'g', name: 'Gimnasio', emoji: '🏋️', color: '#8fd3b6', days: [1, 3, 5], sort: 0, archived: false, shared: false });
    db.journal_settings.push({ user_id: 'e', share: { weather: true, sleep: true, water: true, body: true, habits: true, goals: false, gratitude: true, best: true, text: false, photos: true, move: true, outdoor: true, emotions: true, social: true }, reminder_hour: 22 },
      { user_id: 'g', hidden: ['cycle'], enabled: ['emotions', 'sleep', 'body', 'move', 'gym', 'bike', 'outdoor', 'social', 'mind', 'screen', 'water', 'habits', 'goals', 'gratitude', 'best', 'weather', 'text', 'photos'], share: { weather: true, sleep: false, water: false, body: false, habits: false, goals: false, gratitude: false, best: true, text: false, photos: false }, reminder_hour: 22 });
    for (let k = 1; k < 40; k++) {
      const t = now - k * D, d = dayOf(t);
      for (const u of ['g', 'e']) {
        if ((k + (u === 'g' ? 1 : 0)) % 4 === 0) continue;
        const sh = db.journal_settings.find((x) => x.user_id === u).share;
        db.moods.push({ id: uid(), user_id: u, day: d, mood: MO[(k * (u === 'g' ? 3 : 5)) % 6], at: iso(t - 6 * 36e5) });
        db.journal_entries.push({ user_id: u, day: d, kind: 'weather', data: { w: W[k % 7], temp: 6 + (k % 9) }, shared: sh.weather });
        db.journal_entries.push({ user_id: u, day: d, kind: 'sleep', data: { from: '00:' + String(10 + k % 40).padStart(2, '0'), to: '0' + (7 + k % 2) + ':30', q: 2 + k % 4 }, shared: sh.sleep });
        db.journal_entries.push({ user_id: u, day: d, kind: 'water', data: { n: 3 + k % 6 }, shared: sh.water });
        db.journal_entries.push({ user_id: u, day: d, kind: 'body', data: { energy: 1 + k % 5, stress: 1 + (k * 2) % 5 }, shared: sh.body });
        db.journal_entries.push({ user_id: u, day: d, kind: 'move', data: { steps: 3000 + (k * 1370) % 9000 }, shared: !!sh.move }, { user_id: u, day: d, kind: 'outdoor', data: { min: (k * 11) % 45 }, shared: !!sh.outdoor }, { user_id: u, day: d, kind: 'mind', data: { min: k % 3 ? 5 + k % 8 : 0 }, shared: !!sh.mind },
          { user_id: u, day: d, kind: 'screen', data: { h: (k % 6) / 2 + 0.5 }, shared: !!sh.screen }, { user_id: u, day: d, kind: 'social', data: { lvl: k % 4 }, shared: !!sh.social },
          { user_id: u, day: d, kind: 'emotions', data: { list: [['Calma', 'Gratitud'], ['Cansancio'], ['Ilusión', 'Nervios'], ['Alegría'], ['Estrés', 'Cansancio'], ['Amor', 'Calma']][k % 6] }, shared: !!sh.emotions },
          { user_id: u, day: d, kind: 'gratitude', data: { items: ['Un café calentito', k % 2 ? 'Hablar con mamá' : ''] }, shared: !!sh.gratitude });
        if (u === 'g') db.journal_entries.push({ user_id: u, day: d, kind: 'gym', data: { done: k % 7 < 3, type: ['Fuerza'], min: 60 }, shared: true }, { user_id: u, day: d, kind: 'bike', data: { km: k % 3 ? 0 : 8 + k % 15 }, shared: true });
        if (k % 2) db.journal_entries.push({ user_id: u, day: d, kind: 'best', data: { t: ['Cena con mi amor', 'Paseo por el Espolón', 'Peli y manta', 'Me salió bien el examen', 'Café con mi hermana'][k % 5] }, shared: sh.best });
        if (k % 3 === 0) db.journal_entries.push({ user_id: u, day: d, kind: 'text', data: { t: 'Hoy ha sido un día tranquilo. He estado pensando en lo bonito que fue el fin de semana.' }, shared: u === 'e' && k % 6 === 0 });
        for (const h of db.habits.filter((x) => x.user_id === u)) if ((k + h.sort) % 3) db.habit_checks.push({ habit_id: h.id, user_id: u, day: d, at: iso(t) });
      }
    }
    return db;
  };
  let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!db) { db = seed(); localStorage.setItem(KEY, JSON.stringify(db)); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  const visible = (t, r) => {
    const m = me();
    if (t === 'journal_entries' || t === 'journal_photos') return r.user_id === m || r.shared;
    if (t === 'habits') return r.user_id === m || r.shared;
    if (t === 'journal_folders') return r.user_id === m || r.shared || m === 'g';
    if (t === 'journal_saves') return r.user_id === m || (db.journal_folders.find((f) => f.id === r.folder_id) || {}).shared;
    if (t === 'habit_checks') return r.user_id === m || (db.habits.find((h) => h.id === r.habit_id) || {}).shared;
    return true;
  };
  const matches = (r, match) => Object.entries(match).every(([k, v]) => r[k] === v);
  const listeners = [];
  const fire = (t) => listeners.forEach((cb) => cb(t));
  return {
    mode: 'demo',
    async session() { return { id: me(), email: me() + '@demo' }; },
    async signIn() {}, async signOut() {},
    async loadTable(t) { return (db[t] || []).filter((r) => visible(t, r)).map((r) => ({ ...r })); },
    async insert(t, row) { const r = { id: uid(), user_id: me(), created_at: iso(Date.now()), ...(t === 'moods' ? { at: iso(Date.now()) } : {}), ...(t === 'habit_checks' ? { at: iso(Date.now()) } : {}), ...row }; (db[t] = db[t] || []).push(r); save(); return { ...r }; },
    async upsert(t, row) {
      const r = { user_id: me(), ...row }, k = keyOf(t, r), list = db[t] = db[t] || [], i = list.findIndex((x) => keyOf(t, x) === k);
      if (i >= 0) list[i] = { ...list[i], ...r }; else list.push(r); save(); return { ...r };
    },
    async update(t, match, patch) { for (const r of db[t] || []) if (matches(r, match)) Object.assign(r, patch); save(); },
    async remove(t, match) { db[t] = (db[t] || []).filter((r) => !matches(r, match)); save(); },
    async rpc(name, a) {
      if (name === 'journal_set_share') {
        const m = me(); let s = db.journal_settings.find((x) => x.user_id === m); if (!s) db.journal_settings.push(s = { user_id: m, share: {}, reminder_hour: 22 });
        s.share = { ...s.share, [a.p_kind]: a.p_on };
        if (a.p_kind === 'habits') db.habits.filter((h) => h.user_id === m).forEach((h) => { h.shared = a.p_on; });
        else if (!['text', 'photos'].includes(a.p_kind)) db.journal_entries.filter((e) => e.user_id === m && e.kind === a.p_kind).forEach((e) => { e.shared = a.p_on; });
        save(); return null;
      }
      if (name === 'journal_admin_settings') { let s = db.journal_settings.find((x) => x.user_id === a.p_user); if (!s) db.journal_settings.push(s = { user_id: a.p_user, share: {} }); if (a.p_enabled) s.enabled = a.p_enabled; if (a.p_hidden) s.hidden = a.p_hidden; save(); return null; }
      if (name === 'journal_new_token') { db.token = { token: uid() + uid() + uid() + uid() + 'abcd', last_used: null }; save(); return db.token.token; }
      return null;
    },
    async upload(path, blob) { const r = new FileReader(); const url = await new Promise((res) => { r.onload = () => res(r.result); r.readAsDataURL(blob); }); db.blobs[path] = url; save(); return path; },
    async removeFile(path) { delete db.blobs[path]; save(); },
    async urls(paths) { const o = {}; for (const p of paths) if (db.blobs[p]) o[p] = db.blobs[p]; return o; },
    async savePush() {}, async removePush() {},
    async myToken() { return db.token || null; },
    async saveLink(url, folder_id) { const m = url.match(/https?:\/\/\S+/); if (!m) throw new Error('No veo ningún enlace'); const r = { id: uid() + uid(), user_id: me(), folder_id: folder_id || null, url: m[0], provider: /tiktok/.test(m[0]) ? 'tiktok' : /youtu/.test(m[0]) ? 'youtube' : 'web', video_id: (m[0].match(/video\/(\d+)/) || [])[1] || null, title: 'Vídeo guardado', author: null, thumb_path: null, created_at: iso(Date.now()) }; (db.journal_saves = db.journal_saves || []).push(r); save(); return { ...r }; },
    onChange(cb) { listeners.push(cb); window.addEventListener('storage', (e) => { if (e.key === KEY) { try { db = JSON.parse(e.newValue); } catch {} fire('journal_entries'); } }); },
  };
}
