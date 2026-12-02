// Capa de datos: Supabase de verdad, o un modo de prueba que guarda todo en este navegador.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const TABLES = ['members', 'settings', 'routines', 'routine_marks', 'todos', 'todo_marks', 'wishes',
  'wish_reservations', 'movies', 'movie_ratings', 'daily_photos', 'pokes', 'counters', 'counter_events', 'messages', 'spotify_status', 'spotify_history'];

const keyOf = (t, row) => t === 'wish_reservations' ? `${row.wish_id}|${row.by}`
  : t === 'movie_ratings' ? `${row.movie_id}|${row.user_id}` : row.id;

export async function createApi() {
  const demo = new URLSearchParams(location.search).has('demo');
  if (!demo && SUPABASE_URL && SUPABASE_ANON_KEY) return supabaseApi();
  return demoApi();
}

/* ---------------- Supabase ---------------- */
async function supabaseApi() {
  const { createClient } = await import('./vendor/supabase.js');
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  const urlCache = new Map();
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const applyMatch = (q, match) => { for (const [k, v] of Object.entries(match)) q = q.eq(k, v); return q; };
  return {
    mode: 'supabase',
    async session() { const { data } = await sb.auth.getSession(); return data.session ? data.session.user : null; },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async signUp(email, password) {
      const d = ok(await sb.auth.signUp({ email, password }));
      if (!d.session) return 'confirm';
      return 'ok';
    },
    async signOut() { await sb.auth.signOut(); },
    async join(code, name, color) { ok(await sb.rpc('join_couple', { code, display_name: name, pick_color: color })); },
    async whoPosted(day) { return (ok(await sb.rpc('who_posted', { d: day })) || []).map((x) => (typeof x === 'string' ? x : x.who_posted)); },
    async photoStatus(day) { const r = ok(await sb.rpc('photo_status', { d: day })); return (r && r[0]) || { state: 'cerrada' }; },
    async savePush(sub) { const j = sub.toJSON(); ok(await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200), updated_at: new Date().toISOString() })); },
    async removePush(endpoint) { await sb.from('push_subscriptions').delete().eq('endpoint', endpoint); },
    async testPush() { ok(await sb.rpc('push_test')); },
    async spotify(action, extra = {}) {
      const { data, error } = await sb.functions.invoke('spotify', { body: { action, ...extra } });
      if (error) { let msg = error.message; try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch {} throw new Error(msg); }
      if (data && data.error) throw new Error(data.error);
      return data;
    },
    async loadTable(t) {
      let q = sb.from(t).select('*');
      if (t === 'pokes') q = q.order('at', { ascending: false }).limit(30);
      if (t === 'daily_photos') q = q.order('day', { ascending: false }).limit(800);
      if (t === 'messages') q = q.order('created_at', { ascending: false }).limit(3000);
      if (t === 'counter_events') q = q.order('at', { ascending: false }).limit(10000);
      if (t === 'spotify_history') q = q.order('played_at', { ascending: false }).limit(3000);
      return ok(await q) || [];
    },
    async insert(t, row) { return ok(await sb.from(t).insert(row).select().single()); },
    async upsert(t, row) { return ok(await sb.from(t).upsert(row).select().single()); },
    async update(t, match, patch) { return ok(await applyMatch(sb.from(t).update(patch), match)); },
    async remove(t, match) { return ok(await applyMatch(sb.from(t).delete(), match)); },
    async upload(path, blob) {
      ok(await sb.storage.from('photos').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false }));
      return path;
    },
    async removeFile(path) { await sb.storage.from('photos').remove([path]); },
    async urls(paths) {
      const now = Date.now(), out = {}, need = [];
      for (const p of paths) { const c = urlCache.get(p); if (c && c.exp > now) out[p] = c.url; else need.push(p); }
      for (let i = 0; i < need.length; i += 100) {
        const { data } = await sb.storage.from('photos').createSignedUrls(need.slice(i, i + 100), 3600);
        for (const d of data || []) if (d.signedUrl) { out[d.path] = d.signedUrl; urlCache.set(d.path, { url: d.signedUrl, exp: now + 3300e3 }); }
      }
      return out;
    },
    onChange(cb) {
      const ch = sb.channel('todo');
      ch.on('postgres_changes', { event: '*', schema: 'public' }, (p) => cb(p.table, p)).subscribe();
      sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') cb('__auth'); });
    }
  };
}

/* ---------------- Modo de prueba ---------------- */
function demoApi() {
  const KEY = 'duo.demo.v1', ME = 'duo.demo.me';
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
  let db = ls.get(KEY, null);
  if (!db) { db = seed(); ls.set(KEY, db); }
  const listeners = [];
  const save = (t) => { if (!ls.set(KEY, db)) throw new Error('El modo de prueba se ha quedado sin espacio en este navegador'); listeners.forEach((f) => f(t)); };
  const me = () => ls.get(ME, 'g');
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2));
  const visible = (t, rows) => {
    const m = me();
    if (t === 'wish_reservations') return rows.filter((r) => r.by === m);
    if (t === 'daily_photos') { const mine = new Set(rows.filter((r) => r.user_id === m).map((r) => r.day)); return rows.filter((r) => r.user_id === m || mine.has(r.day)); }
    if (t === 'pokes') return rows.slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
    return rows;
  };
  const matches = (row, match) => Object.entries(match).every(([k, v]) => row[k] === v);
  window.addEventListener('storage', (e) => { if (e.key === KEY) { db = ls.get(KEY, db); listeners.forEach((f) => f('*')); } });
  return {
    mode: 'demo',
    switchUser() { ls.set(ME, me() === 'g' ? 'e' : 'g'); },
    reset() { localStorage.removeItem(KEY); },
    async session() { return { id: me(), email: me() === 'g' ? 'guille@demo' : 'eva@demo' }; },
    async signIn() {}, async signUp() { return 'ok'; }, async signOut() {}, async join() {},
    async whoPosted(day) { return (db.daily_photos || []).filter((r) => r.day === day).map((r) => r.user_id); },
    async savePush() {}, async removePush() {},
    async spotify(action) { if (action === 'start') throw new Error('En el modo de prueba no se puede conectar Spotify'); return { ok: true }; },
    async testPush() { const r = await navigator.serviceWorker?.ready; if (r) r.showNotification('Dúo', { body: '¡Los avisos funcionan en este dispositivo! (modo de prueba)', icon: 'icons/icon-192.png' }); },
    async photoStatus(day) {
      // Igual que en el servidor: abierta todo el día. Con ?ventana=abierta|antes|cerrada se fuerza para probar.
      const force = new URLSearchParams(location.search).get('ventana');
      const [y, m, d] = day.split('-').map(Number), starts = new Date(y, m - 1, d, 0, 0), ends = new Date(y, m - 1, d + 1, 0, 0);
      const now = new Date();
      let state = now < starts ? 'antes' : now <= ends ? 'abierta' : 'cerrada';
      if (force) state = force;
      if (state === 'abierta' && !(now >= starts && now <= ends)) return { state, starts: new Date(now - 36e5).toISOString(), ends: new Date(now.getTime() + 3 * 36e5 - 15 * 6e4).toISOString() };
      return { state, starts: state === 'antes' ? null : starts.toISOString(), ends: state === 'antes' ? null : ends.toISOString() };
    },
    async loadTable(t) { return visible(t, db[t] || []).map((r) => ({ ...r })); },
    async insert(t, row) {
      const now = new Date().toISOString(), m = me();
      const defaults = { id: uid(), created_at: now };
      if (['routines', 'todos', 'movies'].includes(t)) defaults[t === 'movies' ? 'proposed_by' : 'created_by'] = m;
      if (['routine_marks', 'todo_marks'].includes(t)) { defaults.by = m; defaults.at = now; }
      if (t === 'wishes') defaults.owner = m;
      if (t === 'wish_reservations') defaults.by = m;
      if (t === 'daily_photos') { defaults.user_id = m; const n = (db[t] || []).filter((r) => r.user_id === m && r.day === row.day).length; if (n >= 2 || (row.attempt || 1) !== n + 1) throw new Error('Ya has repetido la foto de hoy'); }
      if (t === 'pokes') { defaults.from_id = m; defaults.at = now; }
      if (t === 'messages') { defaults.from_id = m; const d = new Date(); defaults.day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
      if (t === 'counter_events') { defaults.at = now; defaults.created_by = m; }
      if (t === 'counters') defaults.created_by = m;
      if (t === 'routines') defaults.start_at = now;
      const full = { ...defaults, ...row };
      (db[t] = db[t] || []).push(full); save(t); return { ...full };
    },
    async upsert(t, row) {
      const full = t === 'movie_ratings' ? { user_id: me(), ...row } : row;
      const k = keyOf(t, full), arr = db[t] = db[t] || [];
      const i = arr.findIndex((r) => keyOf(t, r) === k);
      if (i >= 0) arr[i] = { ...arr[i], ...full }; else arr.push(full);
      save(t); return { ...full };
    },
    async update(t, match, patch) { for (const r of db[t] || []) if (matches(r, match)) Object.assign(r, patch); save(t); },
    async remove(t, match) {
      db[t] = (db[t] || []).filter((r) => !matches(r, match));
      if (t === 'routines') db.routine_marks = db.routine_marks.filter((r) => r.routine_id !== match.id);
      if (t === 'todos') db.todo_marks = db.todo_marks.filter((r) => r.todo_id !== match.id);
      if (t === 'wishes') db.wish_reservations = db.wish_reservations.filter((r) => r.wish_id !== match.id);
      if (t === 'movies') db.movie_ratings = db.movie_ratings.filter((r) => r.movie_id !== match.id);
      save(t);
    },
    async upload(path, blob) {
      const url = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
      db.blobs = db.blobs || {}; db.blobs[path] = url; save('blobs'); return path;
    },
    async removeFile(path) { if (db.blobs) { delete db.blobs[path]; save('blobs'); } },
    async urls(paths) { const o = {}; for (const p of paths) if (db.blobs && db.blobs[p]) o[p] = db.blobs[p]; return o; },
    onChange(cb) { listeners.push((t) => cb(t)); }
  };
}

function seed() {
  const D = 864e5, now = Date.now(), iso = (ms) => new Date(ms).toISOString();
  const day = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  return {
    members: [{ id: 'g', name: 'Guille', color: '#2c4a7a' }, { id: 'e', name: 'Eвa', color: '#c2185b' }],
    settings: [{ id: 1, invite_code: 'DEMO', both_color: '#7b1e2e' }],
    routines: [
      { id: 'r1', title: 'Cenar fuera', who: null, target: 1, n: 1, unit: 'm', note: 'Probar el italiano nuevo', start_at: iso(now - 70 * D), created_at: iso(now - 70 * D) },
      { id: 'r2', title: 'Peli y manta', who: null, target: 1, n: 2, unit: 'w', note: '', start_at: iso(now - 30 * D), created_at: iso(now - 30 * D) },
      { id: 'r3', title: 'Flores', who: 'g', target: 1, n: 1, unit: 'm', note: '', start_at: iso(now - 40 * D), created_at: iso(now - 40 * D) },
      { id: 'r4', title: 'Desayuno en la cama', who: 'e', target: 1, n: 1, unit: 'm', note: '', start_at: iso(now - 40 * D), created_at: iso(now - 40 * D) }
    ],
    routine_marks: [
      { id: 'm1', routine_id: 'r1', at: iso(now - 38 * D), by: 'g' },
      { id: 'm2', routine_id: 'r2', at: iso(now - 3 * D), by: 'e' },
      { id: 'm3', routine_id: 'r4', at: iso(now - 2 * D), by: 'e' }
    ],
    todos: [
      { id: 't1', title: 'Grabar el mechero', repeatable: false, created_at: iso(now - 20 * D) },
      { id: 't2', title: 'Sesión de fotos', repeatable: true, created_at: iso(now - 120 * D) },
      { id: 't3', title: 'Ir a ver la nieve', repeatable: false, created_at: iso(now - 15 * D) },
      { id: 't4', title: 'Escape room', repeatable: false, done_at: iso(now - 58 * D), done_by: 'g', created_at: iso(now - 90 * D) }
    ],
    todo_marks: [{ id: 'k1', todo_id: 't2', at: iso(now - 47 * D), by: 'e' }, { id: 'k2', todo_id: 't2', at: iso(now - 100 * D), by: 'g' }],
    wishes: [
      { id: 'w1', owner: 'e', kind: 'texto', title: 'Ir a ver la nieve', note: 'Este invierno', created_at: iso(now - 4 * D) },
      { id: 'w2', owner: 'e', kind: 'enlace', title: 'Zapatillas blancas', note: 'Talla 38', url: 'https://example.com', created_at: iso(now - 2 * D) },
      { id: 'w3', owner: 'g', kind: 'texto', title: 'Que me cocine lasaña', note: '', created_at: iso(now - 6 * D) }
    ],
    wish_reservations: [],
    movies: [
      { id: 'v1', title: 'Dune: Parte dos', kind: 'peli', note: '', proposed_by: 'g', created_at: iso(now - 9 * D) },
      { id: 'v2', title: 'The Bear', kind: 'serie', note: 'Vamos por T2 · cap. 4', proposed_by: 'e', created_at: iso(now - 20 * D) },
      { id: 'v3', title: 'La La Land', kind: 'peli', note: '', proposed_by: 'e', created_at: iso(now - 5 * D) },
      { id: 'v4', title: 'Interstellar', kind: 'peli', note: '', proposed_by: 'g', seen_at: iso(now - 15 * D), created_at: iso(now - 40 * D) }
    ],
    movie_ratings: [{ movie_id: 'v4', user_id: 'g', stars: 5 }, { movie_id: 'v4', user_id: 'e', stars: 4 }],
    daily_photos: [1, 2, 3, 4, 5].flatMap((k) => [
      { id: 'pg' + k, user_id: 'g', day: day(now - k * D), path: '', created_at: iso(now - k * D) },
      { id: 'pe' + k, user_id: 'e', day: day(now - k * D), path: '', created_at: iso(now - k * D) }]).concat([
      { id: 'pe0', user_id: 'e', day: day(now), path: '', created_at: iso(now) }]),
    pokes: [],
    counters: [{ id: 'c1', title: 'Ducha', icon: '', created_at: iso(now - 60 * D) }, { id: 'c2', title: 'Gimnasio', icon: '', created_at: iso(now - 60 * D) }],
    counter_events: Array.from({ length: 70 }, (_, i) => ({ id: 'ce' + i, counter_id: i % 3 ? 'c1' : 'c2', user_id: i % 2 ? 'g' : 'e', at: iso(now - Math.floor(i * 0.8) * D - (i % 5) * 36e5) })),
    spotify_status: [
      { user_id: 'e', connected: true, is_playing: true, track_id: 't1', title: 'Canción de ejemplo', artists: 'Artista de ejemplo', album: 'Álbum', image: null, url: 'https://open.spotify.com/', progress_ms: 60000, duration_ms: 200000, updated_at: iso(now) },
      { user_id: 'g', connected: true, is_playing: false, track_id: 't2', title: 'Otra canción', artists: 'Otro artista', album: 'Álbum', image: null, url: 'https://open.spotify.com/', updated_at: iso(now - 2 * 36e5), last_playing_at: iso(now - 2 * 36e5) }],
    spotify_history: Array.from({ length: 24 }, (_, i) => ({ id: 'sh' + i, user_id: i % 2 ? 'g' : 'e', track_id: 'k' + (i % 5), title: ['Canción A', 'Canción B', 'Canción C', 'Canción D', 'Canción E'][i % 5], artists: 'Artista de ejemplo', image: null, url: 'https://open.spotify.com/', played_at: iso(now - i * 3 * 36e5) })),
    messages: [
      { id: 'mm1', from_id: 'e', body: '¿Peli esta noche?', day: day(now - D), created_at: iso(now - D) },
      { id: 'mm2', from_id: 'g', body: 'Venga, elige tú', day: day(now - D), created_at: iso(now - D + 6e4) },
      { id: 'mm3', from_id: 'e', body: 'Buenos días ☀️', day: day(now), created_at: iso(now - 36e5) }
    ],
    blobs: {}
  };
}
