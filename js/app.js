import { APP_NAME, APP_VERSION, VAPID_PUBLIC_KEY } from './config.js';
import { createApi, TABLES } from './api.js';
import { initJuegos, vJuegos, GAME_ACTIONS as GA, myTurns, memoManager } from './juegos.js';

/* ================= utilidades ================= */
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
// El «día de Dúo» cambia a las 4:00: lo que pasa de madrugada cuenta para el día anterior
const DAY_SHIFT = 4 * 36e5;
const calDn = (t) => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const dn = (t) => calDn(new Date(t).getTime() - DAY_SHIFT);
const dDate = (n) => { const u = new Date(n * DAY); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), 12); };
const dayStr = (n) => { const d = dDate(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const strDn = (s) => { const [y, m, d] = s.split('-').map(Number); return dn(new Date(y, m - 1, d, 12)); };
const sd = (n) => { const d = dDate(n); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
const today = () => dn(Date.now());
const ago = (t) => { const days = today() - dn(t); return days <= 0 ? 'hoy' : days === 1 ? 'ayer' : days < 30 ? `hace ${days} días` : days < 365 ? `hace ${Math.round(days / 30)} meses` : `hace ${Math.round(days / 365)} años`; };
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const ICON = {
  hoy: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  planes: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  quiero: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>',
  recos: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M10 7h6M10 11h4"/>',
  pelis: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4M10 9l4 2-4 2z"/>',
  recuerdos: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  recuento: '<path d="M6 5v14M10 5v14M14 5v14M18 5v14M3 16l18-7"/>',
  juegos: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r=".8"/><circle cx="18" cy="13.5" r=".8"/>'
};
const svg = (p, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${p}</svg>`;
const CAMERA = '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';
const LOCK = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>';
const FLAME = '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-6 1-9z"/>';
const CHECK = '<path d="M5 12l4 4 10-10"/>';
const SECTIONS = [['hoy', 'Hoy'], ['planes', 'Planes'], ['quiero', 'Lo que quiero', 'Quiero'], ['pelis', 'Pelis y series', 'Pelis'], ['recos', 'Recomendaciones', 'Recos'], ['recuento', 'Recuento'], ['juegos', 'Juegos'], ['recuerdos', 'Recuerdos']];

/* ================= estado ================= */
let api, user;
const S = Object.fromEntries(TABLES.map((t) => [t, []]));
let me = null, partner = null, view = 'hoy', urls = {}, postedToday = [], photoSt = { state: 'cerrada' };
const ui = { planes: 'rutinas', rutFilter: 'all', quiero: 'suyo', pelis: 'porver', pick: null, recLimit: 21, addTodo: false, counter: null, cMonth: 0, rec: 'chat', mDay: 0, recs: 'para', recKind: 'all' };

const member = (id) => S.members.find((m) => m.id === id);
const nameOf = (id) => (id == null ? 'Los dos' : member(id)?.name || 'Alguien');
const bothColor = () => S.settings[0]?.both_color || '#7b1e2e';
const colorOf = (id) => (id == null ? bothColor() : member(id)?.color || '#7b1e2e');

/* ================= arranque ================= */
boot();
async function boot() {
  document.title = APP_NAME;
  try { api = await createApi(); } catch (e) { return fatal('No se ha podido cargar la app. Revisa la conexión y vuelve a abrirla.'); }
  const qp = new URLSearchParams(location.search);
  if (qp.has('state') && (qp.has('code') || qp.has('error'))) return spotifyReturn(qp);
  user = await api.session();
  if (!user) return renderLogin();
  await enter();
}
async function enter() {
  await api.rpc('deliver_note_today').catch(() => {});
  try { await loadAll(); } catch (e) { return fatal('No llego a los datos: ' + e.message); }
  if (api.mode !== 'demo') api.loadTable('activo_settings').then((r) => { if (r && r.length) { activoOn = true; try { render(); } catch {} } }).catch(() => {});
  if (!member(user.id)) return renderJoin();
  me = member(user.id); partner = S.members.find((m) => m.id !== me.id) || null;
  initJuegos({ S, api, ui, me: () => me, partner: () => partner, esc, toast, openModal, closeModal, render: () => { if (view === 'juegos') render(); else renderNav(); }, nameOf, colorOf, urls, loadUrls, rnd, compress: (f) => compress(f, api.mode === 'demo' ? 500 : 900, 0.8) });
  $('#gate').innerHTML = ''; $('#app').hidden = false;
  $('#brand').textContent = APP_NAME;
  window.addEventListener('hashchange', route);
  api.onChange(onRemote);
  route();
  setTimeout(() => { if (!anniversaryCheck()) checkNotes(); }, 600);
  setTimeout(() => { if ($('#modal').hidden) checkPending(); }, 1500);
  window.addEventListener('online', () => checkPending());
  registerSW();
  refreshPushState();
  setInterval(async () => { if (document.hidden) return; if (photoSt.state !== 'cerrada' || photoDay !== today()) { photoDay = today(); await refreshPosted(); } if (view === 'hoy') { render(); spRefresh(); } }, 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshAll(); spRefresh(true); setTimeout(() => { if ($('#modal').hidden) checkPending(); }, 1200); } });
}
async function loadAll() { const res = await Promise.all(TABLES.map((t) => api.loadTable(t))); TABLES.forEach((t, i) => { S[t] = res[i]; }); await refreshPosted(); await loadUrls(); }
async function refreshAll() { try { await api.rpc('deliver_note_today').catch(() => {}); await loadAll(); render(); checkNotes(); } catch {} }
async function refreshPosted() {
  try { postedToday = await api.whoPosted(dayStr(today())); } catch { postedToday = []; }
  try { photoSt = await api.photoStatus(dayStr(today())); } catch { photoSt = { state: 'cerrada' }; }
}
async function loadUrls() {
  const paths = [...S.daily_photos.map((p) => p.path), ...S.wishes.map((w) => w.image_path), ...S.moments.map((m) => m.photo_path), ...S.memo_cards.map((m) => m.path)].filter((p) => p && !urls[p]);
  if (paths.length) Object.assign(urls, await api.urls(paths));
}
const pending = new Set(); let tRemote = null, photoDay = null;
function onRemote(table, payload) {
  if (table === '__auth') return location.reload();
  if (table === 'pokes' && payload && payload.eventType === 'INSERT' && payload.new && payload.new.from_id !== me.id) toast(`${nameOf(payload.new.from_id)} te ha mandado un toque`);
  if (table === 'messages' && payload && payload.eventType === 'INSERT' && payload.new && payload.new.from_id !== me.id && !(view === 'recuerdos' && ui.rec === 'chat')) toast(`${nameOf(payload.new.from_id)}: ${String(payload.new.body).slice(0, 60)}`);
  pending.add(table);
  clearTimeout(tRemote);
  tRemote = setTimeout(async () => {
    const ts = pending.has('*') || pending.has('blobs') ? TABLES : [...pending].filter((t) => TABLES.includes(t));
    pending.clear();
    try {
      const res = await Promise.all(ts.map((t) => api.loadTable(t)));
      ts.forEach((t, i) => { S[t] = res[i]; });
      if (ts.includes('daily_photos')) await refreshPosted();
      await loadUrls();
      me = member(user.id) || me; partner = S.members.find((m) => m.id !== me.id) || partner;
      render();
      if (ts.includes('notes')) checkNotes();
    } catch {}
  }, 250);
}
async function spotifyReturn(qp) {
  history.replaceState(null, '', location.pathname);
  const show = (ok, msg) => {
    $('#gate').innerHTML = `<div class="gate"><div class="sheet"><div class="logo">${esc(APP_NAME)}</div><h2 style="margin:6px 0">${ok ? 'Spotify conectado' : 'No se ha podido conectar Spotify'}</h2><p>${esc(msg)}</p><button class="btn btn-wide" id="spBack">Volver a ${esc(APP_NAME)}</button></div></div>`;
    $('#spBack').onclick = () => location.replace(location.pathname);
  };
  $('#gate').innerHTML = `<div class="gate"><div class="sheet"><div class="logo">${esc(APP_NAME)}</div><p class="b">Conectando con Spotify…</p></div></div>`;
  if (qp.get('error')) return show(false, qp.get('error') === 'access_denied' ? 'Has cancelado el permiso en Spotify. Puedes volver a intentarlo desde Ajustes.' : 'Spotify ha respondido: ' + qp.get('error'));
  if (api.mode === 'demo') return show(false, 'En el modo de prueba no se conecta Spotify.');
  try { await api.spotify('callback', { code: qp.get('code'), state: qp.get('state') }); show(true, 'Listo. Si esto se ha abierto en una ventana de Safari, ciérrala y vuelve a la app: tu música ya aparece en Dúo.'); }
  catch (e) { show(false, e.message); }
}
function fatal(msg) { $('#gate').innerHTML = `<div class="gate"><div class="sheet"><div class="logo">${esc(APP_NAME)}</div><p>${esc(msg)}</p><button class="btn" onclick="location.reload()">Reintentar</button></div></div>`; }

/* ================= entrar / unirse ================= */
function renderLogin(mode = 'in', msg = '') {
  $('#gate').innerHTML = `<div class="gate"><form class="sheet" id="fAuth">
    <div class="logo">${esc(APP_NAME)}</div>
    <p class="mute b" style="margin-top:0">${mode === 'in' ? 'Entra con tu cuenta' : 'Crea tu cuenta'}</p>
    ${msg ? `<p class="alert" style="background:var(--soft);color:var(--ink)">${esc(msg)}</p>` : ''}
    <label class="f" for="aEmail">Correo</label><input class="f" id="aEmail" type="email" autocomplete="email" required>
    <label class="f" for="aPass">Contraseña</label><input class="f" id="aPass" type="password" minlength="6" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}" required>
    <div class="foot"><button type="button" class="btn2" id="aSwitch">${mode === 'in' ? 'Crear cuenta' : 'Ya tengo cuenta'}</button><button class="btn" type="submit">${mode === 'in' ? 'Entrar' : 'Crear'}</button></div>
  </form></div>`;
  $('#aSwitch').onclick = () => renderLogin(mode === 'in' ? 'up' : 'in');
  $('#fAuth').onsubmit = async (e) => {
    e.preventDefault(); const b = e.submitter; b.disabled = true;
    const email = $('#aEmail').value.trim(), pw = $('#aPass').value;
    try {
      if (mode === 'in') { await api.signIn(email, pw); user = await api.session(); await enter(); }
      else {
        const r = await api.signUp(email, pw);
        if (r === 'confirm') {
          // Las cuentas se confirman solas en el servidor: entramos directamente
          try { await api.signIn(email, pw); } catch { return renderLogin('in', 'Cuenta creada. Ya puedes entrar con tu correo y contraseña.'); }
        }
        user = await api.session(); await enter();
      }
    } catch (err) { renderLogin(mode, traduce(err.message)); }
  };
}
function traduce(m) {
  if (/Invalid login/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/already registered/i.test(m)) return 'Ese correo ya tiene cuenta. Entra con él.';
  if (/Email not confirmed/i.test(m)) return 'Falta confirmar el correo: busca el mensaje en tu bandeja (o en spam).';
  if (/Password should/i.test(m)) return 'La contraseña tiene que tener al menos 6 caracteres.';
  return m;
}
const PALETTE = ['#2c4a7a', '#c2185b', '#0f766e', '#6d28d9', '#b45309', '#1f2937'];
function renderJoin(msg = '') {
  const taken = S.members.map((m) => m.color);
  let pick = PALETTE.find((c) => !taken.includes(c)) || PALETTE[0];
  $('#gate').innerHTML = `<div class="gate"><form class="sheet" id="fJoin">
    <div class="logo">${esc(APP_NAME)}</div>
    <p class="mute b" style="margin-top:0">Último paso: únete a la pareja</p>
    ${msg ? `<p class="alert">${esc(msg)}</p>` : ''}
    <label class="f" for="jName">Tu nombre</label><input class="f" id="jName" maxlength="24" required>
    <label class="f">Tu color</label><div class="swatches" id="jCol">${PALETTE.map((c) => `<button type="button" data-c="${c}" style="--c:${c}" aria-label="Color ${c}" aria-pressed="${c === pick}"></button>`).join('')}</div>
    <label class="f" for="jCode">Código de invitación</label><input class="f" id="jCode" autocapitalize="characters" autocomplete="off" required>
    <div class="foot"><button type="button" class="btn2" id="jOut">Salir</button><button class="btn" type="submit">Unirme</button></div>
  </form></div>`;
  $('#jCol').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; pick = b.dataset.c; for (const x of $('#jCol').children) x.setAttribute('aria-pressed', String(x === b)); };
  $('#jOut').onclick = async () => { await api.signOut(); location.reload(); };
  $('#fJoin').onsubmit = async (e) => {
    e.preventDefault();
    try { await api.join($('#jCode').value.trim().toUpperCase(), $('#jName').value.trim(), pick); await enter(); }
    catch (err) { renderJoin(err.message); }
  };
}

/* ================= navegación ================= */
function route() {
  const h = location.hash.replace('#', '');
  view = SECTIONS.some((s) => s[0] === h) ? h : 'hoy';
  if (view !== 'recuento') ui.counter = null;
  $('#sideMe').textContent = `${me.name} · Ajustes`;
  render(); window.scrollTo(0, 0);
  if (view === 'hoy' || (view === 'recuerdos' && ui.rec === 'mus')) spRefresh();
}
function renderNav() {
  const unread = unreadChat();
  const turns = myTurns();
  const b = (k) => (k === 'recuerdos' && unread ? `<span class="badge">${unread}</span>` : k === 'juegos' && turns ? `<span class="badge">${turns}</span>` : '');
  $('#sideSw').innerHTML = appSw('d');
  $('#sideLinks').innerHTML = SECTIONS.map(([k, l]) => `<a href="#${k}" ${k === view ? 'aria-current="page"' : ''}>${svg(ICON[k])}${l}${b(k)}</a>`).join('');
  $('#tabs').innerHTML = SECTIONS.map(([k, l, s]) => `<a href="#${k}" ${k === view ? 'aria-current="page"' : ''}>${svg(ICON[k])}${s || l}${b(k)}</a>`).join('');
}
// Botón para cambiar entre Dúo y Pétalo (misma ventana, con transición)
let activoOn = false; // solo aparece en las cuentas que tienen Activo activado
const appSw = (cls) => { const q = api && api.mode === 'demo' ? '?demo' : ''; return `<nav class="appsw ${cls}" aria-label="Cambiar de app"><a href="./${q}" aria-current="page"><span aria-hidden="true">💞</span> Dúo</a><a href="diario/${q}"><span aria-hidden="true">🌸</span> Pétalo</a>${activoOn && !q ? `<a href="activo/"><span aria-hidden="true">👟</span> Activo</a>` : ''}${!q ? `<a href="fuerza/"><span aria-hidden="true">🏋️</span> Fuerza</a>` : ''}</nav>`; };
function render() {
  if (!me) return;
  const late = lateRoutines();
  document.title = late.length ? `(${late.length}) ${APP_NAME}` : APP_NAME;
  if ('setAppBadge' in navigator) { (late.length ? navigator.setAppBadge(late.length) : navigator.clearAppBadge()).catch(() => {}); }
  const v = { hoy: vHoy, planes: vPlanes, quiero: vQuiero, pelis: vPelis, recos: vRecos, recuento: vRecuento, juegos: vJuegos, recuerdos: vRecuerdos }[view];
  // Conservar lo que se esté escribiendo en el chat
  const ci = $('#chatInput'), draft = ci ? ci.value : null, hadFocus = ci && document.activeElement === ci, list = $('#chatList');
  const atBottom = !list || list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  if (view === 'recuerdos' && ui.rec === 'chat') markChatSeen();
  const hs = {}; document.querySelectorAll('#view [data-key]').forEach((el) => { hs[el.dataset.key] = el.scrollLeft; });
  $('#view').innerHTML = appSw('m') + v();
  document.querySelectorAll('#view [data-key]').forEach((el) => { if (hs[el.dataset.key] != null) el.scrollLeft = hs[el.dataset.key]; else if (el.dataset.end) el.scrollLeft = el.scrollWidth; });
  if (view === 'hoy') mountMiniMap();
  renderNav();
  if (view === 'planes' && ui.addTodo) bindTodoForm();
  if (view === 'recuerdos' && ui.rec === 'chat') {
    const ni = $('#chatInput'); if (ni && draft != null) ni.value = draft; if (ni && hadFocus) ni.focus();
    const nl = $('#chatList'); if (nl && atBottom) nl.scrollTop = nl.scrollHeight;
    bindChat();
  }
}

/* ================= rutinas: lógica de periodos ================= */
const mi = (n) => { const d = dDate(n); return d.getFullYear() * 12 + d.getMonth(); };
const miStart = (m) => dn(new Date(Math.floor(m / 12), m % 12, 1, 12));
const monday = (n) => n - (dDate(n).getDay() + 6) % 7;
function win(r, d, o = 0) {
  const n = Math.max(1, r.n || 1), u = r.unit || 'm', a = dn(r.start_at || r.created_at);
  if (u === 'm') { const A = mi(a), k = Math.floor((mi(d) - A) / n) + o, s = A + k * n; return { s: miStart(s), e: miStart(s + n) }; }
  if (u === 'w') { const A = monday(a), L = 7 * n, k = Math.floor((d - A) / L) + o; return { s: A + k * L, e: A + (k + 1) * L }; }
  const k = Math.floor((d - a) / n) + o; return { s: a + k * n, e: a + (k + 1) * n };
}
function wLabel(r, w) {
  const a = dDate(w.s), b = dDate(w.e - 1);
  if ((r.unit || 'm') === 'm') return (r.n || 1) === 1 ? `${MES[a.getMonth()]} ${a.getFullYear()}` : `${MES[a.getMonth()].slice(0, 3)} – ${MES[b.getMonth()].slice(0, 3)}`;
  return w.e - w.s === 1 ? sd(w.s) : `${sd(w.s)} – ${sd(w.e - 1)}`;
}
const UN = { d: ['día', 'días', 'al día'], w: ['semana', 'semanas', 'a la semana'], m: ['mes', 'meses', 'al mes'] };
const freqTxt = (r) => { const v = r.target || 1, n = r.n || 1, u = r.unit || 'm'; return `${v} ${v === 1 ? 'vez' : 'veces'} ${n === 1 ? UN[u][2] : 'cada ' + n + ' ' + UN[u][1]}`; };
const marksOf = (r) => S.routine_marks.filter((m) => m.routine_id === r.id);
const countIn = (r, w) => marksOf(r).filter((m) => { const x = dn(m.at); return x >= w.s && x < w.e; }).length;
function rstate(r) {
  const t = today(), w = win(r, t), c = countIn(r, w), goal = r.target || 1, left = w.e - t;
  const p = win(r, t, -1), cre = dn(r.created_at || r.start_at);
  const late = cre <= p.s + Math.floor((p.e - p.s) / 2) && countIn(r, p) < goal;
  let txt, k = '';
  if (c >= goal) { txt = '¡Cumplido en este periodo!'; k = 'ok'; }
  else if (left <= Math.max(1, Math.ceil((w.e - w.s) * 0.25))) { txt = left === 1 ? 'Último día para cumplirlo' : `Quedan ${left} días y vais ${c}/${goal}`; k = 'late'; }
  else txt = `Quedan ${left} días`;
  return { w, c, goal, late, pc: countIn(r, p), p, txt, k, left };
}
const lateRoutines = () => S.routines.map((r) => ({ r, s: rstate(r) })).filter((x) => x.s.late);

/* ================= racha de fotos ================= */
function streak() {
  const byDay = {};
  for (const p of S.daily_photos) (byDay[p.day] = byDay[p.day] || new Set()).add(p.user_id);
  const ids = S.members.map((m) => m.id);
  const both = (n) => { const s = byDay[dayStr(n)]; return s && ids.length === 2 && ids.every((i) => s.has(i)); };
  const days = Object.keys(byDay).map(strDn);
  if (!days.length) return 0;
  const first = Math.min(...days);
  let d = today(), count = 0; const used = new Set();
  if (both(d)) count++;
  d--;
  while (d >= first) {
    if (both(d)) count++;
    else { const wk = monday(d); if (used.has(wk)) break; used.add(wk); }
    d--;
  }
  return count;
}

/* ================= HOY ================= */
const photosOf = (uid, day) => S.daily_photos.filter((p) => p.user_id === uid && p.day === day).sort((a, b) => (a.attempt || 1) - (b.attempt || 1));
const latestPhoto = (uid, day) => photosOf(uid, day).slice(-1)[0];
const uploadInput = (extra = '') => `<input type="file" accept="image/*" ${isTouch() ? 'capture="environment"' : ''} data-upload="daily" ${extra}>`;
function photoBox(p, label, opts = {}) {
  if (p && urls[p.path]) { const rx = reactsOf(p.id); return `<button class="ph zoom" data-act="zoomPhoto" data-path="${esc(p.path)}" data-id="${esc(p.id)}" data-cap="${esc(label + ' · ' + sd(strDn(p.day)))}" aria-label="Ver la foto de ${esc(label)} en grande"><img src="${esc(urls[p.path])}" alt="${esc(label)}" loading="lazy"><span class="cap">${esc(label)}</span>${rx.length ? `<span class="rxb" aria-label="${rx.length} reacciones">❤️${rx.length > 1 ? ' ' + rx.length : ''}</span>` : ''}</button>`; }
  if (p) return `<div class="ph" style="background:${colorOf(p.user_id)};color:#fff">${esc(label)}</div>`;
  if (opts.upload && isIosApp()) return `<button class="ph drop" style="width:100%;font:inherit;font-weight:800" data-act="camera" aria-label="Hacer mi foto del día">${svg(CAMERA)}Hacer la foto</button><label class="small b" style="display:block;text-align:center;margin-top:6px;color:var(--wineInk);cursor:pointer">o usar la cámara del iPhone<input type="file" accept="image/*" data-upload="daily" hidden></label>`;
  if (opts.upload) return isTouch()
    ? `<label class="ph drop">${svg(CAMERA)}Hacer la foto<input type="file" accept="image/*" capture="environment" data-upload="daily" aria-label="Hacer mi foto del día"></label>`
    : `<button class="ph drop" style="width:100%;font:inherit;font-weight:800" data-act="camera" aria-label="Hacer mi foto del día con la cámara">${svg(CAMERA)}Hacer la foto</button>`;
  if (opts.locked) return `<div class="ph lock" style="--c:${colorOf(opts.who)}">${svg(LOCK)}${esc(opts.locked)}</div>`;
  return `<div class="ph">${esc(opts.empty || 'Todavía nada')}</div>`;
}
function vHoy() {
  const t = today(), ts = dayStr(t), d = dDate(t);
  const mine = latestPhoto(me.id, ts), myCount = photosOf(me.id, ts).length;
  const theirs = partner && latestPhoto(partner.id, ts);
  const theyPosted = partner && postedToday.includes(partner.id);
  const pName = partner ? partner.name : 'Tu pareja';
  const st = streak();
  const pend = S.routines.map((r) => ({ r, s: rstate(r) })).filter((x) => x.s.c < x.s.goal).sort((a, b) => a.s.left - b.s.left).slice(0, 3);
  const sug = suggestion();
  const lastPoke = S.pokes.find((p) => p.from_id !== me.id);
  const yearAgo = S.daily_photos.filter((p) => p.day === dayStr(dn(new Date(d.getFullYear() - 1, d.getMonth(), d.getDate(), 12))));
  const T = together();
  return `
  <div class="top"><div><h1>Hola, ${esc(me.name)}</h1><p>${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}</p></div>
    <div class="row">${myTurns() ? `<a class="pill" href="#juegos" style="text-decoration:none;color:inherit;background:color-mix(in srgb,var(--wine) 14%,var(--card))">🎮 Te toca jugar</a>` : ''}<span class="pill" title="Días seguidos subiendo los dos la foto (con un comodín por semana)">${svg(FLAME)}${st} ${st === 1 ? 'día' : 'días'} de racha</span>${T ? `<button class="pill" data-act="juntos" title="Juntos desde el ${esc(fullDate(T.s0))}" aria-label="Juntos desde hace ${T.days} días">💞 ${T.days} días</button>` : ''}
    <button class="btn2 gear" data-act="settings" aria-label="Ajustes">${svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')}Ajustes</button></div></div>
  ${installHint()}
  <div class="grid">
    ${pushCard()}
    ${vResumenCard()}
    ${vLettersCard()}
    ${vMoodCard()}
    <section class="card">
      <div class="row" style="justify-content:space-between"><h2>Foto del día</h2><span class="small b ${photoSt.state === 'abierta' && !mine ? 'st late' : 'mute'}">${esc(photoHeader(mine))}</span></div>
      <div class="photos">
        ${mine ? photoBox(mine, 'Tú')
          : photoSt.state === 'abierta' ? photoBox(null, '', { upload: true })
          : photoSt.state === 'antes' ? photoBox(null, '', { locked: 'Aún no ha sonado', who: me.id })
          : photoBox(null, '', { empty: 'Hoy se pasó la hora' })}
        ${!partner ? photoBox(null, '', { empty: 'Tu pareja aún no se ha unido' })
          : mine ? (theirs ? photoBox(theirs, pName) : photoBox(null, '', { empty: photoSt.state === 'abierta' ? `${pName} aún no ha subido la suya` : `${pName} no la subió a tiempo` }))
          : photoBox(null, '', { locked: photoSt.state === 'antes' ? 'Aún no ha sonado' : theyPosted ? (photoSt.state === 'abierta' ? `${pName} ya ha subido la suya. Sube la tuya para verla` : `${pName} subió la suya, pero sin la tuya queda bloqueada`) : (photoSt.state === 'abierta' ? `${pName} aún no ha subido la suya` : `${pName} tampoco la subió`), who: partner.id })}
      </div>
      ${mine && theirs ? rxLine(mine, theirs, pName) : ''}
      ${!mine && photoSt.state === 'abierta' && !isTouch() ? `<label class="small b" style="display:inline-block;margin-top:10px;color:var(--wineInk);text-decoration:underline;cursor:pointer;min-height:32px">o elige una foto del ordenador${uploadInput('hidden')}</label>` : ''}
      ${mine && photoSt.state === 'abierta' ? (true
        ? `<div class="row" style="margin-top:10px">${isTouch() ? `<label class="btn2" style="display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;font-weight:800;cursor:pointer">Otra foto${uploadInput('hidden')}</label>` : `<button class="btn2" style="min-height:40px;padding:0 14px" data-act="camera">Otra foto</button><label class="small b" style="color:var(--wineInk);text-decoration:underline;cursor:pointer">o elegir del ordenador${uploadInput('hidden')}</label>`}<span class="small mute b">Sin límite: todas se guardan en Recuerdos</span></div>`
        : '<p class="small mute b" style="margin:10px 0 0">Ya has repetido la de hoy. Las dos quedan en Recuerdos.</p>') : ''}
      <p class="small mute" style="margin:10px 0 0">${mine ? (partner && !theirs ? `Cuando ${esc(pName)} suba la suya, sumáis un día más de racha.` : '') : photoSt.state === 'abierta' ? `Una al día, cuando queráis. La de ${esc(pName)} se desbloquea cuando subes la tuya${st ? ` · no perdáis la racha de ${st} ${st === 1 ? 'día' : 'días'}` : ''}.` : 'Mañana, otra oportunidad.'}</p>
    </section>
    ${vParaCard()}
    ${vMusicCard()}
    ${vCountdowns()}
    ${vHistoria()}
    ${vSitios()}
    ${sug ? `<section class="card"><h2>¿Y si…?</h2><p class="b" style="margin:6px 0 10px">${esc(sug.txt)}</p><div class="row" style="justify-content:space-between"><span class="small mute b">De vuestra lista de cosas que hacer</span><a class="btn2" style="display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:999px;text-decoration:none;color:var(--ink)" href="#planes" data-act="goCosas">Ver lista</a></div></section>` : ''}
    <section class="card"><h2>Planes que tocan</h2>
      <div class="stack" style="margin-top:10px">${pend.length ? pend.map(({ r, s }) => `<div class="row" style="border-left:6px solid ${colorOf(r.who)};padding-left:10px;flex-wrap:nowrap"><div style="flex:1"><b>${esc(r.title)}</b><div class="st ${s.k}">${esc(s.txt)} · ${esc(nameOf(r.who))}</div></div><b class="count" style="--c:${colorOf(r.who)}">${s.c}/${s.goal}</b><button class="plus" style="--c:${colorOf(r.who)};min-height:40px;padding:0 14px" data-act="rplus" data-id="${esc(r.id)}">+1</button></div>`).join('') : '<p class="mute" style="margin:0">Todo cumplido por ahora.</p>'}</div>
    </section>
    ${partner ? '' : `<section class="card"><h2>Un toque</h2><p class="small mute">Cuando tu pareja se una podréis mandaros toques, cartas, notas y canciones.</p></section>`}
    ${yearAgo.length ? `<section class="card"><h2>Hace un año</h2><div class="mini" style="margin-top:10px">${yearAgo.map((p) => photoBox(p, nameOf(p.user_id))).join('')}</div></section>` : ''}
  </div>`;
}
function photoHeader(mine) {
  if (mine) return 'Hecha hoy';
  if (photoSt.state === 'antes') return 'Hoy, a hora sorpresa';
  if (photoSt.state === 'cerrada') return 'Cerrada hasta mañana';
  const left = Math.max(0, Date.parse(photoSt.ends) - Date.now()), hh = Math.floor(left / 36e5), mm = Math.floor(left % 36e5 / 6e4);
  return `Tienes hasta las ${photoSt.ends ? hhmm(photoSt.ends) : "04:00"} · quedan ${hh ? hh + ' h ' : ''}${mm} min`;
}
function suggestion() {
  const reps = S.todos.filter((t) => t.repeatable).map((t) => { const ms = S.todo_marks.filter((m) => m.todo_id === t.id); const last = ms.length ? Math.max(...ms.map((m) => Date.parse(m.at))) : null; return { t, last }; });
  const old = reps.filter((x) => x.last && today() - dn(x.last) >= 21).sort((a, b) => a.last - b.last)[0];
  if (old) return { txt: `Hace ${today() - dn(old.last)} días de la última vez: ${old.t.title}` };
  const once = S.todos.filter((t) => !t.repeatable && !t.done_at);
  if (once.length) { const t = once[today() % once.length]; return { txt: `Lo tenéis pendiente: ${t.title}` }; }
  return null;
}
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (view === 'hoy') render(); });
function installHint() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone || LS.get('duo.hideInstall', false)) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (ios) return `<div class="install">Para tenerla como app (tiene que ser en <b>Safari</b>; si la abriste desde WhatsApp, pulsa primero «Abrir en Safari»):<br>1. Pulsa <b>···</b> junto a la barra de direcciones (o el botón <b>Compartir</b> si lo ves).<br>2. <b>Compartir</b> → baja y pulsa <b>Añadir a pantalla de inicio</b> (si no aparece, toca <b>Ver más</b>).<br><button class="small" data-act="hideInstall" style="min-height:32px;padding:0 8px;text-decoration:underline">Ocultar</button></div>`;
  if (deferredInstall) return `<div class="install row" style="justify-content:space-between">Instálala como app en este dispositivo.<button class="btn" data-act="install">Instalar</button></div>`;
  return '';
}

/* ================= PLANES ================= */
function vPlanes() {
  return `<div class="top"><div><h1>Planes</h1></div>${ui.planes === 'rutinas' ? '<button class="btn round" data-act="rnew" aria-label="Añadir rutina">+</button>' : ''}</div>
  <div class="seg" role="group" aria-label="Tipo"><button data-act="planesTab" data-v="rutinas" aria-pressed="${ui.planes === 'rutinas'}">Rutinas</button><button data-act="planesTab" data-v="cosas" aria-pressed="${ui.planes === 'cosas'}">Cosas que hacer</button></div>
  ${ui.planes === 'rutinas' ? vRutinas() : vCosas()}`;
}
function vRutinas() {
  const all = S.routines.map((r) => ({ r, s: rstate(r) }));
  const late = all.filter((x) => x.s.late);
  const f = ui.rutFilter, opts = [['all', 'Todo', null], ...S.members.map((m) => [m.id, m.name, m.color]), ['both', 'Los dos', bothColor()]];
  const cnt = (k) => k === 'all' ? all.length : all.filter((x) => (k === 'both' ? x.r.who == null : x.r.who === k)).length;
  const list = all.filter((x) => f === 'all' || (f === 'both' ? x.r.who == null : x.r.who === f))
    .sort((a, b) => (a.s.c >= a.s.goal) - (b.s.c >= b.s.goal) || b.s.late - a.s.late || a.s.left - b.s.left);
  return `${late.length ? `<div class="alert" role="alert"><b>${late.length === 1 ? 'Hay una rutina que no cumplisteis' : `Hay ${late.length} rutinas que no cumplisteis`}</b><br>${late.map((x) => `${esc(x.r.title)} · ${x.s.pc}/${x.s.goal} en ${esc(wLabel(x.r, x.s.p))}`).join('<br>')}</div>` : ''}
  <div class="chips" role="group" aria-label="Filtrar">${opts.map(([k, l, c]) => `<button data-act="rfilter" data-v="${esc(k)}" aria-pressed="${f === k}">${c ? `<i style="--c:${c}"></i>` : ''}${esc(l)} <span class="mute">${cnt(k)}</span></button>`).join('')}</div>
  <div class="stack">${list.length ? list.map(({ r, s }) => `<article class="rut ${s.late ? 'late' : ''}" style="--c:${colorOf(r.who)}">
    <div class="row" style="flex-wrap:nowrap;align-items:flex-start"><h3>${esc(r.title)}</h3><span class="count ${''}">${s.c}/${s.goal}</span><button class="more" data-act="redit" data-id="${esc(r.id)}" aria-label="Editar ${esc(r.title)}">···</button></div>
    <div class="row small" style="margin:2px 0 10px"><span class="who" style="--c:${colorOf(r.who)}">${esc(nameOf(r.who))}</span><span class="b">${esc(wLabel(r, s.w))}</span><span class="st ${s.k}">${esc(s.txt)}</span><span class="mute">${esc(freqTxt(r))}</span></div>
    <div class="row"><button class="plus" data-act="rplus" data-id="${esc(r.id)}">+1 hoy</button>${s.c ? `<button class="btn2" data-act="rminus" data-id="${esc(r.id)}" aria-label="Quitar la última de este periodo">−1</button>` : ''}
      <span class="small mute">${esc(r.note || '')}</span></div></article>`).join('')
    : `<div class="empty card">Aún no hay rutinas. Ideas: cenar fuera 1 vez al mes, peli y manta cada 2 semanas, flores 1 vez al mes.<br><br><button class="btn" data-act="rnew">Añadir la primera</button></div>`}</div>`;
}
function vCosas() {
  const todo = S.todos.filter((t) => t.repeatable || !t.done_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const done = S.todos.filter((t) => !t.repeatable && t.done_at).sort((a, b) => b.done_at.localeCompare(a.done_at));
  const info = (t) => { if (!t.repeatable) return 'Al hacerla pasa a «Ya lo hicimos»'; const ms = S.todo_marks.filter((m) => m.todo_id === t.id); if (!ms.length) return 'Aún no la habéis hecho'; const last = ms.reduce((a, b) => (a.at > b.at ? a : b)); return `Hecha ${ms.length} ${ms.length === 1 ? 'vez' : 'veces'} · última ${ago(last.at)}`; };
  return `${ui.addTodo ? `<form class="card stack" id="fTodo" style="border:2px solid var(--wine);margin-bottom:10px">
      <label class="f" for="tdTitle" style="margin:0">¿Qué queréis hacer?</label><input class="f" id="tdTitle" maxlength="80" required placeholder="Grabar el mechero, sesión de fotos…">
      <div class="opts" id="tdKind"><button type="button" data-v="once" aria-pressed="true">Una vez</button><button type="button" data-v="rep" aria-pressed="false">Se puede repetir</button></div>
      <div class="foot" style="margin-top:4px"><button type="button" class="btn2" data-act="todoCancel">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`
    : `<button class="btn2 btn-wide" style="border:2px dashed var(--line);margin-bottom:10px;color:var(--wineInk)" data-act="todoAdd">+ Añadir algo que queremos hacer</button>`}
  <div class="stack">${todo.length ? todo.map((t) => `<div class="item"><div class="tx"><b>${esc(t.title)}</b><div class="row small" style="gap:6px;margin-top:2px"><span class="tag" ${t.repeatable ? 'style="background:light-dark(#e3ecf7,#1c2a40);color:light-dark(#2c4a7a,#9fbbe6)"' : ''}>${t.repeatable ? 'Se repite' : 'Una vez'}</span><span class="mute b">${esc(info(t))}</span></div></div>
      <button class="btn" style="min-height:40px;padding:0 14px" data-act="todoDone" data-id="${esc(t.id)}">Hecho</button><button class="more" data-act="todoEdit" data-id="${esc(t.id)}" aria-label="Editar ${esc(t.title)}">···</button></div>`).join('')
    : '<div class="empty">Nada pendiente. Añadid cosas que os apetezca hacer algún día.</div>'}</div>
  <div class="row" style="justify-content:space-between;margin:18px 0 4px"><h2 style="font-size:18px">Ya lo hicimos</h2><span class="small mute b">${done.length}</span></div>
  <div>${done.length ? done.map((t) => `<div class="done-row">${svg(CHECK)}<span style="flex:1" class="b">${esc(t.title)}</span><span class="small mute b">${esc(sd(dn(t.done_at)))}</span><button class="more" data-act="todoUndo" data-id="${esc(t.id)}" aria-label="Deshacer ${esc(t.title)}" title="Volver a pendientes">↺</button></div>`).join('') : '<p class="small mute">Aquí irán las cosas de una sola vez cuando las hagáis.</p>'}</div>`;
}

/* ================= LO QUE QUIERO ================= */
function vQuiero() {
  const pName = partner ? partner.name : 'tu pareja';
  const tab = ui.quiero;
  return `<div class="top"><div><h1>Lo que quiero</h1></div></div>
  <div class="seg" role="group" aria-label="De quién"><button data-act="quieroTab" data-v="suyo" aria-pressed="${tab === 'suyo'}">Lo de ${esc(pName)}</button><button data-act="quieroTab" data-v="mio" aria-pressed="${tab === 'mio'}">Lo mío</button><button data-act="quieroTab" data-v="ideas" aria-pressed="${tab === 'ideas'}">🎁 Ideas</button></div>
  ${tab === 'suyo' ? vQuieroSuyo() : tab === 'ideas' ? vIdeas() : vQuieroMio()}`;
}
function vIdeas() {
  const pName = partner ? partner.name : 'tu pareja';
  const l = S.gift_ideas.filter((x) => x.user_id === me.id), todo = l.filter((x) => !x.done).sort((a, b) => a.created_at.localeCompare(b.created_at)), done = l.filter((x) => x.done).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const row = (x) => `<label class="keep${x.done ? ' done' : ''}"><input type="checkbox" data-idea="${esc(x.id)}" ${x.done ? 'checked' : ''}><span>${esc(x.body)}</span><button type="button" class="more" data-act="ideaDel" data-id="${esc(x.id)}" aria-label="Borrar">×</button></label>`;
  return `<p class="small mute b" style="margin:0 0 10px">Tu lista de regalos para ${esc(pName)}. Es secreta: solo la ves tú.</p>
  <form class="keepadd" id="ideaForm"><input class="f" id="ideaIn" maxlength="200" placeholder="Añadir una idea…" autocomplete="off"><button class="btn round" aria-label="Añadir">+</button></form>
  <div class="card keeplist">${todo.map(row).join('') || '<p class="small mute" style="margin:6px 0">Nada pendiente.</p>'}
  ${done.length ? `<div class="row" style="justify-content:space-between;margin-top:10px"><span class="small b mute">${done.length} ${done.length === 1 ? 'marcada' : 'marcadas'}</span><button class="lnk small" data-act="ideasClear">Borrar las marcadas</button></div>${done.map(row).join('')}` : ''}</div>`;
}
const wishImg = (w) => w.image_path && urls[w.image_path] ? `<img src="${esc(urls[w.image_path])}" alt="" loading="lazy">` : '';
const KIND = { captura: 'Captura', foto: 'Foto', enlace: 'Enlace', texto: 'Texto' };
function vQuieroSuyo() {
  if (!partner) return '<div class="empty card">Cuando tu pareja se una, aquí verás lo que le gustaría.</div>';
  const res = (id) => S.wish_reservations.find((r) => r.wish_id === id);
  const all = S.wishes.filter((w) => w.owner === partner.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const list = all.filter((w) => !w.gifted_at && !(res(w.id) || {}).put_away), away = all.filter((w) => !w.gifted_at && (res(w.id) || {}).put_away), gifted = all.filter((w) => w.gifted_at).sort((a, b) => b.gifted_at.localeCompare(a.gifted_at));
  const mine = new Set(S.wish_reservations.map((r) => r.wish_id)), nBought = list.filter((w) => (res(w.id) || {}).bought).length;
  const extra = `${away.length ? `<section class="card" style="margin-top:14px"><h2 style="font-size:17px">🛍️ Comprado, pendiente de dar</h2><p class="small mute" style="margin:2px 0 8px">${esc(partner.name)} sigue viéndolo en su lista; cuando se lo des, márcalo y desaparece para los dos.</p>
    <div class="stack">${away.map((w) => `<div class="item"><div class="tx" style="flex:1"><b>${esc(w.title)}</b><div class="small mute">Comprado ${esc(ago((res(w.id) || {}).bought_at || w.created_at))}</div></div><button class="btn2" style="min-height:38px;font-size:13px" data-act="wishGift" data-id="${esc(w.id)}">🎁 Ya se lo he dado</button><button class="more" data-act="wishUnaway" data-id="${esc(w.id)}" aria-label="Devolver a la lista">↩</button></div>`).join('')}</div></section>` : ''}
    ${gifted.length ? `<details class="card" style="margin-top:14px"><summary class="b">🎁 Regalados · ${gifted.length}</summary><div class="stack" style="margin-top:8px">${gifted.map((w) => `<div class="item"><div class="tx"><b>${esc(w.title)}</b><div class="small mute">${w.gifted_by === me.id ? 'Se lo regalaste tú' : 'Regalado'} · ${esc(ago(w.gifted_at))}</div></div></div>`).join('')}</div></details>` : ''}`;
  if (!list.length) return `<div class="empty card">${all.length ? 'No queda nada pendiente en su lista.' : `${esc(partner.name)} aún no ha añadido nada.`}</div>${extra}`;
  return `${nBought ? `<button class="btn btn-wide" style="margin-bottom:12px;min-height:52px;font-size:16px" data-act="wishPutAway">✓ Quitar los comprados (${nBought})</button>` : ''}
  <p class="small mute b" style="margin:0 0 10px">Si marcas «Lo pillo yo», ${esc(partner.name)} no lo ve.</p>
  <div class="wgrid">${list.map((w) => `<div class="wish">
    <button class="img" data-act="zoom" data-id="${esc(w.id)}" style="background:${w.image_path ? 'var(--soft)' : colorOf(w.owner)}" aria-label="Ver ${esc(w.title)}">${wishImg(w)}<span>${KIND[w.kind]}</span></button>
    <div class="bd"><b>${esc(w.title)}</b>${w.note ? `<span class="small mute">${esc(w.note)}</span>` : ''}
      ${w.url && /^https:\/\//.test(w.url) ? `<a class="small b" href="${esc(w.url)}" target="_blank" rel="noopener">Abrir enlace</a>` : ''}
      <button class="${mine.has(w.id) ? 'taken' : 'btn2'}" style="margin-top:auto;min-height:38px;font-size:14px" data-act="reserve" data-id="${esc(w.id)}">${mine.has(w.id) ? 'Lo pillas tú ✓' : 'Lo pillo yo'}</button>
      ${mine.has(w.id) ? `<label class="bought"><input type="checkbox" data-bought="${esc(w.id)}" ${(res(w.id) || {}).bought ? 'checked' : ''}> Ya está comprado</label>` : ''}</div></div>`).join('')}</div>${extra}`;
}
function vQuieroMio() {
  const list = S.wishes.filter((w) => w.owner === me.id && !w.gifted_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const got = S.wishes.filter((w) => w.owner === me.id && w.gifted_at).sort((a, b) => b.gifted_at.localeCompare(a.gifted_at));
  return `<div class="opts" style="margin-bottom:12px">${Object.entries(KIND).map(([k, l]) => `<button data-act="wnew" data-v="${k}" style="min-height:56px">+ ${l}</button>`).join('')}</div>
  <div class="stack">${list.length ? list.map((w) => `<div class="item">
    <button class="poster" style="width:56px;height:56px;padding:0;border-radius:12px;position:relative;overflow:hidden;--c:${me.color}" data-act="zoom" data-id="${esc(w.id)}" aria-label="Ver ${esc(w.title)}">${wishImg(w) ? wishImg(w).replace('<img', '<img style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"') : 'Aa'}</button>
    <div class="tx"><b>${esc(w.title)}</b><div class="small mute">${KIND[w.kind]}${w.note ? ' · ' + esc(w.note) : ''} · ${esc(ago(w.created_at))}</div></div>
    <button class="more" data-act="wedit" data-id="${esc(w.id)}" aria-label="Editar ${esc(w.title)}">···</button></div>`).join('')
    : '<div class="empty card">Añade capturas, fotos, enlaces o simplemente una frase de cosas que te gustan.</div>'}</div>
  ${list.length ? `<p class="small mute">No ves si ${esc(partner ? partner.name : 'tu pareja')} ha reservado algo tuyo.</p>` : ''}
  ${got.length ? `<details class="card" style="margin-top:14px"><summary class="b">🎁 Me han regalado · ${got.length}</summary><div class="stack" style="margin-top:8px">${got.map((w) => `<div class="item"><div class="tx"><b>${esc(w.title)}</b><div class="small mute">De ${esc(nameOf(w.gifted_by) || 'tu pareja')} · ${esc(ago(w.gifted_at))}</div></div></div>`).join('')}</div></details>` : ''}`;
}

/* ================= PELIS ================= */
function vPelis() {
  const todo = S.movies.filter((m) => !m.seen_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const seen = S.movies.filter((m) => m.seen_at).sort((a, b) => b.seen_at.localeCompare(a.seen_at));
  const tab = ui.pelis;
  const rating = (m, uid) => S.movie_ratings.find((r) => r.movie_id === m.id && r.user_id === uid)?.stars || 0;
  return `<div class="top"><div><h1>Pelis y series</h1></div><button class="btn round" data-act="mnew" aria-label="Añadir peli o serie">+</button></div>
  <div class="seg" role="group" aria-label="Lista"><button data-act="pelisTab" data-v="porver" aria-pressed="${tab === 'porver'}">Por ver · ${todo.length}</button><button data-act="pelisTab" data-v="vistas" aria-pressed="${tab === 'vistas'}">Vistas juntos · ${seen.length}</button></div>
  ${tab === 'porver' ? `
    ${todo.length > 1 ? `<button class="btn btn-wide" style="background:var(--ink);color:var(--card);margin-bottom:10px" data-act="mpick">¿Qué vemos hoy? Elegid al azar</button>` : ''}
    ${ui.pick && todo.some((m) => m.id === ui.pick) ? `<div class="pick pop" style="margin-bottom:10px"><span class="small b" style="opacity:.8">ESTA NOCHE TOCA</span><div style="font-size:21px;font-weight:900">${esc(todo.find((m) => m.id === ui.pick).title)}</div></div>` : ''}
    <div class="stack">${todo.length ? todo.map((m) => `<div class="item"><div class="poster" style="--c:${colorOf(m.proposed_by)}">${m.kind === 'serie' ? 'S' : 'P'}</div>
      <div class="tx"><b>${esc(m.title)}</b><div class="small mute b">${m.kind === 'serie' ? 'Serie' : 'Peli'} · la propuso ${esc(nameOf(m.proposed_by))}${m.note ? ' · ' + esc(m.note) : ''}</div></div>
      <button class="btn2" style="min-height:40px;padding:0 12px" data-act="mseen" data-id="${esc(m.id)}">Vista</button><button class="more" data-act="medit" data-id="${esc(m.id)}" aria-label="Editar ${esc(m.title)}">···</button></div>`).join('')
      : '<div class="empty card">Apuntad aquí lo que queréis ver juntos.</div>'}</div>`
  : `<div class="stack">${seen.length ? seen.map((m) => `<div class="item" style="align-items:flex-start"><div class="poster" style="--c:${colorOf(m.proposed_by)}">${m.kind === 'serie' ? 'S' : 'P'}</div>
      <div class="tx"><b>${esc(m.title)}</b><div class="small mute b">${m.kind === 'serie' ? 'Serie' : 'Peli'} · vista el ${esc(sd(dn(m.seen_at)))}</div>
        <div class="row small" style="margin-top:4px;gap:4px"><span class="b" style="min-width:4.5em">Tu nota</span><span class="stars">${[1, 2, 3, 4, 5].map((n) => `<button class="${n <= rating(m, me.id) ? 'on' : ''}" data-act="mrate" data-id="${esc(m.id)}" data-v="${n}" aria-label="${n} estrellas">★</button>`).join('')}</span></div>
        ${partner ? `<div class="small mute b">${esc(partner.name)}: ${rating(m, partner.id) ? '★'.repeat(rating(m, partner.id)) : 'sin nota todavía'}</div>` : ''}</div>
      <button class="more" data-act="medit" data-id="${esc(m.id)}" aria-label="Editar ${esc(m.title)}">···</button></div>`).join('')
    : '<div class="empty card">Cuando marquéis una como vista aparecerá aquí, con la nota de cada uno.</div>'}</div>`}`;
}

/* ================= RECUERDOS ================= */
function vRecuerdos() {
  const seg = `<div class="seg" role="group" aria-label="Sección"><button data-act="recTab" data-v="chat" aria-pressed="${ui.rec === 'chat'}">Chat</button><button data-act="recTab" data-v="rec" aria-pressed="${ui.rec === 'rec'}">Recuerdos</button><button data-act="recTab" data-v="mus" aria-pressed="${ui.rec === 'mus'}">Música</button><button data-act="recTab" data-v="animo" aria-pressed="${ui.rec === 'animo'}">Ánimo</button></div>`;
  if (ui.rec === 'chat') return `<div class="top"><div><h1>Recuerdos</h1></div></div>${seg}${vChat()}`;
  if (ui.rec === 'mus') return `<div class="top"><div><h1>Recuerdos</h1></div></div>${seg}${vMusica()}`;
  if (ui.rec === 'animo') return `<div class="top"><div><h1>Recuerdos</h1></div></div>${seg}${vAnimo()}`;
  return vRecuerdosMain(seg);
}
function vRecuerdosMain(seg) {
  const t = today(), d = dDate(t), m0 = dn(new Date(d.getFullYear(), d.getMonth(), 1, 12));
  const inMonth = (iso) => dn(iso) >= m0;
  const photos = S.daily_photos.filter((p) => strDn(p.day) >= m0).length;
  const planes = S.routine_marks.filter((x) => inMonth(x.at)).length + S.todo_marks.filter((x) => inMonth(x.at)).length + S.todos.filter((x) => x.done_at && inMonth(x.done_at)).length;
  const pelis = S.movies.filter((x) => x.seen_at && inMonth(x.seen_at)).length;
  const byDay = {};
  for (const p of S.daily_photos) { const d0 = (byDay[p.day] = byDay[p.day] || {}); (d0[p.user_id] = d0[p.user_id] || []).push(p); }
  for (const k in byDay) for (const u in byDay[k]) byDay[k][u].sort((a, b) => (a.attempt || 1) - (b.attempt || 1));
  const cell = (arr, name, empty) => !arr || !arr.length ? photoBox(null, '', { empty }) : arr.length === 1 ? photoBox(arr[0], name)
    : `<div style="display:grid;grid-template-columns:repeat(${Math.ceil(arr.length / (arr.length > 3 ? 2 : 1))},minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:4px;height:110px">${arr.map((p, i) => photoBox(p, i ? `${name} (${i + 1}ª)` : name)).join('')}</div>`;
  const days = Object.keys(byDay).sort().reverse();
  const shown = days.slice(0, ui.recLimit);
  const yearAgo = S.daily_photos.filter((p) => p.day === dayStr(dn(new Date(d.getFullYear() - 1, d.getMonth(), d.getDate(), 12))));
  const chatDays = [...new Set(S.messages.map((m) => m.day))].filter((k) => k !== dayStr(today())).sort().reverse();
  return `<div class="top"><div><h1>Recuerdos</h1></div></div>${seg}
  <div class="grid">
    <section class="sum"><div class="small b" style="opacity:.8">RESUMEN DEL MES</div><h2 style="font-size:22px;margin:2px 0 12px">Vuestro ${MES[d.getMonth()]}</h2>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;text-align:center">
        <div><div class="n">${photos}</div><div class="l">fotos</div></div><div><div class="n">${planes}</div><div class="l">planes hechos</div></div>
        <div><div class="n">${pelis}</div><div class="l">pelis</div></div><div><div class="n">${streak()}</div><div class="l">días de racha</div></div></div></section>
    ${yearAgo.length ? `<section class="card"><h2>Hace un año</h2><div class="mini" style="margin-top:10px">${yearAgo.map((p) => photoBox(p, nameOf(p.user_id))).join('')}</div></section>` : ''}
    <section class="card"><h2>Resúmenes del mes</h2><p class="small mute" style="margin:4px 0 10px">Cada día 1 sale el del mes anterior. Puedes descargar cualquiera en PDF.</p><div class="stack">${summaryMonths().map(([y, m, cur]) => `<button class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-act="pdf" data-v="${y}-${m}"><span aria-hidden="true" style="font-size:20px">📄</span><div class="tx"><b>${MES[m][0].toUpperCase() + MES[m].slice(1)} ${y}</b><div class="small mute b">${cur ? 'Hasta hoy' : 'Mes completo'}</div></div><span class="small b" style="color:var(--wineInk);padding-right:8px">PDF</span></button>`).join('') || '<p class="small mute">Todavía no hay nada que resumir.</p>'}</div></section>
  </div>
  <div class="row" style="justify-content:space-between;margin:20px 0 10px"><h2 style="font-size:19px">Fotos del día</h2><span class="small mute b">${esc(me.name)}${partner ? ' · ' + esc(partner.name) : ''}</span></div>
  <div class="days">${shown.length ? shown.map((k) => { const n = strDn(k), dd = dDate(n); return `<div class="dayrow"><div style="text-align:center;line-height:1.1"><div style="font-size:19px;font-weight:900">${dd.getDate()}</div><div class="small mute b">${DIA[dd.getDay()]}${dd.getFullYear() !== d.getFullYear() ? ' ' + dd.getFullYear() : ''}</div><div class="small mute">${MES[dd.getMonth()].slice(0, 3)}</div></div>
      ${cell(byDay[k][me.id], me.name, '—')}${partner ? cell(byDay[k][partner.id], partner.name, byDay[k][me.id] ? '—' : 'Bloqueada') : ''}</div>`; }).join('')
    : '<div class="empty card">Aquí se irán guardando vuestras fotos del día.</div>'}</div>
  ${days.length > shown.length ? '<button class="btn2 btn-wide" style="margin-top:12px" data-act="recMore">Ver más días</button>' : ''}
  <div class="row" style="justify-content:space-between;margin:24px 0 10px"><h2 style="font-size:19px">Conversaciones</h2><span class="small mute b">${chatDays.length}</span></div>
  <div class="stack">${chatDays.length ? chatDays.slice(0, 60).map((k) => { const ms = S.messages.filter((m) => m.day === k).sort((a, b) => a.created_at.localeCompare(b.created_at)); const dd = dDate(strDn(k)); return `<button class="item" style="text-align:left;width:100%;font:inherit;color:inherit" data-act="chatDay" data-v="${esc(k)}"><div class="tx"><b>${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][dd.getDay()]} ${dd.getDate()} de ${MES[dd.getMonth()]}${dd.getFullYear() !== dDate(today()).getFullYear() ? ' de ' + dd.getFullYear() : ''}</b><div class="small mute" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(nameOf(ms[ms.length - 1].from_id))}: ${esc(ms[ms.length - 1].body)}</div></div><span class="small mute b" style="padding-right:8px">${ms.length} mensajes</span></button>`; }).join('')
    : '<p class="small mute">Cada noche, la conversación del día se guarda aquí.</p>'}</div>`;
}


/* ================= MÚSICA (Spotify) ================= */
const spOf = (id) => S.spotify_status.find((x) => x.user_id === id);
const NOTE = '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>';
const agoShort = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 6e4); return m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} min` : m < 24 * 60 ? `hace ${Math.round(m / 60)} h` : ago(iso); };
const isLive = (st) => st && st.connected && st.is_playing && Date.now() - Date.parse(st.updated_at) < 3 * 6e4;
const cover = (img, size = 56) => img ? `<img class="cover" src="${esc(img)}" alt="" loading="lazy" style="width:${size}px;height:${size}px">` : `<span class="cover ph0" style="width:${size}px;height:${size}px">${svg(NOTE)}</span>`;
const safeUrl = (u) => (/^https:\/\/open\.spotify\.com\//.test(u || '') ? u : null);
function trackRow(t, extra = '', size = 56) {
  const u = safeUrl(t.url), inner = `${cover(t.image, size)}<div class="tx"><b>${esc(t.title || 'Algo')}</b><div class="small mute">${esc(t.artists || '')}</div>${extra}</div>`;
  return u ? `<a class="trk" href="${esc(u)}" target="_blank" rel="noopener">${inner}</a>` : `<div class="trk">${inner}</div>`;
}
function nowPlaying(id, who) {
  const st = spOf(id);
  if (!st || !st.connected) return `<p class="small mute b" style="margin:0">${esc(who)} aún no ha conectado su Spotify.</p>`;
  if (!st.title) return `<p class="small mute b" style="margin:0">${esc(who)} todavía no ha escuchado nada desde que conectó Spotify.</p>`;
  if (isLive(st)) {
    const dur = st.duration_ms || 0, pos = Math.min(dur, (st.progress_ms || 0) + (Date.now() - Date.parse(st.updated_at)));
    return trackRow(st, `<div class="small b" style="color:var(--wineInk);display:flex;align-items:center;gap:6px;margin-top:2px"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>Escuchando ahora</div>${dur ? `<div class="prog"><span style="width:${Math.round(pos / dur * 100)}%"></span></div>` : ''}`);
  }
  return trackRow(st, `<div class="small mute b" style="margin-top:2px">Lo último que escuchó · ${esc(agoShort(st.last_playing_at || st.updated_at))}</div>`);
}
function vMusicCard() {
  if (!partner) return '';
  const mine = spOf(me.id), theirs = spOf(partner.id);
  const ls = S.songs.filter((x) => x.from_id === partner.id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const ded = ls && Date.now() - Date.parse(ls.created_at) < 7 * DAY ? `<div class="dedic">${trackRow(ls, `<div class="small b" style="color:var(--wineInk)">${esc(partner.name)} te la dedicó ${esc(agoShort(ls.created_at))}</div>${ls.note ? `<div class="small mute">«${esc(ls.note)}»</div>` : ''}`, 48)}</div>` : '';
  const myLine = !mine || !mine.connected
    ? `<div class="row" style="justify-content:space-between;margin-top:12px"><span class="small mute b">Conecta el tuyo para que ${esc(partner.name)} vea lo que escuchas</span><button class="btn2" style="min-height:40px;padding:0 14px" data-act="spConnect">Conectar mi Spotify</button></div>`
    : isLive(mine) ? `<p class="small mute b" style="margin:12px 0 0">Tú: ${esc(mine.title)} · ${esc(mine.artists || '')}</p>` : '';
  if (!theirs?.connected && !mine?.connected) return `<section class="card"><h2>Música</h2>${ded}<p class="small mute" style="margin:4px 0 0">Conectad vuestro Spotify y cada uno verá lo que escucha el otro, aunque tenga Dúo cerrada.</p>${myLine}</section>`;
  return `<section class="card"><div class="row" style="justify-content:space-between"><h2>Qué escucha ${esc(partner.name)}</h2><a href="#recuerdos" class="small b" style="color:var(--wineInk)" data-act="goMusica">Historial</a></div>${ded}<div style="margin-top:10px">${nowPlaying(partner.id, partner.name)}</div>${myLine}</section>`;
}
let spLast = 0;
async function spRefresh(force) {
  if (api.mode === 'demo' || (!force && Date.now() - spLast < 45e3)) return;
  if (!S.spotify_status.some((x) => x.connected)) return;
  spLast = Date.now();
  try { await api.spotify('refresh'); const [st, h] = await Promise.all([api.loadTable('spotify_status'), api.loadTable('spotify_history')]); S.spotify_status = st; S.spotify_history = h; if (view === 'hoy' || (view === 'recuerdos' && ui.rec === 'mus')) render(); } catch {}
}
function topTracks(rows, n) {
  const m = new Map();
  for (const r of rows) { const k = r.track_id || r.title; const e = m.get(k) || { ...r, n: 0 }; e.n++; m.set(k, e); }
  return [...m.values()].sort((a, b) => b.n - a.n || b.played_at.localeCompare(a.played_at)).slice(0, n);
}
// Interruptor: si le llegan al otro los avisos de lo que hago yo
function notifyRow(k, what) {
  if (!partner) return '';
  const on = me[k] !== false;
  return `<button class="notifrow" data-act="notifyToggle" data-v="${k}" aria-pressed="${on}"><span>${on ? '🔔' : '🔕'} Avisar a ${esc(partner.name)} ${what}</span><b>${on ? 'Sí' : 'No'}</b></button>`;
}
function vMusica() {
  const people = [me, partner].filter(Boolean);
  const d = today() + ui.mDay, dd = dDate(d);
  const dayLabel = ui.mDay === 0 ? 'Hoy' : ui.mDay === -1 ? 'Ayer' : `${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][dd.getDay()]} ${dd.getDate()} de ${MES[dd.getMonth()]}`;
  const H = S.spotify_history;
  const t = today(), m0 = dn(new Date(dDate(t).getFullYear(), dDate(t).getMonth(), 1, 12));
  // Canción del mes: la que más os ha sonado a los dos
  let song = null;
  if (people.length === 2) {
    const month = H.filter((r) => dn(r.played_at) >= m0), cnt = new Map();
    for (const r of month) { const k = r.track_id || r.title; const e = cnt.get(k) || { r, a: 0, b: 0 }; if (r.user_id === me.id) e.a++; else e.b++; cnt.set(k, e); }
    const all = [...cnt.values()], both = all.filter((e) => e.a && e.b);
    song = (both.length ? both : all).sort((x, y) => (Math.min(y.a, y.b) - Math.min(x.a, x.b)) || (y.a + y.b - x.a - x.b))[0] || null;
    if (song) song.shared = both.length > 0;
  }
  const anyConnected = people.some((p) => spOf(p.id)?.connected);
  return `${notifyRow('notify_music', 'de mi música y mis canciones dedicadas')}<section class="card" style="margin-bottom:14px"><div class="row" style="justify-content:space-between"><h2>Nuestras canciones</h2>${partner ? '<button class="lnk" data-act="songNew">Dedicar una</button>' : ''}</div><div class="stack" style="margin-top:10px">${songsList(30)}</div></section>
  <div class="grid">
    ${!anyConnected ? `<section class="card"><h2>Música</h2><p class="small mute" style="margin:4px 0 12px">Conectad vuestro Spotify desde Ajustes y aquí se irá guardando lo que escucháis cada día.</p><button class="btn" data-act="spConnect">Conectar mi Spotify</button></section>` : ''}
    ${people.map((p) => `<section class="card"><h2 style="color:${colorOf(p.id)}">${p.id === me.id ? 'Tú' : esc(p.name)}</h2><div style="margin-top:10px">${nowPlaying(p.id, p.id === me.id ? 'Tú' : p.name).replace('aún no ha conectado', p.id === me.id ? 'aún no has conectado' : 'aún no ha conectado')}</div></section>`).join('')}
    ${song ? `<section class="sum"><div class="small b" style="opacity:.8">${song.shared ? 'VUESTRA CANCIÓN DEL MES' : 'LA MÁS ESCUCHADA DEL MES'}</div><div style="display:flex;gap:14px;align-items:center;margin-top:10px">${cover(song.r.image, 72)}<div style="min-width:0"><div style="font-size:19px;font-weight:900;line-height:1.2">${esc(song.r.title)}</div><div class="small" style="opacity:.85">${esc(song.r.artists || '')}</div><div class="small b" style="opacity:.85;margin-top:4px">Tú ${song.a} ${song.a === 1 ? 'vez' : 'veces'} · ${esc(partner.name)} ${song.b} ${song.b === 1 ? 'vez' : 'veces'}</div></div></div></section>` : ''}
  </div>
  <div class="row" style="justify-content:space-between;margin:20px 0 10px"><h2 style="font-size:19px">${esc(dayLabel)}</h2><div class="row"><button class="btn2" style="min-height:40px;padding:0 14px" data-act="mDay" data-v="-1" aria-label="Día anterior">‹</button><button class="btn2" style="min-height:40px;padding:0 14px" data-act="mDay" data-v="1" aria-label="Día siguiente" ${ui.mDay === 0 ? 'disabled' : ''}>›</button></div></div>
  <div class="grid">${people.map((p) => { const rows = H.filter((r) => r.user_id === p.id && dn(r.played_at) === d).sort((a, b) => b.played_at.localeCompare(a.played_at)); return `<section class="card"><div class="row" style="justify-content:space-between"><h2 style="color:${colorOf(p.id)}">${p.id === me.id ? 'Tú' : esc(p.name)}</h2><span class="small mute b">${rows.length} ${rows.length === 1 ? 'canción' : 'canciones'}</span></div><div class="stack" style="margin-top:10px">${rows.length ? rows.slice(0, 80).map((r) => trackRow(r, `<div class="small mute b">${hhmm(r.played_at)}</div>`, 44)).join('') : '<p class="small mute" style="margin:0">Nada este día.</p>'}</div></section>`; }).join('')}</div>
  <h2 style="font-size:19px;margin:20px 0 10px">Lo más escuchado esta semana</h2>
  <div class="grid">${people.map((p) => { const top = topTracks(H.filter((r) => r.user_id === p.id && dn(r.played_at) > t - 7), 5); return `<section class="card"><h2 style="color:${colorOf(p.id)}">${p.id === me.id ? 'Tú' : esc(p.name)}</h2><div class="stack" style="margin-top:10px">${top.length ? top.map((r, i) => trackRow(r, `<div class="small mute b">${r.n} ${r.n === 1 ? 'vez' : 'veces'}</div>`, 44).replace(/^<(a|div) class="trk"/, `<$1 class="trk" data-n="${i + 1}"`)).join('') : '<p class="small mute" style="margin:0">Aún nada esta semana.</p>'}</div></section>`; }).join('')}</div>`;
}


/* ================= NOSOTROS: ánimo, juntos, cuentas atrás, cartas, notas, historia, sitios, canciones ================= */
const MOODS = [['genial', '😄', 'Genial', '#2e9d5b'], ['bien', '🙂', 'Bien', '#7cbf55'], ['normal', '😐', 'Normal', '#c9b458'], ['cansado', '😴', 'Cansad@', '#8a7fc0'], ['regular', '😕', 'Regular', '#e08a3c'], ['mal', '😢', 'Mal', '#c2413b']];
const moodInfo = (k) => MOODS.find((m) => m[0] === k);
const fem = (id) => /[aа]$/i.test(nameOf(id));
const moodLabel = (k, id) => { const m = moodInfo(k); return m ? m[2].replace('@', fem(id) ? 'a' : 'o') : k; };
const moodsOf = (id, ds) => S.moods.filter((x) => x.user_id === id && x.day === ds).sort((a, b) => a.at.localeCompare(b.at));
const moodOf = (id, ds) => moodsOf(id, ds).slice(-1)[0];
const moodChips = (list) => list.map((x) => `<span class="mchip" title="${esc(moodLabel(x.mood, x.user_id))}${x.note ? ': ' + esc(x.note) : ''}"><i aria-hidden="true">${moodInfo(x.mood)?.[1] || '•'}</i>${hhmm(x.at)}</span>`).join('');
const fullDate = (n) => { const d = dDate(n); return `${d.getDate()} de ${MES[d.getMonth()]} de ${d.getFullYear()}`; };
const shortDate = (s) => { const n = strDn(s), d = dDate(n); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const inDays = (n) => { const k = n - today(); return k === 0 ? 'hoy' : k === 1 ? 'mañana' : k === -1 ? 'ayer' : k > 0 ? `en ${k} días` : `hace ${-k} días`; };
const localMidnightIso = (ds) => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d, 0, 0, 0).toISOString(); };

/* ---------- ánimo (se guarda cada cambio con su hora) ---------- */
function vMoodCard() {
  const ts = dayStr(today()), mineList = moodsOf(me.id, ts), mine = mineList.slice(-1)[0];
  const theirList = partner ? moodsOf(partner.id, ts) : [], theirs = theirList.slice(-1)[0];
  return `<section class="card"><div class="row" style="justify-content:space-between"><h2>¿Cómo estás ahora?</h2><button class="lnk" data-act="moodCal">Calendario</button></div>
  <div class="moods" role="group" aria-label="Cómo estás ahora">${MOODS.map(([k, e]) => `<button data-act="mood" data-v="${k}" aria-pressed="${mine?.mood === k}"><span aria-hidden="true">${e}</span><small>${esc(moodLabel(k, me.id))}</small></button>`).join('')}</div>
  ${mine ? `<div class="row" style="justify-content:space-between;margin-top:6px;gap:6px"><div class="mchips"><span class="small b mute">Hoy:</span>${moodChips(mineList)}</div><button class="lnk small" data-act="moodNote">${mine.note ? '«' + esc(mine.note) + '»' : 'Añadir por qué'}</button></div>` : '<p class="small mute" style="margin:6px 0 0">Púlsalo cada vez que cambies: se guarda con la hora.</p>'}
  ${partner ? `<div class="mrow">${theirs ? `<span class="em" aria-hidden="true">${moodInfo(theirs.mood)?.[1] || '•'}</span><div style="flex:1;min-width:0"><b>${esc(partner.name)} está ${esc(moodLabel(theirs.mood, partner.id).toLowerCase())}</b> <span class="small mute b">desde las ${hhmm(theirs.at)}</span>${theirs.note ? `<div class="small mute">«${esc(theirs.note)}»</div>` : ''}${theirList.length > 1 ? `<div class="mchips" style="margin-top:4px">${moodChips(theirList)}</div>` : ''}</div>` : `<span class="em" aria-hidden="true">·</span><div class="small mute b">${esc(partner.name)} aún no ha dicho cómo está hoy</div>`}</div>` : ''}
  </section>`;
}
async function setMood(k) {
  const ts = dayStr(today()), cur = moodOf(me.id, ts);
  if (cur && cur.mood === k) return;
  const row = await api.insert('moods', { user_id: me.id, day: ts, mood: k });
  S.moods.unshift(row); render();
}
function moodNoteForm() {
  const ts = dayStr(today()), cur = moodOf(me.id, ts); if (!cur) return;
  openModal(`<form id="fMo"><h2>¿Por qué estás ${esc(moodLabel(cur.mood, me.id).toLowerCase())}?</h2><p class="small mute b" style="margin:0 0 6px">Desde las ${hhmm(cur.at)}</p><input class="f" id="moN" maxlength="140" value="${esc(cur.note || '')}" placeholder="Mucho trabajo, he dormido fatal, ¡una buena noticia!…">
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`, () => {
    $('#fMo').onsubmit = async (e) => { e.preventDefault(); const note = $('#moN').value.trim().slice(0, 140) || null; try { await api.update('moods', { id: cur.id }, { note }); cur.note = note; closeModal(); render(); } catch (err) { toast('No se ha podido guardar: ' + err.message); } };
  });
}
function moodDayDetail(ds) {
  const people = [me, partner].filter(Boolean), n = strDn(ds), d = dDate(n);
  return `<div class="small b" style="margin-bottom:6px">${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}</div>${people.map((p) => { const l = moodsOf(p.id, ds); return `<div class="row" style="gap:8px;margin-bottom:6px;flex-wrap:nowrap;align-items:flex-start"><b style="color:${colorOf(p.id)};min-width:48px">${p.id === me.id ? 'Tú' : esc(p.name)}</b><div style="flex:1;min-width:0">${l.length ? `<div class="mchips">${moodChips(l)}</div>${l.filter((x) => x.note).map((x) => `<div class="small mute">${hhmm(x.at)} · «${esc(x.note)}»</div>`).join('')}` : '<span class="small mute">Nada este día</span>'}</div></div>`; }).join('')}`;
}
function openMoodCal(off = 0) {
  const t = dDate(today()), first = new Date(t.getFullYear(), t.getMonth() + off, 1, 12), m0 = dn(first);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const people = [me, partner].filter(Boolean), cells = [];
  for (let i = 0; i < lead; i++) cells.push('<div></div>');
  for (let d = 0; d < days; d++) {
    const n = m0 + d, ds = dayStr(n);
    cells.push(`<button type="button" class="mc${n === today() ? ' today' : ''}" data-md="${ds}" aria-label="${d + 1}"><span class="d">${d + 1}</span><span class="ems">${people.map((p) => { const x = moodOf(p.id, ds); return x ? `<i>${moodInfo(x.mood)?.[1] || '•'}</i>` : '<i class="e"></i>'; }).join('')}</span></button>`);
  }
  const stats = people.map((p) => {
    const cnt = {}; for (const x of S.moods) { if (x.user_id !== p.id) continue; const k = strDn(x.day); if (k >= m0 && k < m0 + days) cnt[x.mood] = (cnt[x.mood] || 0) + 1; }
    const tot = Object.values(cnt).reduce((a, b) => a + b, 0);
    return `<div><b style="color:${colorOf(p.id)}">${p.id === me.id ? 'Tú' : esc(p.name)}</b> <span class="small mute b">${plural(tot, 'vez', 'veces')}</span><div class="mbar">${tot ? MOODS.filter(([k]) => cnt[k]).map(([k, e, , c]) => `<span style="flex:${cnt[k]};background:${c}" title="${esc(moodLabel(k, p.id))}: ${cnt[k]}">${e} ${cnt[k]}</span>`).join('') : '<span class="small mute" style="padding:0 8px">Sin datos este mes</span>'}</div></div>`;
  }).join('');
  const sel = off === 0 ? dayStr(today()) : dayStr(m0);
  openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">Ánimo · ${MES[first.getMonth()]}${first.getFullYear() !== t.getFullYear() ? ' ' + first.getFullYear() : ''}</h2><div class="row" style="flex-wrap:nowrap"><button class="btn2 sq" id="mcP" aria-label="Mes anterior">‹</button><button class="btn2 sq" id="mcN" aria-label="Mes siguiente" ${off >= 0 ? 'disabled' : ''}>›</button></div></div>
    <p class="small mute b" style="margin:6px 0 10px">Cada día muestra el último estado (${people.map((p, i) => `${i ? 'derecha' : 'izquierda'}: ${p.id === me.id ? 'tú' : esc(p.name)}`).join(', ')}). Toca un día para ver todos con su hora.</p>
    <div class="mcal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="h">${d}</div>`).join('')}${cells.join('')}</div>
    <div class="mdet" id="mDet">${moodDayDetail(sel)}</div>
    <div class="stack" style="margin-top:14px">${stats}</div>
    <div class="foot"><button class="btn" data-close>Cerrar</button></div>`, (m) => {
    $('#mcP').onclick = () => openMoodCal(off - 1); $('#mcN').onclick = () => openMoodCal(off + 1);
    m.querySelectorAll('[data-md]').forEach((b) => { b.onclick = () => { m.querySelectorAll('[data-md]').forEach((x) => x.classList.toggle('sel', x === b)); $('#mDet').innerHTML = moodDayDetail(b.dataset.md); }; });
  });
}
function vAnimo() {
  const people = [me, partner].filter(Boolean);
  const days = [...new Set(S.moods.map((x) => x.day))].sort().reverse();
  const shown = days.slice(0, ui.moodLimit || 30);
  return `<div class="row" style="justify-content:space-between;margin-bottom:10px"><p class="small mute b" style="margin:0">Cada cambio de ánimo, con su hora.</p><button class="btn2" style="min-height:40px;padding:0 14px" data-act="moodCal">Calendario</button></div>
  <div class="stack">${shown.length ? shown.map((ds) => `<section class="card" style="padding:12px 14px">${moodDayDetail(ds)}</section>`).join('') : '<div class="empty card">Aquí se irá guardando cómo os sentís cada día, con la hora.</div>'}</div>
  ${days.length > shown.length ? '<button class="btn2 btn-wide" style="margin-top:12px" data-act="moodMore">Ver más días</button>' : ''}`;
}


/* ---------- resumen del mes en PDF ---------- */
const pdfCtx = () => ({ S, me, partner, urls, MES, MOODS, nameOf, colorOf, moodLabel, dn, strDn, dayStr, dDate, today, sd, together });
function monthHasData(y, m) {
  const a = dn(new Date(y, m, 1, 12)), b = dn(new Date(y, m + 1, 1, 12)) - 1;
  const inR = (t) => { const x = dn(t); return x >= a && x <= b; }, inRd = (ds) => { if (!ds) return false; const x = strDn(ds); return x >= a && x <= b; };
  return S.daily_photos.some((x) => inRd(x.day)) || S.messages.some((x) => inRd(x.day)) || S.moods.some((x) => inRd(x.day)) || S.spotify_history.some((x) => inR(x.played_at))
    || S.routine_marks.some((x) => inR(x.at)) || S.movies.some((x) => x.seen_at && inR(x.seen_at)) || S.songs.some((x) => inR(x.created_at)) || S.counter_events.some((x) => inR(x.at));
}
function summaryMonths() {
  const t = dDate(today()), out = [];
  for (let k = 0; k < 36; k++) { const d = new Date(t.getFullYear(), t.getMonth() - k, 1, 12); if (monthHasData(d.getFullYear(), d.getMonth())) out.push([d.getFullYear(), d.getMonth(), k === 0]); }
  return out;
}
function vResumenCard() {
  const t = dDate(today()); if (t.getDate() > 7) return '';
  const pm = new Date(t.getFullYear(), t.getMonth() - 1, 1, 12);
  if (!monthHasData(pm.getFullYear(), pm.getMonth())) return '';
  return `<section class="sum"><div class="small b" style="opacity:.85">EL RESUMEN DEL MES YA ESTÁ</div><h2 style="font-size:22px;margin:2px 0 6px">Vuestro ${MES[pm.getMonth()]}</h2><p class="small b" style="opacity:.9;margin:0 0 12px">Fotos, sitios, pelis, planes, recuentos, mensajes, música y ánimo, en un PDF.</p><button class="btn btn-light" data-act="pdf" data-v="${pm.getFullYear()}-${pm.getMonth()}">📄 Descargar el PDF</button></section>`;
}
async function downloadMonth(v) {
  const [y, m] = v.split('-').map(Number), label = `${MES[m]} ${y}`;
  openModal(`<h2>Resumen de ${esc(label)}</h2><p class="mute b" id="pdfSt">Preparando el PDF…</p><div class="foot"><button class="btn2" data-close>Cerrar</button><button class="btn" id="pdfGo" disabled>Descargar</button></div>`);
  try {
    const { buildMonthPdf } = await import('./resumen.js');
    await loadUrls();
    const C = pdfCtx();
    try { const [entries, settings] = await Promise.all([api.loadTable('journal_entries'), api.loadTable('journal_settings')]); C.journal = { entries, settings }; } catch { C.journal = null; }
    const blob = await buildMonthPdf(C, y, m, (t) => { const e = $('#pdfSt'); if (e) e.textContent = t; });
    const name = `Duo-${y}-${String(m + 1).padStart(2, '0')}-${MES[m]}.pdf`, file = new File([blob], name, { type: 'application/pdf' });
    const st = $('#pdfSt'), go = $('#pdfGo'); if (!st || !go) return;
    st.textContent = `Listo (${Math.max(1, Math.round(blob.size / 1024))} KB). Pulsa Descargar para guardarlo.`; go.disabled = false;
    go.onclick = async () => {
      if (isTouch() && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: `Dúo · ${label}` }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    };
  } catch (err) { const st = $('#pdfSt'); if (st) st.textContent = 'No se ha podido crear el PDF: ' + err.message; }
}

/* ---------- juntos desde ---------- */
function together() {
  const s = S.settings[0]?.together_since; if (!s) return null;
  const s0 = strDn(s), days = today() - s0, a = dDate(s0), t = dDate(today());
  let months = (t.getFullYear() - a.getFullYear()) * 12 + t.getMonth() - a.getMonth(); if (t.getDate() < a.getDate()) months--;
  months = Math.max(0, months);
  const rest = today() - dn(new Date(a.getFullYear(), a.getMonth() + months, a.getDate(), 12));
  return { s0, days, months, rest };
}
function nextMilestone(T) {
  const a = dDate(T.s0), nm = T.months + 1, c = [];
  c.push([dn(new Date(a.getFullYear(), a.getMonth() + nm, a.getDate(), 12)), nm % 12 === 0 ? plural(nm / 12, 'año', 'años') : plural(nm, 'mes', 'meses')]);
  const h = (Math.floor(T.days / 100) + 1) * 100; c.push([T.s0 + h, `${h} días`]);
  c.sort((x, y) => x[0] - y[0]);
  return { in: c[0][0] - today(), what: c[0][1] };
}
const durTxt = (T) => { const y = Math.floor(T.months / 12), m = T.months % 12, parts = []; if (y) parts.push(plural(y, 'año', 'años')); if (m) parts.push(plural(m, 'mes', 'meses')); if (T.rest || !parts.length) parts.push(plural(T.rest, 'día', 'días')); return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' y ' + parts[parts.length - 1] : parts[0]; };
function openJuntos(celebrate = false) {
  const T = together(), set = S.settings[0] || {}, nm = T && nextMilestone(T);
  openModal(`${T ? `<div class="juntos">${celebrate ? '<div class="party" aria-hidden="true">💞</div><h2 style="margin:0 0 4px">¡Feliz aniversario!</h2>' : ''}<div class="small b mute">JUNTOS DESDE EL ${esc(fullDate(T.s0).toUpperCase())}</div><div class="big">${T.days}</div><div class="b">días · ${esc(durTxt(T))}</div>${nm ? `<p class="small mute b" style="margin:6px 0 0">${nm.in === 1 ? 'Mañana' : `Dentro de ${nm.in} días`}: ${esc(nm.what)} juntos</p>` : ''}</div>${yearSummary()}` : '<h2>Juntos desde</h2><p class="mute">Pon la fecha en la que empezasteis.</p>'}
    <details style="margin-top:14px" ${T ? '' : 'open'}><summary class="small b mute" style="cursor:pointer;min-height:32px">Cambiar la fecha</summary><div class="row" style="margin-top:8px;flex-wrap:nowrap"><input class="f" type="date" id="tsD" value="${esc(set.together_since || '')}" style="flex:1;margin:0"><button class="btn2" id="tsS">Guardar</button></div></details>
    <div class="foot"><button class="btn" data-close>Cerrar</button></div>`, () => {
    const ym = $('#yMap'); if (ym) staticMap(ym, S.places);
    $('#tsS').onclick = async () => { const v = $('#tsD').value; if (!v) return; try { await api.update('settings', { id: 1 }, { together_since: v }); set.together_since = v; closeModal(); render(); openJuntos(); } catch (err) { toast('No se ha podido guardar: ' + err.message); } };
  });
}
function yearSummary() {
  const T = together(); if (!T || T.days < 0) return '';
  const a = dDate(T.s0), years = Math.floor(T.months / 12);
  const annivToday = years > 0 && T.rest === 0 && T.months % 12 === 0;
  const yStart = (k) => dn(new Date(a.getFullYear() + k, a.getMonth(), a.getDate(), 12));
  const s = annivToday ? yStart(years - 1) : yStart(years), e = annivToday ? today() - 1 : today();
  const inR = (t) => { const x = dn(t); return x >= s && x <= e; }, inRd = (ds) => { const x = strDn(ds); return x >= s && x <= e; };
  const ids = S.members.map((m) => m.id), byDay = {};
  for (const p of S.daily_photos) if (inRd(p.day)) (byDay[p.day] = byDay[p.day] || new Set()).add(p.user_id);
  const both = Object.keys(byDay).filter((k) => ids.length === 2 && ids.every((i) => byDay[k].has(i))).map(strDn).sort((x, y) => x - y);
  let best = 0, run = 0, prev = null; for (const d of both) { run = prev != null && d === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  const planes = S.routine_marks.filter((x) => inR(x.at)).length + S.todo_marks.filter((x) => inR(x.at)).length + S.todos.filter((x) => x.done_at && inR(x.done_at)).length;
  const fav = (uid) => { const c = {}; for (const x of S.moods) if (x.user_id === uid && inRd(x.day)) c[x.mood] = (c[x.mood] || 0) + 1; return Object.keys(c).sort((p, q) => c[q] - c[p])[0]; };
  const cnt = new Map();
  for (const r of S.spotify_history) if (inR(r.played_at)) { const k = r.track_id || r.title, x = cnt.get(k) || { r, a: 0, b: 0 }; if (r.user_id === me.id) x.a++; else x.b++; cnt.set(k, x); }
  const song = [...cnt.values()].filter((x) => x.a && x.b).sort((x, y) => (Math.min(y.a, y.b) - Math.min(x.a, x.b)) || (y.a + y.b - x.a - x.b))[0];
  const pics = S.daily_photos.filter((p) => inRd(p.day) && urls[p.path]).sort((p, q) => q.day.localeCompare(p.day));
  const pick = []; const step = Math.max(1, Math.floor(pics.length / 9)); for (let i = 0; i < pics.length && pick.length < 9; i += step) pick.push(pics[i]);
  const st = (n, l) => `<div><div class="n">${n}</div><div class="l">${l}</div></div>`;
  const title = annivToday ? (years === 1 ? 'Vuestro primer año' : `Vuestro año número ${years}`) : years ? `Vuestro año número ${years + 1}, hasta hoy` : 'Vuestro primer año, hasta hoy';
  const moods = [me, partner].filter(Boolean).map((p) => { const k = fav(p.id); return k ? `${p.id === me.id ? 'Tú' : esc(p.name)}: casi siempre ${moodInfo(k)?.[1] || ''} ${esc(moodLabel(k, p.id).toLowerCase())}` : ''; }).filter(Boolean).join(' · ');
  return `<section class="sum" style="margin-top:14px"><div class="small b" style="opacity:.85">${esc(title.toUpperCase())}</div><div class="b" style="opacity:.85;margin-bottom:12px">${esc(sd(s))} ${dDate(s).getFullYear()} – ${esc(sd(e))} ${dDate(e).getFullYear()}</div>
    <div class="ystats">${st(both.length, 'días con foto de los dos')}${st(best, 'racha más larga')}${st(planes, 'planes hechos')}${st(S.movies.filter((x) => x.seen_at && inR(x.seen_at)).length, 'pelis y series')}${st(S.messages.filter((x) => inR(x.created_at)).length, 'mensajes')}${st(S.songs.filter((x) => inR(x.created_at)).length, 'canciones dedicadas')}${st(S.letters.filter((x) => inR(x.created_at)).length, 'cartas')}${st(S.moments.filter((x) => inRd(x.day)).length, 'momentos')}${st(S.places.filter((p) => kindOf(p) === 'city').length, 'ciudades juntos')}</div>
    ${moods ? `<p class="small b" style="margin:12px 0 0;opacity:.9">${moods}</p>` : ''}
    ${song ? `<p class="small b" style="margin:8px 0 0;opacity:.9">Vuestra canción: «${esc(song.r.title)}»${song.r.artists ? ' · ' + esc(song.r.artists) : ''}</p>` : ''}
  </section>${S.places.length ? `<h3 class="bzh">Vuestro mapa</h3><div class="ymap" id="yMap" data-act="mapOpen" role="button" tabindex="0" aria-label="Abrir el mapa"></div><div class="row" style="justify-content:space-between;margin-top:6px">${LEGEND}<span class="small mute b">${esc(placeCount())}</span></div><p class="small b" style="margin:6px 0 0">${S.places.filter((p) => kindOf(p) === 'city').sort((a, b) => (a.day || '9').localeCompare(b.day || '9')).map((p) => esc(p.name)).join(' · ')}</p>` : ''}${pick.length ? `<div class="collage" style="margin-top:12px">${pick.map((p) => `<img src="${esc(urls[p.path])}" alt="Foto de ${esc(nameOf(p.user_id))} del ${esc(sd(strDn(p.day)))}" loading="lazy">`).join('')}</div>` : ''}`;
}
function anniversaryCheck() {
  const T = together(); if (!T || T.days <= 0) return false;
  const a = dDate(T.s0), t = dDate(today());
  if (a.getMonth() === t.getMonth() && a.getDate() === t.getDate() && LS.get('duo.anniv', 0) !== t.getFullYear()) { LS.set('duo.anniv', t.getFullYear()); openJuntos(true); return true; }
  return false;
}

/* ---------- notas escondidas ---------- */
let notePopup = false;
function checkNotes() {
  if (!me || notePopup || !$('#modal').hidden) return;
  const ts = dayStr(today());
  const n = S.notes.filter((x) => x.to_id === me.id && x.shown_on && x.shown_on <= ts && !x.seen_at).sort((x, y) => x.shown_on.localeCompare(y.shown_on))[0];
  if (!n) return;
  notePopup = true;
  openModal(`<div class="notepop"><div class="small b" style="letter-spacing:.06em;color:var(--wineInk)">💌 UNA NOTA DE ${esc(nameOf(n.from_id).toUpperCase())}</div><p class="nbody">${esc(n.body)}</p></div><div class="foot"><button class="btn btn-wide" data-close>Guardarla en el corazón</button></div>`);
  modalCleanup = () => { notePopup = false; n.seen_at = new Date().toISOString(); api.rpc('note_seen', { p_id: n.id }).catch(() => {}); setTimeout(checkNotes, 500); };
}
function noteForm() {
  if (!partner) return;
  const pend = S.notes.filter((n) => n.from_id === me.id && !n.shown_on);
  const sched = pend.filter((n) => n.show_on).sort((a, b) => a.show_on.localeCompare(b.show_on)), pool = pend.filter((n) => !n.show_on);
  const HELP = { tomorrow: `Le saltará mañana al abrir la app, y a las 9 le llegará un aviso.`, pool: `Se guarda en el bote: cada mañana, si no hay ninguna programada, sale una al azar.`, now: `Le llega ahora mismo.` };
  openModal(`<form id="fN"><h2>Nota para ${esc(partner.name)}</h2>
    <textarea class="f" id="nB" rows="4" maxlength="500" required placeholder="Algo bonito para que lo lea al abrir la app…"></textarea>
    <label class="f">¿Cuándo le salta?</label>${optsHtml('nW', [['tomorrow', 'Mañana'], ['pool', 'Al bote'], ['now', 'Ahora']], 'tomorrow')}
    <p class="small mute" id="nHelp" style="margin:8px 0 0">${HELP.tomorrow}</p>
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Dejar nota</button></div></form>
    <h3 style="margin:18px 0 4px;font-size:17px">Esperando · ${pend.length}</h3>
    <p class="small mute" style="margin:0 0 8px">Cada mañana a las 9 le sale una: primero la programada para ese día; si no hay, una al azar del bote.</p>
    <div class="stack">${[...sched, ...pool].map((n) => `<div class="item"><div class="tx" style="flex:1;min-width:0">${esc(n.body)}<div class="small mute b">${n.show_on ? 'El ' + esc(sd(strDn(n.show_on))) : 'En el bote'}</div></div><button type="button" class="btn2 sq" data-nedit="${esc(n.id)}" aria-label="Editar esta nota">✎</button><button type="button" class="btn2 sq" data-ndel="${esc(n.id)}" aria-label="Borrar esta nota">×</button></div>`).join('') || '<p class="small mute">No hay ninguna esperando.</p>'}</div>`, (m) => {
    bindOpts(m);
    $('#nW').addEventListener('click', () => { $('#nHelp').textContent = HELP[optsVal('nW')]; });
    m.querySelectorAll('[data-nedit]').forEach((b) => { b.onclick = () => noteEdit(b.dataset.nedit, noteForm); });
    m.querySelectorAll('[data-ndel]').forEach((b) => { b.onclick = async () => { try { await api.remove('notes', { id: b.dataset.ndel }); S.notes = S.notes.filter((x) => x.id !== b.dataset.ndel); noteForm(); } catch (err) { toast('No se ha podido borrar: ' + err.message); } }; });
    $('#fN').onsubmit = async (e) => {
      e.preventDefault(); const body = $('#nB').value.trim().slice(0, 500); if (!body) return;
      const w = optsVal('nW'), ts = dayStr(today()), o = { to_id: partner.id, body };
      if (w === 'tomorrow') o.show_on = dayStr(today() + 1);
      if (w === 'now') { o.show_on = ts; o.shown_on = ts; }
      try { S.notes.push(await api.insert('notes', o)); closeModal(); toast(w === 'now' ? 'Nota enviada' : w === 'pool' ? 'Nota guardada en el bote' : 'Le saltará mañana'); } catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

function noteEdit(id, back) {
  const n = S.notes.find((x) => x.id === id); if (!n) return;
  openModal(`<form id="fNe"><h2>Editar nota</h2><p class="small mute" style="margin:0 0 8px">${n.shown_on ? 'Ya le ha llegado, pero aún no la ha leído: verá la versión nueva.' : 'Aún no le ha llegado.'}</p>
    <textarea class="f" id="nEb" rows="5" maxlength="500" required>${esc(n.body)}</textarea>
    <div class="foot"><button type="button" class="btn2" id="nEc">Cancelar</button><button class="btn">Guardar</button></div></form>`, () => {
    $('#nEc').onclick = () => (back ? back() : closeModal());
    $('#fNe').onsubmit = async (e) => {
      e.preventDefault(); const body = $('#nEb').value.trim().slice(0, 500); if (!body) return;
      try { await api.rpc('note_edit', { p_id: n.id, p_body: body }); n.body = body; toast('Nota cambiada'); back ? back() : closeModal(); }
      catch (err) { toast(/leído/.test(err.message) ? 'Ya la ha leído: no se puede cambiar' : 'No se ha podido guardar: ' + err.message); if (/leído/.test(err.message)) { n.seen_at = n.seen_at || new Date().toISOString(); } }
    };
  });
}

/* ---------- cartas con candado ---------- */
function vLettersCard() {
  const list = S.letters.filter((l) => l.to_id === me.id && !l.opened_at).sort((a, b) => (a.unlock_at || '9').localeCompare(b.unlock_at || '9'));
  if (!list.length) return '';
  return `<section class="card"><h2>Cartas para ti</h2><div class="stack" style="margin-top:10px">${list.map((l) => {
    const ready = l.unlock_kind === 'moment' || Date.parse(l.unlock_at) <= Date.now();
    const when = l.unlock_kind === 'moment' ? `Ábrela ${String(l.moment).replace(/^C/, 'c')}` : ready ? 'Ya se puede abrir' : `Se abre el ${sd(calDn(l.unlock_at))} · ${inDays(calDn(l.unlock_at))}`;
    return `<div class="letter${ready ? ' ready' : ''}"><span class="seal" aria-hidden="true">${ready && l.unlock_kind === 'date' ? '🔓' : '🔒'}</span><div class="tx"><b>${esc(l.title)}</b><div class="small mute b">De ${esc(nameOf(l.from_id))} · ${esc(when)}</div></div>${ready ? `<button class="btn" style="min-height:40px;padding:0 14px;flex:none" data-act="letterOpen" data-id="${esc(l.id)}">${l.unlock_kind === 'moment' ? 'Es el momento' : 'Abrir'}</button>` : ''}</div>`;
  }).join('')}</div></section>`;
}
function letterView(l, body) {
  openModal(`<article class="paper"><div class="small b mute">${l.from_id === me.id ? 'Tu carta para ' + esc(nameOf(l.to_id)) : 'De ' + esc(nameOf(l.from_id))} · ${esc(sd(dn(l.created_at)))}</div><h2 style="margin:6px 0 12px">${esc(l.title)}</h2><div class="pbody">${esc(body || '')}</div></article>
    <p class="small mute b" style="margin:10px 0 0">${l.opened_at ? `Abierta el ${esc(sd(dn(l.opened_at)))}` : l.unlock_kind === 'moment' ? `Sin abrir · ${esc(l.moment)}` : `Sin abrir · se abre el ${esc(sd(calDn(l.unlock_at)))}`}</p>
    <div class="foot">${l.from_id === me.id && !l.opened_at ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button class="btn" data-close>Cerrar</button></div>`,
  dangerBtn(async () => { await api.remove('letters', { id: l.id }); S.letters = S.letters.filter((x) => x.id !== l.id); render(); toast('Carta borrada'); }));
}
async function openLetter(id) {
  const l = S.letters.find((x) => x.id === id); if (!l) return;
  const go = async () => { try { const body = await api.rpc('open_letter', { p_id: id }); l.opened_at = l.opened_at || new Date().toISOString(); render(); letterView(l, body); } catch (err) { toast('No se ha podido abrir: ' + err.message); } };
  if (l.unlock_kind === 'moment' && !l.opened_at) {
    openModal(`<h2>¿Es el momento?</h2><p>Esta carta es para abrirla <b>${esc(String(l.moment).replace(/^C/, 'c'))}</b>. Solo se abre una vez y ${esc(nameOf(l.from_id))} sabrá que la has abierto.</p><div class="foot"><button class="btn2" data-close>Mejor otro día</button><button class="btn" id="lGo">Abrirla</button></div>`, () => { $('#lGo').onclick = () => { closeModal(); go(); }; });
  } else go();
}
async function readLetter(id) {
  const l = S.letters.find((x) => x.id === id); if (!l) return;
  try { const body = l.from_id === me.id ? await api.letterBody(id) : await api.rpc('open_letter', { p_id: id }); letterView(l, body); } catch (err) { toast('No se ha podido abrir: ' + err.message); }
}
function nextOcc(c) {
  const d = strDn(c.date);
  if (c.monthly) { const t = dDate(today()), o = dDate(d); let n = dn(new Date(t.getFullYear(), t.getMonth(), o.getDate(), 12)); if (n < today()) n = dn(new Date(t.getFullYear(), t.getMonth() + 1, o.getDate(), 12)); return Math.max(n, d); }
  if (!c.yearly) return d;
  const t = dDate(today()), o = dDate(d);
  let n = dn(new Date(t.getFullYear(), o.getMonth(), o.getDate(), 12));
  if (n < today()) n = dn(new Date(t.getFullYear() + 1, o.getMonth(), o.getDate(), 12));
  return n;
}
function letterForm() {
  if (!partner) return;
  const quick = S.countdowns.map((c) => ({ c, n: nextOcc(c) })).filter((x) => x.n > today()).sort((a, b) => a.n - b.n).slice(0, 4);
  const MOM = ['Cuando estés triste', 'Cuando me eches de menos', 'Cuando no puedas dormir', 'Cuando estemos enfadados', 'Cuando necesites ánimo'];
  openModal(`<form id="fL"><h2>Carta para ${esc(partner.name)}</h2>
    <label class="f" for="lT">Título</label><input class="f" id="lT" maxlength="80" required placeholder="Para tu cumple, para un día gris…">
    <label class="f" for="lB">Carta</label><textarea class="f" id="lB" rows="8" maxlength="8000" required></textarea>
    <label class="f">¿Cuándo la puede abrir?</label>${optsHtml('lK', [['date', 'En una fecha'], ['moment', 'En un momento']], 'date')}
    <div id="lDate" style="margin-top:8px"><input class="f" type="date" id="lD" min="${dayStr(today() + 1)}" value="${dayStr(today() + 1)}" style="margin:0">${quick.length ? `<div class="chips">${quick.map(({ c, n }) => `<button type="button" class="chip" data-d="${dayStr(n)}">${esc(c.icon || '📅')} ${esc(c.title)}</button>`).join('')}</div>` : ''}</div>
    <div id="lMom" hidden style="margin-top:8px"><div class="chips" style="margin-top:0">${MOM.map((x) => `<button type="button" class="chip" data-m="${esc(x)}">${esc(x)}</button>`).join('')}</div><input class="f" id="lM" maxlength="80" placeholder="O escribe otro: Cuando…"></div>
    <p class="small mute" style="margin:10px 0 0">${esc(partner.name)} verá que tiene una carta y cuándo podrá abrirla, pero no lo que pone. Te avisaremos cuando la abra.</p>
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Cerrar con candado</button></div></form>`, (m) => {
    bindOpts(m);
    $('#lK').addEventListener('click', () => { const k = optsVal('lK'); $('#lDate').hidden = k !== 'date'; $('#lMom').hidden = k !== 'moment'; });
    m.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => { $('#lD').value = b.dataset.d; m.querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
    m.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { $('#lM').value = b.dataset.m; m.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
    $('#fL').onsubmit = async (e) => {
      e.preventDefault(); const b = e.submitter;
      const kind = optsVal('lK'), title = $('#lT').value.trim().slice(0, 80), body = $('#lB').value.trim().slice(0, 8000);
      if (!title || !body) return;
      let unlock = null, moment = null;
      if (kind === 'date') { const v = $('#lD').value; if (!v || strDn(v) <= today()) return toast('Elige una fecha a partir de mañana'); unlock = localMidnightIso(v); }
      else { moment = $('#lM').value.trim().slice(0, 80); if (!moment) return toast('Elige o escribe el momento'); moment = moment[0].toUpperCase() + moment.slice(1); }
      b.disabled = true;
      try { await api.rpc('create_letter', { p_to: partner.id, p_title: title, p_body: body, p_kind: kind, p_unlock_at: unlock, p_moment: moment }); S.letters = await api.loadTable('letters'); closeModal(); render(); toast('Carta cerrada con candado y enviada'); }
      catch (err) { b.disabled = false; toast('No se ha podido enviar: ' + err.message); }
    };
  });
}

/* ---------- canciones dedicadas ---------- */
const trackInner = (t, extra = '', size = 44) => `${cover(t.image, size)}<span class="tx"><b>${esc(t.title || 'Canción')}</b><span class="small mute">${esc(t.artists || '')}</span>${extra}</span>`;
function songForm() {
  if (!partner) return;
  const connected = spOf(me.id)?.connected;
  const seen = new Set(), recent = [];
  const cur = spOf(me.id); if (cur && cur.title && cur.track_id) { seen.add(cur.track_id); recent.push(cur); }
  for (const r of S.spotify_history) { if (r.user_id !== me.id || seen.has(r.track_id || r.title)) continue; seen.add(r.track_id || r.title); recent.push(r); if (recent.length >= 6) break; }
  let results = recent.map((r) => ({ track_id: r.track_id, title: r.title, artists: r.artists, image: r.image, url: r.url })), sel = null;
  const list = (label) => `${results.length && label ? `<div class="small b mute">${label}</div>` : ''}${results.map((t, i) => `<button type="button" class="pick trk" data-i="${i}" aria-pressed="false">${trackInner(t)}</button>`).join('')}`;
  openModal(`<h2>Canción para ${esc(partner.name)}</h2>
    ${connected ? `<form id="sQ" class="row" style="flex-wrap:nowrap"><input class="f" id="sq" placeholder="Busca una canción o artista" style="flex:1;margin:0" enterkeyhint="search"><button class="btn2">Buscar</button></form>` : `<p class="small mute" style="margin:0">Conecta tu Spotify en Ajustes para buscar canciones. Mientras tanto, puedes pegar un enlace.</p>`}
    <div id="sRes" class="stack" style="margin-top:10px">${list('Lo último que has escuchado')}</div>
    <label class="f" for="sL">O pega un enlace de Spotify</label><input class="f" id="sL" inputmode="url" placeholder="https://open.spotify.com/track/…">
    <label class="f" for="sN">Un mensaje (opcional)</label><input class="f" id="sN" maxlength="200" placeholder="Me he acordado de ti…">
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button><button type="button" class="btn" id="sGo">Dedicar</button></div>`, (m) => {
    const bindPicks = () => m.querySelectorAll('.pick').forEach((b) => { b.onclick = () => { sel = results[Number(b.dataset.i)]; m.querySelectorAll('.pick').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('#sL').value = ''; }; });
    bindPicks();
    const q = $('#sQ'); if (q) q.onsubmit = async (e) => { e.preventDefault(); const v = $('#sq').value.trim(); if (!v) return; $('#sRes').innerHTML = '<p class="small mute">Buscando…</p>'; try { const r = await api.spotify('search', { q: v }); results = r.tracks || []; sel = null; $('#sRes').innerHTML = results.length ? list('') : '<p class="small mute">No he encontrado nada.</p>'; bindPicks(); } catch (err) { $('#sRes').innerHTML = `<p class="small mute">${esc(err.message)}</p>`; } };
    $('#sGo').onclick = async (e) => {
      const b = e.currentTarget, link = $('#sL').value.trim(), note = $('#sN').value.trim().slice(0, 200) || null;
      if (!sel && !link) return toast('Elige una canción o pega un enlace');
      b.disabled = true; b.textContent = 'Enviando…';
      try {
        const r = await api.spotify('dedicate', link && !sel ? { link, note } : { track: sel, note });
        S.songs = await api.loadTable('songs'); closeModal(); render();
        const lists = Object.values(r.lists || {});
        toast(lists.includes('ok') ? 'Canción dedicada y añadida a vuestra lista' : 'Canción dedicada');
      } catch (err) { b.disabled = false; b.textContent = 'Dedicar'; toast('No se ha podido dedicar: ' + err.message); }
    };
  });
}
async function openPlaylistPicker() {
  openModal('<h2>Lista de «nuestras canciones»</h2><p class="small mute">Cargando tus listas…</p>');
  try {
    const r = await api.spotify('playlists'), cur = spOf(me.id)?.playlist_id;
    openModal(`<h2>Lista de «nuestras canciones»</h2><p class="small mute" style="margin-top:0">Cada canción que os dediquéis se añadirá sola a esta lista de tu Spotify. Si no tienes una, créala en Spotify y vuelve aquí.</p>
      <div class="stack">${(r.playlists || []).map((p, i) => `<button type="button" class="pick trk" data-i="${i}" aria-pressed="${p.id === cur}">${cover(p.image, 44)}<span class="tx"><b>${esc(p.name)}</b></span></button>`).join('') || '<p class="small mute">No tienes listas propias en Spotify.</p>'}</div>
      <div class="foot">${cur ? '<button type="button" class="btn2" id="plNone">No usar ninguna</button>' : ''}<button class="btn2" data-close>Cerrar</button></div>`, (m) => {
      const set = async (p) => { try { await api.spotify('set_playlist', p ? { id: p.id, name: p.name } : { id: null }); S.spotify_status = await api.loadTable('spotify_status'); closeModal(); openSettings(); toast(p ? `Las canciones irán a «${p.name}»` : 'Ya no se añadirán a ninguna lista'); } catch (err) { toast('No se ha podido guardar: ' + err.message); } };
      m.querySelectorAll('.pick').forEach((b) => { b.onclick = () => set(r.playlists[Number(b.dataset.i)]); });
      const n = $('#plNone'); if (n) n.onclick = () => set(null);
    });
  } catch (err) { closeModal(); toast(/403/.test(err.message) ? 'Falta un permiso: en Ajustes pulsa Desconectar y vuelve a Conectar tu Spotify' : 'No he podido leer tus listas: ' + err.message); }
}
function songsList(limit = 50) {
  const list = S.songs.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  return list.length ? list.map((s) => trackRow(s, `<div class="small b" style="color:${colorOf(s.from_id)}">${s.from_id === me.id ? 'Tú a ' + esc(nameOf(partner?.id)) : esc(nameOf(s.from_id)) + ' para ti'} · ${esc(sd(dn(s.created_at)))}</div>${s.note ? `<div class="small mute">«${esc(s.note)}»</div>` : ''}`, 48)).join('') : '<p class="small mute" style="margin:0">Aún no os habéis dedicado ninguna. Hazlo desde «Para ' + esc(partner ? partner.name : 'tu pareja') + '» en Hoy.</p>';
}

/* ---------- para el otro + buzón ---------- */
function vParaCard() {
  if (!partner) return '';
  const lastPoke = S.pokes.find((p) => p.from_id !== me.id);
  return `<section class="card"><div class="row" style="justify-content:space-between"><h2>Para ${esc(partner.name)}</h2><button class="lnk" data-act="buzon">Buzón</button></div>
    <p class="small mute" style="margin:4px 0 10px">${lastPoke ? `${esc(nameOf(lastPoke.from_id))} te mandó un toque ${esc(ago(lastPoke.at))}` : 'Un detalle, cuando quieras.'}</p>
    <div class="acts4"><button data-act="poke"><span aria-hidden="true">👋</span>Toque</button><button data-act="letterNew"><span aria-hidden="true">✉️</span>Carta</button><button data-act="noteNew"><span aria-hidden="true">💌</span>Nota</button><button data-act="songNew"><span aria-hidden="true">🎵</span>Canción</button></div></section>`;
}
function openBuzon(tab = 'cartas') {
  const seg = `<div class="seg" role="group" aria-label="Buzón">${[['cartas', 'Cartas'], ['notas', 'Notas'], ['canciones', 'Canciones']].map(([k, l]) => `<button type="button" data-bz="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'cartas') {
    const rec = S.letters.filter((l) => l.to_id === me.id && l.opened_at).sort((a, b) => b.opened_at.localeCompare(a.opened_at));
    const sent = S.letters.filter((l) => l.from_id === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const row = (l, sub) => `<button class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-act="letterRead" data-id="${esc(l.id)}"><span class="seal" aria-hidden="true">${l.opened_at ? '💌' : '🔒'}</span><div class="tx" style="flex:1;min-width:0"><b>${esc(l.title)}</b><div class="small mute b">${esc(sub)}</div></div></button>`;
    body = `<h3 class="bzh">Recibidas</h3><div class="stack">${rec.map((l) => row(l, `De ${nameOf(l.from_id)} · abierta el ${sd(dn(l.opened_at))}`)).join('') || '<p class="small mute">Las cartas que abras se quedan aquí para releerlas.</p>'}</div>
      <h3 class="bzh">Enviadas</h3><div class="stack">${sent.map((l) => row(l, l.opened_at ? `Abierta el ${sd(dn(l.opened_at))}` : l.unlock_kind === 'moment' ? `Sin abrir · ${l.moment}` : `Sin abrir · se abre el ${sd(calDn(l.unlock_at))}`)).join('') || '<p class="small mute">Aún no has escrito ninguna.</p>'}</div>`;
  } else if (tab === 'notas') {
    const ts = dayStr(today());
    const rec = S.notes.filter((n) => n.to_id === me.id && n.shown_on && n.shown_on <= ts).sort((a, b) => b.shown_on.localeCompare(a.shown_on));
    const sent = S.notes.filter((n) => n.from_id === me.id && n.shown_on).sort((a, b) => b.shown_on.localeCompare(a.shown_on));
    const row = (n, sub) => `<div class="item"><div class="tx" style="flex:1;min-width:0">${esc(n.body)}<div class="small mute b">${esc(sub)}</div></div>${n.from_id === me.id && !n.seen_at ? `<button type="button" class="btn2 sq" data-nedit="${esc(n.id)}" aria-label="Editar esta nota">✎</button>` : ''}</div>`;
    body = `<h3 class="bzh">Recibidas</h3><div class="stack">${rec.map((n) => row(n, `De ${nameOf(n.from_id)} · ${sd(strDn(n.shown_on))}`)).join('') || '<p class="small mute">Aquí se guardan las notas que te dejan.</p>'}</div>
      <h3 class="bzh">Entregadas</h3><div class="stack">${sent.map((n) => row(n, `${sd(strDn(n.shown_on))} · ${n.seen_at ? 'leída' : 'sin leer'}`)).join('') || '<p class="small mute">Ninguna todavía.</p>'}</div>
      <button class="btn2 btn-wide" style="margin-top:12px" data-act="noteNew">Ver las que esperan / dejar otra</button>`;
  } else body = `<div class="stack" style="margin-top:6px">${songsList(200)}</div>`;
  openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">Buzón</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div><div style="margin-top:12px">${seg}</div>${body}`, (m) => {
    m.querySelectorAll('[data-bz]').forEach((b) => { b.onclick = () => openBuzon(b.dataset.bz); });
    m.querySelectorAll('[data-nedit]').forEach((b) => { b.onclick = () => noteEdit(b.dataset.nedit, () => openBuzon('notas')); });
  });
}

/* ---------- cuenta atrás ---------- */
const monthsTxt = (c, n) => { const a = dDate(strDn(c.date)), b = dDate(n), m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); return m % 12 === 0 && m ? plural(m / 12, 'año', 'años') : plural(m, 'mes', 'meses'); };
const CD_ICONS = ['💗', '💞', '🎂', '✈️', '🏠', '🎉', '🎄', '🎁', '🎓', '🏖️', '🎟️', '🍽️', '📅'];
function vCountdowns() {
  const list = S.countdowns.map((c) => ({ c, n: nextOcc(c) })).filter((x) => x.n >= today() - 2).sort((a, b) => a.n - b.n);
  return `<section class="card"><div class="row" style="justify-content:space-between"><h2>Cuenta atrás</h2><button class="lnk" data-act="cdNew">Añadir</button></div>
    <div class="hscroll" data-key="cd">${list.map(({ c, n }) => { const k = n - today(); return `<button class="cdc${k <= 0 ? ' now' : ''}" data-act="cdEdit" data-id="${esc(c.id)}"><span class="ic" aria-hidden="true">${esc(c.icon || '📅')}</span><span class="num">${k === 0 ? '¡Hoy!' : k === 1 ? 'Mañana' : k < 0 ? 'Pasó' : k}</span>${k > 1 ? '<span class="u">días</span>' : ''}<span class="t">${esc(c.title)}</span><span class="d">${esc(sd(n))}${c.monthly ? ' · ' + esc(monthsTxt(c, n)) : ''}</span></button>`; }).join('')}<button class="cdc add" data-act="cdNew"><span class="ic" aria-hidden="true">＋</span><span class="t">Añadir</span><span class="d">viaje, cumple…</span></button></div></section>`;
}
function cdForm(c) {
  openModal(`<form id="fCd"><h2>${c ? 'Editar' : 'Nueva cuenta atrás'}</h2>
    <label class="f" for="cdT">¿Qué?</label><input class="f" id="cdT" maxlength="60" required value="${esc(c?.title || '')}" placeholder="Viaje a Lisboa, la próxima vez que nos vemos…">
    <label class="f">Icono</label><div class="chips" id="cdI" style="margin-top:0">${CD_ICONS.map((i) => `<button type="button" class="chip emo" data-i="${i}" aria-pressed="${(c?.icon || '📅') === i}">${i}</button>`).join('')}</div>
    <label class="f" for="cdD">Fecha</label><input class="f" id="cdD" type="date" required value="${esc(c?.date || dayStr(today() + 7))}">
    <label class="f">¿Se repite?</label>${optsHtml('cdY', [['0', 'Una vez'], ['m', 'Cada mes'], ['1', 'Cada año']], c?.monthly ? 'm' : c?.yearly ? '1' : '0')}
    <div class="foot">${c ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`, (m) => {
    bindOpts(m);
    let icon = c?.icon || '📅';
    m.querySelectorAll('#cdI [data-i]').forEach((b) => { b.onclick = () => { icon = b.dataset.i; m.querySelectorAll('#cdI [data-i]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
    dangerBtn(async () => { await api.remove('countdowns', { id: c.id }); S.countdowns = S.countdowns.filter((x) => x.id !== c.id); render(); toast('Borrada'); })(m);
    $('#fCd').onsubmit = async (e) => {
      e.preventDefault(); const o = { title: $('#cdT').value.trim().slice(0, 60), date: $('#cdD').value, yearly: optsVal('cdY') === '1', monthly: optsVal('cdY') === 'm', icon };
      if (!o.title || !o.date) return;
      try { if (c) { await api.update('countdowns', { id: c.id }, o); Object.assign(c, o); } else S.countdowns.push(await api.insert('countdowns', o)); closeModal(); render(); } catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

/* ---------- nuestra historia ---------- */
function vHistoria() {
  const list = S.moments.slice().sort((a, b) => a.day.localeCompare(b.day));
  return `<section class="card"><div class="row" style="justify-content:space-between"><h2>Nuestra historia</h2><button class="lnk" data-act="moNew">Añadir</button></div>
    <div class="hscroll tl" data-key="tl" data-end="1">${list.map((x) => `<button class="mom" data-act="moView" data-id="${esc(x.id)}">${x.photo_path && urls[x.photo_path] ? `<img src="${esc(urls[x.photo_path])}" alt="" loading="lazy">` : '<span class="ph0" aria-hidden="true">💞</span>'}<span class="dt">${esc(shortDate(x.day))}</span><b>${esc(x.title)}</b></button>`).join('')}<button class="mom add" data-act="moNew"><span class="ph0" aria-hidden="true">＋</span><span class="dt">&nbsp;</span><b>Añadir momento</b></button></div></section>`;
}
function moView(id) {
  const x = S.moments.find((m) => m.id === id); if (!x) return;
  const pl = x.place_id && S.places.find((p) => p.id === x.place_id);
  openModal(`${x.photo_path && urls[x.photo_path] ? `<img src="${esc(urls[x.photo_path])}" alt="${esc(x.title)}" style="display:block;width:100%;max-height:55dvh;object-fit:cover;border-radius:16px;margin-bottom:12px">` : ''}
    <div class="small b mute">${esc(fullDate(strDn(x.day)).toUpperCase())} · ${esc(ago(dDate(strDn(x.day))))}</div><h2 style="margin:4px 0 8px">${esc(x.title)}</h2>
    ${x.note ? `<p style="white-space:pre-wrap;margin:0 0 8px">${esc(x.note)}</p>` : ''}${pl ? `<button class="lnk" data-act="mapOpen" data-id="${esc(pl.id)}">📍 ${esc(pl.name)}</button>` : ''}
    <div class="foot"><button class="btn2" data-act="moEdit" data-id="${esc(x.id)}">Editar</button><button class="btn" data-close>Cerrar</button></div>`);
}
function moForm(x) {
  openModal(`<form id="fMm"><h2>${x ? 'Editar momento' : 'Nuevo momento'}</h2>
    <label class="f" for="mmT">¿Qué pasó?</label><input class="f" id="mmT" maxlength="80" required value="${esc(x?.title || '')}" placeholder="Primera cita, primer viaje, cuando nos dijimos te quiero…">
    <label class="f" for="mmD">Fecha</label><input class="f" id="mmD" type="date" required value="${esc(x?.day || dayStr(today()))}">
    <label class="f" for="mmF">Foto${x?.photo_path ? ' (déjalo vacío para no cambiarla)' : ' (opcional)'}</label><input class="f" id="mmF" type="file" accept="image/*">
    ${x?.photo_path ? '<label class="row small b" style="gap:8px;margin-top:6px"><input type="checkbox" id="mmX"> Quitar la foto</label>' : ''}
    <label class="f" for="mmN">Recuerdo (opcional)</label><textarea class="f" id="mmN" rows="3" maxlength="600">${esc(x?.note || '')}</textarea>
    <label class="f" for="mmP">Sitio (opcional)</label><select class="f" id="mmP"><option value="">Ninguno</option>${S.places.slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${esc(p.id)}" ${x?.place_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
    <p class="small mute" style="margin:6px 0 0">Los sitios se añaden desde el mapa de «Nuestros sitios».</p>
    <div class="foot">${x ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`, (m) => {
    dangerBtn(async () => { await api.remove('moments', { id: x.id }); if (x.photo_path) api.removeFile(x.photo_path).catch(() => {}); S.moments = S.moments.filter((y) => y.id !== x.id); render(); toast('Momento borrado'); })(m);
    $('#fMm').onsubmit = async (e) => {
      e.preventDefault(); const b = e.submitter; b.disabled = true; b.textContent = 'Guardando…';
      try {
        const o = { title: $('#mmT').value.trim().slice(0, 80), day: $('#mmD').value, note: $('#mmN').value.trim().slice(0, 600) || null, place_id: $('#mmP').value || null };
        const file = $('#mmF').files[0], old = x?.photo_path;
        if (file) { const blob = await compress(file, api.mode === 'demo' ? 700 : 1600, api.mode === 'demo' ? 0.7 : 0.82); o.photo_path = await api.upload(`moments/${rnd()}.jpg`, blob); }
        else if ($('#mmX')?.checked) o.photo_path = null;
        if (x) { await api.update('moments', { id: x.id }, o); if (old && o.photo_path !== undefined && o.photo_path !== old) api.removeFile(old).catch(() => {}); Object.assign(x, o); }
        else S.moments.push(await api.insert('moments', o));
        await loadUrls(); closeModal(); render();
      } catch (err) { b.disabled = false; b.textContent = 'Guardar'; toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

/* ---------- nuestros sitios (mapa) ---------- */
let LF = null;
function leaflet() {
  if (LF) return LF;
  LF = new Promise((res, rej) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'js/vendor/leaflet/leaflet.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = 'js/vendor/leaflet/leaflet.js'; s.onload = () => res(window.L); s.onerror = () => { LF = null; rej(new Error('No se ha podido cargar el mapa')); }; document.head.appendChild(s);
  });
  return LF;
}
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_OPTS = { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' };
const pinIcon = (L, kind = 'city') => kind === 'spot'
  ? L.divIcon({ className: 'pin spot', html: '<span></span>', iconSize: [20, 24], iconAnchor: [10, 22], popupAnchor: [0, -20] })
  : L.divIcon({ className: 'pin', html: '<span></span>', iconSize: [26, 30], iconAnchor: [13, 28], popupAnchor: [0, -26] });
const kindOf = (p) => (p.kind === 'spot' ? 'spot' : 'city');
const placeCount = () => { const c = S.places.filter((p) => kindOf(p) === 'city').length, sp = S.places.length - c; return [c ? plural(c, 'ciudad', 'ciudades') : '', sp ? plural(sp, 'sitio', 'sitios') : ''].filter(Boolean).join(' · ') || 'Ninguno aún'; };
const CITY_TYPES = ['city', 'town', 'village', 'municipality', 'hamlet', 'county', 'state', 'province', 'region', 'country', 'island', 'archipelago'];
const cityName = (j) => { const a = j.address || {}; return a.city || a.town || a.village || a.municipality || a.county || j.name || ''; };
const LEGEND = '<div class="legend"><span><i class="dot"></i>Ciudades</span><span><i class="dot spot"></i>Sitios concretos</span></div>';
function staticMap(el, places) {
  leaflet().then((L) => {
    if (!el.isConnected) return;
    const map = L.map(el, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, tap: false });
    map.attributionControl.setPrefix(false); L.tileLayer(TILES, TILE_OPTS).addTo(map);
    const pts = places.map((p) => [p.lat, p.lng]);
    for (const p of places) L.marker([p.lat, p.lng], { icon: pinIcon(L, kindOf(p)), interactive: false, keyboard: false }).addTo(map);
    if (pts.length > 1) map.fitBounds(pts, { padding: [24, 24], maxZoom: 11 }); else map.setView(pts[0] || HOME, pts.length ? 10 : 5);
    setTimeout(() => map.invalidateSize(), 80);
  }).catch(() => {});
}
const HOME = [42.3439, -3.6969];
function vSitios() {
  return `<section class="card"><div class="row" style="justify-content:space-between"><h2>Nuestros sitios</h2><span class="small mute b">${esc(placeCount())}</span></div>
    <div class="mapmini" data-act="mapOpen" role="button" tabindex="0" aria-label="Abrir el mapa de vuestros sitios"><div id="miniMapSlot"></div><span class="mapcta">${S.places.length ? 'Abrir el mapa' : 'Añadir el primer sitio'}</span></div></section>`;
}
let mini = null, miniBusy = false;
const placesSig = () => JSON.stringify(S.places.map((p) => [p.id, p.lat, p.lng, p.kind]));
function drawMini() {
  const L = window.L; mini.layer.clearLayers();
  const pts = S.places.map((p) => [p.lat, p.lng]);
  for (const p of S.places) L.marker([p.lat, p.lng], { icon: pinIcon(L, kindOf(p)), interactive: false, keyboard: false }).addTo(mini.layer);
  if (pts.length > 1) mini.map.fitBounds(pts, { padding: [26, 26], maxZoom: 12 }); else mini.map.setView(pts[0] || HOME, pts.length ? 12 : 5);
  mini.sig = placesSig();
}
async function mountMiniMap() {
  const slot = $('#miniMapSlot'); if (!slot) return;
  if (mini) { slot.appendChild(mini.el); mini.map.invalidateSize(); if (mini.sig !== placesSig()) drawMini(); return; }
  if (miniBusy) return; miniBusy = true;
  try {
    const L = await leaflet(); const s2 = $('#miniMapSlot'); if (!s2) return;
    const el = document.createElement('div'); el.className = 'minimap'; s2.appendChild(el);
    const map = L.map(el, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, tap: false });
    map.attributionControl.setPrefix(false);
    L.tileLayer(TILES, TILE_OPTS).addTo(map);
    mini = { el, map, layer: L.layerGroup().addTo(map), sig: '' }; drawMini();
  } catch {} finally { miniBusy = false; }
}
async function openMap(focusId) {
  const item = (p) => `<div class="item"><button class="tx" style="flex:1;min-width:0;text-align:left;font:inherit;color:inherit;background:none;border:0;padding:0;min-height:0" data-fly="${esc(p.id)}"><b><i class="dot${kindOf(p) === 'spot' ? ' spot' : ''}"></i>${esc(p.name)}</b><div class="small mute b">${p.day ? esc(shortDate(p.day)) : 'Sin fecha'}${p.note ? ' · ' + esc(p.note) : ''}</div></button><button class="btn2 sq" data-act="placeEdit" data-id="${esc(p.id)}" aria-label="Editar ${esc(p.name)}">✎</button></div>`;
  const byDate = (a, b) => (b.day || '').localeCompare(a.day || '') || a.name.localeCompare(b.name);
  const cities = S.places.filter((p) => kindOf(p) === 'city').sort(byDate), spots = S.places.filter((p) => kindOf(p) === 'spot').sort(byDate);
  openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">Nuestros sitios</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div>
    <form id="mS" data-nofocus class="row" style="flex-wrap:nowrap;margin:10px 0 6px"><input class="f" id="mq" placeholder="Busca una ciudad o un sitio" style="flex:1;margin:0" enterkeyhint="search"><button class="btn2">Buscar</button></form>
    <div id="mRes" class="stack"></div>
    <div id="bigMap" class="bigmap"></div>
    <div class="row" style="justify-content:space-between;margin-top:8px">${LEGEND}<button class="btn2" type="button" id="mGeo">📍 Estoy aquí</button></div>
    <p class="small mute b" style="margin:4px 0 0">Toca el mapa para marcar una ciudad (o un sitio concreto).</p>
    <h3 class="bzh">Ciudades · ${cities.length}</h3><div class="stack">${cities.map(item).join('') || '<p class="small mute">Busca una ciudad o toca el mapa.</p>'}</div>
    ${spots.length ? `<h3 class="bzh">Sitios concretos · ${spots.length}</h3><div class="stack">${spots.map(item).join('')}</div>` : ''}`, async (m) => {
    let L; try { L = await leaflet(); } catch (err) { $('#bigMap').innerHTML = `<p class="small mute" style="padding:12px">${esc(err.message)}</p>`; return; }
    if (!$('#bigMap')) return;
    const map = L.map('bigMap', { zoomControl: true }); map.attributionControl.setPrefix(false);
    L.tileLayer(TILES, TILE_OPTS).addTo(map);
    const mk = {};
    for (const p of S.places) mk[p.id] = L.marker([p.lat, p.lng], { icon: pinIcon(L, kindOf(p)), title: p.name, zIndexOffset: kindOf(p) === 'city' ? 100 : 0 }).addTo(map)
      .bindPopup(`<b>${esc(p.name)}</b> <span class="small">${kindOf(p) === 'city' ? 'ciudad' : 'sitio'}</span>${p.day ? `<br><span class="small">${esc(shortDate(p.day))}</span>` : ''}${p.note ? `<br><span class="small">${esc(p.note)}</span>` : ''}<br><button class="lnk small" data-act="placeEdit" data-id="${esc(p.id)}">Editar</button>`);
    const pts = S.places.map((p) => [p.lat, p.lng]);
    const f = focusId && S.places.find((p) => p.id === focusId);
    if (f) { map.setView([f.lat, f.lng], kindOf(f) === 'city' ? 11 : 15); mk[f.id].openPopup(); } else if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30], maxZoom: 12 }); else map.setView(pts[0] || HOME, pts.length ? 11 : 6);
    setTimeout(() => map.invalidateSize(), 60);
    map.on('click', (e) => placeForm({ lat: e.latlng.lat, lng: e.latlng.lng, guess: true }));
    m.querySelectorAll('[data-fly]').forEach((b) => { b.onclick = () => { const p = S.places.find((x) => x.id === b.dataset.fly); if (!p) return; map.setView([p.lat, p.lng], kindOf(p) === 'city' ? 11 : 15); mk[p.id].openPopup(); $('#bigMap').scrollIntoView({ block: 'center', behavior: 'smooth' }); }; });
    $('#mS').onsubmit = async (e) => {
      e.preventDefault(); const q = $('#mq').value.trim(); if (!q) return;
      $('#mRes').innerHTML = '<p class="small mute">Buscando…</p>';
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=es&q=${encodeURIComponent(q)}`).then((x) => x.json());
        const kindR = (x) => (CITY_TYPES.includes(x.addresstype) || x.type === 'administrative' ? 'city' : 'spot');
        $('#mRes').innerHTML = r.length ? r.map((x, i) => `<button type="button" class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-r="${i}"><div class="tx"><b><i class="dot${kindR(x) === 'spot' ? ' spot' : ''}"></i>${esc(x.name || x.display_name.split(',')[0])}</b><div class="small mute">${esc(x.display_name)}</div></div></button>`).join('') : '<p class="small mute">No he encontrado ese sitio.</p>';
        $('#mRes').querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { const x = r[Number(b.dataset.r)]; placeForm({ name: (x.name || x.display_name.split(',')[0]).slice(0, 80), lat: Number(x.lat), lng: Number(x.lon), kind: kindR(x) }); }; });
      } catch { $('#mRes').innerHTML = '<p class="small mute">No se ha podido buscar ahora mismo.</p>'; }
    };
    $('#mGeo').onclick = () => {
      if (!navigator.geolocation) return toast('Este dispositivo no da la ubicación');
      navigator.geolocation.getCurrentPosition((pos) => placeForm({ lat: pos.coords.latitude, lng: pos.coords.longitude, guess: true }), () => toast('No se ha podido saber dónde estás'), { enableHighAccuracy: true, timeout: 10000 });
    };
  });
}
function placeForm(p) {
  const x = p.id ? p : null;
  let kind = x ? kindOf(x) : (p.kind || 'city'), touched = !!p.name, sugg = null;
  openModal(`<form id="fP"><h2>${x ? 'Editar' : 'Marcar en el mapa'}</h2>
    ${optsHtml('pK', [['city', 'Ciudad'], ['spot', 'Sitio concreto']], kind)}
    <label class="f" for="pN">Nombre</label><input class="f" id="pN" maxlength="80" required value="${esc(p.name || '')}" placeholder="${p.guess ? 'Buscando el nombre…' : 'Ponle nombre'}">
    <label class="f" for="pD">¿Cuándo fuisteis? (opcional)</label><input class="f" id="pD" type="date" value="${esc(x ? (p.day || '') : dayStr(today()))}">
    <label class="f" for="pNo">Nota (opcional)</label><input class="f" id="pNo" maxlength="300" value="${esc(p.note || '')}" placeholder="Primer viaje juntos, donde nos dimos el primer beso…">
    <div class="foot">${x ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" id="pBack">Volver al mapa</button><button class="btn">Guardar</button></div></form>`, (m) => {
    bindOpts(m);
    const fill = () => { const i = $('#pN'); if (!i || touched || !sugg) return; i.value = (kind === 'city' ? sugg.city : sugg.spot) || sugg.city || sugg.spot || ''; };
    $('#pK').addEventListener('click', () => { kind = optsVal('pK'); fill(); });
    $('#pN').addEventListener('input', () => { touched = true; });
    $('#pBack').onclick = () => openMap(x?.id);
    if (p.guess) {
      const rev = (z) => fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=${z}&accept-language=es&lat=${p.lat}&lon=${p.lng}`).then((r) => r.json());
      Promise.all([rev(10), rev(17)]).then(([c, sp]) => {
        sugg = { city: cityName(c).slice(0, 80), spot: String(sp.name || sp.address?.road || '').slice(0, 80), clat: Number(c.lat), clng: Number(c.lon) };
        fill(); const i = $('#pN'); if (i) i.placeholder = 'Ponle nombre';
      }).catch(() => { const i = $('#pN'); if (i) i.placeholder = 'Ponle nombre'; });
    }
    dangerBtn(async () => { await api.remove('places', { id: x.id }); S.places = S.places.filter((y) => y.id !== x.id); render(); toast('Borrado del mapa'); openMap(); })(m);
    $('#fP').onsubmit = async (e) => {
      e.preventDefault();
      const o = { name: $('#pN').value.trim().slice(0, 80), kind, day: $('#pD').value || null, note: $('#pNo').value.trim().slice(0, 300) || null, lat: p.lat, lng: p.lng };
      // Una ciudad marcada tocando el mapa se coloca en su centro
      if (!x && p.guess && kind === 'city' && sugg && isFinite(sugg.clat) && isFinite(sugg.clng)) { o.lat = sugg.clat; o.lng = sugg.clng; }
      if (!o.name) return;
      try { let id = x?.id; if (x) { await api.update('places', { id: x.id }, o); Object.assign(x, o); } else { const row = await api.insert('places', o); S.places.push(row); id = row.id; } render(); openMap(id); } catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

/* ================= CHAT ================= */
const hhmm = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function unreadChat() {
  if (!me || !S.messages) return 0;
  const seen = LS.get('duo.chatSeen', '');
  return S.messages.filter((m) => m.from_id !== me.id && m.created_at > seen).length;
}
function markChatSeen() {
  const last = S.messages.reduce((a, m) => (m.created_at > a ? m.created_at : a), '');
  if (last && last > LS.get('duo.chatSeen', '')) LS.set('duo.chatSeen', last);
}
const snip = (m) => m.kind === 'reaction' ? '❤️ Reacción a una foto' : String(m.body || '').replace(/\s+/g, ' ').slice(0, 70) + (String(m.body || '').length > 70 ? '…' : '');
const quoteOf = (m) => { if (!m.reply_to) return ''; const o = S.messages.find((x) => x.id === m.reply_to); return `<button class="quote" data-act="jumpMsg" data-id="${esc(m.reply_to)}" style="--qc:${o ? colorOf(o.from_id) : 'var(--mute)'}"><b>${o ? (o.from_id === me.id ? 'Tú' : esc(nameOf(o.from_id))) : 'Mensaje'}</b>${o ? esc(snip(o)) : 'Ya no está'}</button>`; };
const bubbles = (ms, reply = false) => ms.map((m) => {
  const b = bubble(m); if (!reply) return b;
  return `<div class="chrow ${m.from_id === me.id ? 'me' : 'them'}" id="m-${esc(m.id)}" data-mid="${esc(m.id)}">${b}<button class="replyb" data-act="replyTo" data-id="${esc(m.id)}" aria-label="Responder" title="Responder"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/></svg></button></div>`;
}).join('');
const bubble = (m) => {
  const who = m.from_id === me.id ? '' : `<b class="small" style="display:block;color:${colorOf(m.from_id)}">${esc(nameOf(m.from_id))}</b>`;
  if (m.kind === 'reaction') {
    const p = S.daily_photos.find((x) => x.id === m.photo_id), u = p && urls[p.path], other = p && p.day !== m.day ? ` del ${sd(strDn(p.day))}` : '';
    const head = m.from_id === me.id ? `❤️ Reaccionaste a ${p && p.user_id !== me.id ? 'la foto de ' + esc(nameOf(p.user_id)) : 'una foto'}${other}` : `❤️ Ha reaccionado a ${p && p.user_id === me.id ? 'tu foto' : 'una foto'}${other}`;
    return `<div class="msg rx ${m.from_id === me.id ? 'me' : 'them'}">${who}<span class="small b" style="opacity:.85;display:block">${head}</span>${u ? `<button class="rxthumb" data-act="zoomPhoto" data-path="${esc(p.path)}" data-id="${esc(p.id)}" data-cap="${esc(nameOf(p.user_id) + ' · ' + sd(strDn(p.day)))}" aria-label="Ver la foto"><img src="${esc(u)}" alt="" loading="lazy"></button>` : ''}${m.body && m.body !== '❤️' ? esc(m.body) : ''}<time>${hhmm(m.created_at)}</time></div>`;
  }
  return `<div class="msg ${m.from_id === me.id ? 'me' : 'them'}">${who}${quoteOf(m)}${esc(m.body)}<time>${hhmm(m.created_at)}</time></div>`;
};
function vChat() {
  const ts = dayStr(today());
  const ms = S.messages.filter((m) => m.day === ts).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return `<section class="card">
    <div class="row" style="justify-content:space-between"><h2>Chat de hoy</h2><span class="small mute b">Mañana empieza en blanco</span></div>
    <div class="chat" id="chatList" aria-live="polite">${ms.length ? bubbles(ms, true) : `<p class="empty" style="padding:24px 8px">Aún no os habéis escrito hoy. Lo que escribáis se guardará esta noche en Recuerdos.</p>`}</div>
    ${(() => { const r = ui.replyTo && S.messages.find((x) => x.id === ui.replyTo); return r ? `<div class="replybar" style="--qc:${colorOf(r.from_id)}"><div><b>Respondiendo a ${r.from_id === me.id ? 'ti' : esc(nameOf(r.from_id))}</b><span>${esc(snip(r))}</span></div><button type="button" data-act="replyCancel" aria-label="Cancelar respuesta">✕</button></div>` : ''; })()}
    <form class="composer" id="chatForm"><label for="chatInput" class="sr" style="position:absolute;left:-9999px">Mensaje</label><textarea id="chatInput" rows="1" maxlength="2000" placeholder="Escribe un mensaje…"></textarea><button class="btn" style="min-height:46px" aria-label="Enviar">Enviar</button></form>
  </section>`;
}
function bindChat() {
  const f = $('#chatForm'), ta = $('#chatInput'); if (!f || f.dataset.bound) return; f.dataset.bound = '1';
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
  ta.addEventListener('input', grow); grow();
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !isTouch()) { e.preventDefault(); f.requestSubmit(); } });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const body = ta.value.trim(); if (!body) return;
    ta.value = ''; grow();
    const reply_to = ui.replyTo || null; ui.replyTo = null;
    try { const row = await api.insert('messages', { body: body.slice(0, 2000), ...(reply_to ? { reply_to } : {}) }); if (!S.messages.some((m) => m.id === row.id)) S.messages.unshift(row); render(); const l = $('#chatList'); if (l) l.scrollTop = l.scrollHeight; $('#chatInput')?.focus(); }
    catch (err) { ta.value = body; ui.replyTo = reply_to; render(); toast('No se ha podido enviar: ' + err.message); }
  };
  // Deslizar un mensaje hacia la derecha para responder (como en WhatsApp)
  const list = $('#chatList'); let sx = 0, sy = 0, row = null;
  if (list) {
    list.addEventListener('touchstart', (e) => { row = e.target.closest('.chrow'); sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    list.addEventListener('touchmove', (e) => { if (!row) return; const dx = e.touches[0].clientX - sx, dy = Math.abs(e.touches[0].clientY - sy); if (dy > 30) { row.style.transform = ''; row = null; return; } if (dx > 0) row.style.transform = `translateX(${Math.min(dx, 70)}px)`; }, { passive: true });
    list.addEventListener('touchend', (e) => { if (!row) return; const dx = e.changedTouches[0].clientX - sx, id = row.dataset.mid; row.style.transform = ''; row = null; if (dx > 60) ACTIONS.replyTo(id); }, { passive: true });
  }
}


/* ================= REACCIONES A LA FOTO DEL DÍA ================= */
const reactsOf = (pid) => S.messages.filter((m) => m.kind === 'reaction' && m.photo_id === pid).sort((a, b) => a.created_at.localeCompare(b.created_at));
function rxLine(mine, theirs, pName) {
  const toMe = reactsOf(mine.id).filter((m) => m.from_id !== me.id).slice(-1)[0], fromMe = reactsOf(theirs.id).filter((m) => m.from_id === me.id).slice(-1)[0];
  return `<div class="rxline">${toMe ? `<span class="small b">❤️ ${esc(pName)}${toMe.body !== '❤️' ? ': «' + esc(toMe.body) + '»' : ' ha reaccionado a tu foto'}</span>` : ''}<button class="btn2" style="min-height:40px;padding:0 14px" data-act="react" data-id="${esc(theirs.id)}">${fromMe ? '❤️ Reaccionaste · otra' : `❤️ Reaccionar a la de ${esc(pName)}`}</button></div>`;
}
function openPhoto(id, path, cap, focus) {
  const u = urls[path];
  const p = S.daily_photos.find((x) => x.id === id), list = id ? reactsOf(id) : [];
  if (!u && !p) return;
  const canReact = p && p.user_id !== me.id;
  openModal(`${u ? `<img src="${esc(u)}" alt="${esc(cap)}" style="display:block;width:100%;max-height:${canReact ? 60 : 74}dvh;object-fit:contain;border-radius:14px;background:#000">` : `<div class="ph" style="background:${colorOf(p.user_id)};color:#fff;aspect-ratio:4/3">Foto</div>`}
    <div class="row" style="justify-content:space-between;margin-top:10px"><span class="b">${esc(cap)}</span>${list.length ? `<span class="small b mute">❤️ ${list.length}</span>` : ''}</div>
    ${list.length ? `<div class="stack" style="margin-top:8px;gap:4px">${list.map((m) => `<div class="small"><b style="color:${colorOf(m.from_id)}">${m.from_id === me.id ? 'Tú' : esc(nameOf(m.from_id))}</b> ❤️ ${m.body !== '❤️' ? '«' + esc(m.body) + '»' : ''} <span class="mute">${hhmm(m.created_at)}</span></div>`).join('')}</div>` : ''}
    ${canReact ? `<form id="rxF" class="row" style="flex-wrap:nowrap;margin-top:12px"><button type="button" class="heartq" id="rxQ" aria-label="Mandar solo un corazón">❤️</button><input class="f" id="rxT" maxlength="300" placeholder="Escríbele algo (opcional)" style="flex:1;margin:0"><button class="btn">Enviar</button></form><p class="small mute" style="margin:6px 0 0">Saldrá en el chat de hoy como reacción a su foto.</p>` : ''}
    <div class="foot"><button class="btn2" data-close>Cerrar</button></div>`, () => {
    if (!canReact) return;
    const send = async (txt) => {
      try {
        const row = await api.insert('messages', { body: (txt || '❤️').slice(0, 300), kind: 'reaction', photo_id: p.id });
        if (!S.messages.some((m) => m.id === row.id)) S.messages.unshift(row);
        closeModal(); render(); toast('Reacción enviada ❤️');
      } catch (err) { toast('No se ha podido enviar: ' + err.message); }
    };
    $('#rxQ').onclick = (e) => { e.currentTarget.classList.add('pop'); send(''); };
    $('#rxF').onsubmit = (e) => { e.preventDefault(); send($('#rxT').value.trim()); };
    if (focus && !isTouch()) setTimeout(() => $('#rxT')?.focus(), 50);
  });
}

/* ================= RECOMENDACIONES ================= */
const REC_KINDS = [['libro', '📚', 'Libro'], ['serie', '📺', 'Serie'], ['peli', '🎬', 'Peli'], ['musica', '🎵', 'Música'], ['podcast', '🎙️', 'Podcast'], ['video', '▶️', 'Vídeo'], ['juego', '🎮', 'Juego'], ['sitio', '📍', 'Sitio'], ['receta', '🍳', 'Receta'], ['otro', '✨', 'Otro']];
const recKind = (k) => REC_KINDS.find((x) => x[0] === k) || REC_KINDS[REC_KINDS.length - 1];
const REC_ST = [['pendiente', 'Pendiente'], ['empezado', 'Empezado'], ['terminado', 'Terminado']];
const safeLink = (u) => (/^https?:\/\//i.test(u || '') ? u : null);
function vRecos() {
  const forMe = S.recs.filter((r) => r.to_id === me.id), mine = S.recs.filter((r) => r.from_id === me.id);
  const base = ui.recs === 'para' ? forMe : mine;
  const kinds = REC_KINDS.filter(([k]) => base.some((r) => r.kind === k));
  const order = { empezado: 0, pendiente: 1, terminado: 2 };
  const list = base.filter((r) => ui.recKind === 'all' || r.kind === ui.recKind).sort((a, b) => (order[a.status] - order[b.status]) || b.created_at.localeCompare(a.created_at));
  const pend = forMe.filter((r) => r.status !== 'terminado').length;
  return `<div class="top"><div><h1>Recomendaciones</h1><p class="mute b" style="margin:2px 0 0">Libros, series, música… con notas de lo que importa.</p></div>${partner ? '<button class="btn" data-act="recNew">＋ Recomendar</button>' : ''}</div>
  <div class="seg" role="group" aria-label="Qué ver"><button data-act="recsTab" data-v="para" aria-pressed="${ui.recs === 'para'}">Para mí${pend ? ' · ' + pend : ''}</button><button data-act="recsTab" data-v="mias" aria-pressed="${ui.recs === 'mias'}">Las mías</button></div>
  ${kinds.length > 1 ? `<div class="chips" style="margin:-4px 0 12px"><button class="chip" data-act="recKind" data-v="all" aria-pressed="${ui.recKind === 'all'}">Todo</button>${kinds.map(([k, e, l]) => `<button class="chip" data-act="recKind" data-v="${k}" aria-pressed="${ui.recKind === k}">${e} ${l}</button>`).join('')}</div>` : ''}
  <div class="grid">${list.length ? list.map(recCard).join('') : `<div class="empty card">${ui.recs === 'para' ? `Cuando ${esc(partner ? partner.name : 'tu pareja')} te recomiende algo, aparecerá aquí.` : 'Recomiéndale un libro, una serie, una canción… y apunta los capítulos o momentos exactos.'}</div>`}</div>`;
}
function recCard(r) {
  const [, e, l] = recKind(r.kind), forMe = r.to_id === me.id, link = safeLink(r.link);
  const stars = (n, act) => [1, 2, 3, 4, 5].map((i) => act ? `<button class="star${(n || 0) >= i ? ' on' : ''}" data-act="recRate" data-id="${esc(r.id)}" data-v="${i}" aria-label="${i} estrellas">★</button>` : `<span class="star${(n || 0) >= i ? ' on' : ''}">★</span>`).join('');
  return `<section class="card rec st-${r.status}">
    <div class="row" style="flex-wrap:nowrap;align-items:flex-start;gap:12px">${r.image ? `<img class="cov" src="${esc(r.image)}" alt="" loading="lazy">` : `<span class="cov emo" aria-hidden="true">${e}</span>`}
      <div style="flex:1;min-width:0"><div class="small b mute">${e} ${l} · ${forMe ? 'De ' + esc(nameOf(r.from_id)) : 'Para ' + esc(nameOf(r.to_id))} · ${esc(sd(dn(r.created_at)))}</div>
        <h2 style="margin:2px 0 0">${esc(r.title)}</h2>${r.creator ? `<div class="small b mute">${esc(r.creator)}</div>` : ''}
        ${link ? `<a class="small b" style="color:var(--wineInk)" href="${esc(link)}" target="_blank" rel="noopener">Abrir enlace ↗</a>` : ''}</div>
      ${forMe ? '' : `<button class="btn2 sq" data-act="recEdit" data-id="${esc(r.id)}" aria-label="Editar">✎</button>`}</div>
    ${r.note ? `<div class="recnote">📌 ${esc(r.note)}</div>` : ''}
    ${forMe ? `<div class="seg" style="margin:12px 0 0" role="group" aria-label="Estado">${REC_ST.map(([k, t]) => `<button data-act="recStatus" data-id="${esc(r.id)}" data-v="${k}" aria-pressed="${r.status === k}">${t}</button>`).join('')}</div>`
      : `<p class="small b" style="margin:10px 0 0">${r.status === 'terminado' ? '✅ Terminado' : r.status === 'empezado' ? '📖 Lo ha empezado' : '⏳ Aún pendiente'}</p>`}
    ${forMe || r.rating ? `<div class="row" style="justify-content:space-between;margin-top:8px"><div class="stars">${stars(r.rating, forMe)}</div>${forMe ? `<button class="lnk small" data-act="recReply" data-id="${esc(r.id)}">${r.reply ? 'Cambiar comentario' : '¿Qué te ha parecido?'}</button>` : ''}</div>` : ''}
    ${r.reply ? `<p class="small" style="margin:8px 0 0"><b style="color:${colorOf(r.to_id)}">${forMe ? 'Tú' : esc(nameOf(r.to_id))}:</b> «${esc(r.reply)}»</p>` : ''}
  </section>`;
}
function recReplyForm(r) {
  if (!r) return;
  openModal(`<form id="fRr"><h2>¿Qué te ha parecido «${esc(r.title)}»?</h2><textarea class="f" id="rrT" rows="4" maxlength="1000" placeholder="Lo que más te gustó, el capítulo que te encantó…">${esc(r.reply || '')}</textarea>
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`, () => {
    $('#fRr').onsubmit = async (e) => { e.preventDefault(); const reply = $('#rrT').value.trim().slice(0, 1000) || null; try { await api.update('recs', { id: r.id }, { reply, updated_at: new Date().toISOString() }); r.reply = reply; closeModal(); render(); toast(`${nameOf(r.from_id)} lo verá`); } catch (err) { toast(err.message); } };
  });
}
function recForm(r) {
  if (!partner) return;
  let kind = r?.kind || 'libro', image = r?.image || null;
  openModal(`<form id="fRec"><h2>${r ? 'Editar recomendación' : `Recomendar a ${esc(partner.name)}`}</h2>
    <div class="chips" id="rK" style="margin:8px 0 4px">${REC_KINDS.map(([k, e, l]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${kind === k}">${e} ${l}</button>`).join('')}</div>
    <label class="f" for="rT">Título</label><div class="row" style="flex-wrap:nowrap"><input class="f" id="rT" maxlength="160" required value="${esc(r?.title || '')}" placeholder="El nombre del libro, la serie…" style="flex:1;margin:0"><button type="button" class="btn2" id="rS">Buscar</button></div>
    <div id="rRes" class="stack" style="margin-top:6px"></div>
    <label class="f" for="rC">Autor, artista o creador (opcional)</label><input class="f" id="rC" maxlength="120" value="${esc(r?.creator || '')}">
    <label class="f" for="rN">Notas: capítulos exactos, minutos, por qué…</label><textarea class="f" id="rN" rows="3" maxlength="1000" placeholder="Lee sobre todo los capítulos 3 y 7 · la escena del minuto 42 · empieza por la temporada 2…">${esc(r?.note || '')}</textarea>
    <label class="f" for="rL">Enlace (opcional)</label><input class="f" id="rL" inputmode="url" maxlength="500" value="${esc(r?.link || '')}" placeholder="https://…">
    <div class="foot">${r ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">${r ? 'Guardar' : 'Recomendar'}</button></div></form>`, (m) => {
    m.querySelectorAll('#rK [data-k]').forEach((b) => { b.onclick = () => { kind = b.dataset.k; m.querySelectorAll('#rK [data-k]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('#rS').hidden = !['libro'].includes(kind); }; });
    $('#rS').hidden = kind !== 'libro';
    $('#rS').onclick = async () => {
      const q = $('#rT').value.trim(); if (!q) return; $('#rRes').innerHTML = '<p class="small mute">Buscando…</p>';
      try {
        const j = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=6&fields=title,author_name,cover_i,first_publish_year,key&lang=es`).then((x) => x.json());
        const docs = j.docs || [];
        $('#rRes').innerHTML = docs.length ? docs.map((d, i) => `<button type="button" class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-r="${i}">${d.cover_i ? `<img src="https://covers.openlibrary.org/b/id/${d.cover_i}-S.jpg" alt="" style="width:32px;height:46px;object-fit:cover;border-radius:4px">` : '<span style="font-size:24px">📚</span>'}<div class="tx"><b>${esc(d.title)}</b><div class="small mute">${esc((d.author_name || []).slice(0, 2).join(', '))}${d.first_publish_year ? ' · ' + d.first_publish_year : ''}</div></div></button>`).join('') : '<p class="small mute">No lo encuentro; escríbelo a mano.</p>';
        $('#rRes').querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { const d = docs[Number(b.dataset.r)]; $('#rT').value = d.title.slice(0, 160); $('#rC').value = (d.author_name || []).slice(0, 2).join(', ').slice(0, 120); image = d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null; if (!$('#rL').value && d.key) $('#rL').value = 'https://openlibrary.org' + d.key; $('#rRes').innerHTML = ''; }; });
      } catch { $('#rRes').innerHTML = '<p class="small mute">No se ha podido buscar ahora.</p>'; }
    };
    dangerBtn(async () => { await api.remove('recs', { id: r.id }); S.recs = S.recs.filter((x) => x.id !== r.id); render(); toast('Recomendación borrada'); })(m);
    $('#fRec').onsubmit = async (e) => {
      e.preventDefault();
      const o = { kind, title: $('#rT').value.trim().slice(0, 160), creator: $('#rC').value.trim().slice(0, 120) || null, note: $('#rN').value.trim().slice(0, 1000) || null, link: safeLink($('#rL').value.trim()) ? $('#rL').value.trim().slice(0, 500) : null, image: kind === 'libro' || r ? image : null, updated_at: new Date().toISOString() };
      if (!o.title) return;
      try { if (r) { await api.update('recs', { id: r.id }, o); Object.assign(r, o); } else { S.recs.unshift(await api.insert('recs', { ...o, to_id: partner.id })); ui.recs = 'mias'; } closeModal(); if (view !== 'recos') location.hash = '#recos'; render(); toast(r ? 'Guardado' : `Recomendado a ${partner.name}`); }
      catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

/* ================= RECUENTO ================= */
const evDay = (e) => dn(e.at);
function vRecuento() {
  if (ui.counter && S.counters.some((c) => c.id === ui.counter)) return vCounter(S.counters.find((c) => c.id === ui.counter));
  const t = today(), d = dDate(t), m0 = dn(new Date(d.getFullYear(), d.getMonth(), 1, 12));
  const people = S.members;
  const list = S.counters.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  return `<div class="top"><div><h1>Recuento</h1><p>Cuántas veces hace cada uno cada cosa</p></div><button class="btn round" data-act="cnew" aria-label="Añadir algo que contar">+</button></div>
  <div class="stack">${list.length ? list.map((c) => {
    const ev = S.counter_events.filter((e) => e.counter_id === c.id);
    const month = (uid) => ev.filter((e) => e.user_id === uid && evDay(e) >= m0).length;
    const todayN = (uid) => ev.filter((e) => e.user_id === uid && evDay(e) === t).length;
    return `<article class="cnt">
      <div class="row" style="flex-wrap:nowrap"><h3>${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.title)}</h3><button class="more" data-act="cedit" data-id="${esc(c.id)}" aria-label="Editar ${esc(c.title)}">···</button></div>
      <div class="pp">${people.map((p) => `<div class="pbox" style="--c:${p.color}">
        <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b class="small">${esc(p.name)}</b><span class="small mute b">${month(p.id)} este mes</span></div>
        <div class="row" style="justify-content:space-between;flex-wrap:nowrap;margin-top:6px"><div><div class="n">${todayN(p.id)}</div><div class="small mute b">hoy</div></div>
          <div class="row" style="flex-wrap:nowrap;gap:6px"><button class="btn2" data-act="cminus" data-id="${esc(c.id)}" data-v="${esc(p.id)}" aria-label="Quitar uno de hoy a ${esc(p.name)}">−</button><button class="plus" style="--c:${p.color}" data-act="cplus" data-id="${esc(c.id)}" data-v="${esc(p.id)}" aria-label="Sumar uno a ${esc(p.name)}">+</button></div></div>
      </div>`).join('')}</div>
      <button class="btn2 btn-wide" style="margin-top:10px" data-act="copen" data-id="${esc(c.id)}">Ver calendario y gráfica</button>
    </article>`; }).join('')
    : `<div class="empty card">Añade lo que queráis contar: ir al baño, ducharse, ir al gimnasio, beber agua… y cada uno suma con un toque.<div class="presets" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px">${['Caca', 'Ducha', 'Gimnasio', 'Agua'].map((x) => `<button class="btn2" data-act="cpreset" data-v="${x}">${x}</button>`).join('')}</div></div>`}</div>`;
}
function vCounter(c) {
  const t = today(), base = dDate(t);
  const md = new Date(base.getFullYear(), base.getMonth() + ui.cMonth, 1, 12);
  const y = md.getFullYear(), mo = md.getMonth(), first = dn(md), nDays = new Date(y, mo + 1, 0).getDate(), last = first + nDays - 1;
  const people = S.members;
  const ev = S.counter_events.filter((e) => e.counter_id === c.id);
  const per = {}; for (const e of ev) { const k = evDay(e); if (k < first || k > last) continue; (per[k] = per[k] || {})[e.user_id] = ((per[k] || {})[e.user_id] || 0) + 1; }
  const tot = Object.fromEntries(people.map((p) => [p.id, ev.filter((e) => e.user_id === p.id && evDay(e) >= first && evDay(e) <= last).length]));
  const lead = (offset) => (dDate(first).getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < lead(); i++) cells.push('<div class="d out" aria-hidden="true"></div>');
  for (let k = first; k <= last; k++) {
    const dd = dDate(k), v = per[k] || {};
    cells.push(`<div class="d ${k === t ? 'today' : ''}" aria-label="${dd.getDate()} de ${MES[mo]}: ${people.map((p) => `${p.name} ${v[p.id] || 0}`).join(', ')}"><span>${dd.getDate()}</span>${people.map((p) => (v[p.id] ? `<span class="dot" style="--c:${p.color}">${v[p.id]}</span>` : '')).join('')}</div>`);
  }
  const maxDay = Math.max(1, ...Object.values(per).flatMap((v) => Object.values(v)));
  const bars = []; const labels = [];
  for (let k = first; k <= last; k++) {
    const v = per[k] || {}, dd = dDate(k).getDate();
    bars.push(`<div class="g" title="${dd}: ${people.map((p) => `${p.name} ${v[p.id] || 0}`).join(', ')}">${people.map((p) => `<i style="--c:${p.color};height:${((v[p.id] || 0) / maxDay * 100).toFixed(1)}%"></i>`).join('')}</div>`);
    labels.push(`<span>${dd === 1 || dd % 5 === 0 ? dd : ''}</span>`);
  }
  const sum = Object.values(tot).reduce((a, b) => a + b, 0);
  const [A, B] = people;
  const verdict = !sum ? 'Este mes aún no hay nada apuntado.' : people.length < 2 ? `${A.name}: ${tot[A.id]}` : tot[A.id] === tot[B.id] ? `Empate: ${tot[A.id]} a ${tot[B.id]}` : `${tot[A.id] > tot[B.id] ? A.name : B.name} va ganando: ${Math.max(tot[A.id], tot[B.id])} a ${Math.min(tot[A.id], tot[B.id])}`;
  const hist = [];
  for (let i = 0; i < 6; i++) {
    const hm = new Date(base.getFullYear(), base.getMonth() - i, 1, 12), f = dn(hm), l = f + new Date(hm.getFullYear(), hm.getMonth() + 1, 0).getDate() - 1;
    const vals = people.map((p) => ev.filter((e) => e.user_id === p.id && evDay(e) >= f && evDay(e) <= l).length);
    if (i > 0 && !vals.some(Boolean)) continue;
    const win = vals.length === 2 && vals[0] !== vals[1] ? people[vals[0] > vals[1] ? 0 : 1].name : vals.some(Boolean) ? 'Empate' : '—';
    hist.push(`<tr><td>${MES[hm.getMonth()]} ${hm.getFullYear() !== base.getFullYear() ? hm.getFullYear() : ''}</td>${vals.map((v) => `<td class="num">${v}</td>`).join('')}<td><b>${esc(win)}</b></td></tr>`);
  }
  return `<div class="top"><div><button class="btn2" style="min-height:36px;padding:0 12px;margin-bottom:8px" data-act="cback">‹ Recuento</button><h1>${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.title)}</h1></div>
    <div class="row"><button class="btn2 round" style="font-size:18px" data-act="cmonth" data-v="-1" aria-label="Mes anterior">‹</button><b style="min-width:8.5em;text-align:center;text-transform:capitalize">${MES[mo]} ${y}</b><button class="btn2 round" style="font-size:18px" data-act="cmonth" data-v="1" ${ui.cMonth >= 0 ? 'disabled' : ''} aria-label="Mes siguiente">›</button></div></div>
  <div class="grid">
    <section class="card"><h2>Calendario</h2>
      <div class="row small b" style="margin:6px 0 10px">${people.map((p) => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${p.color};margin-right:5px"></i>${esc(p.name)}</span>`).join('')}</div>
      <div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => `<div class="h">${x}</div>`).join('')}${cells.join('')}</div>
    </section>
    <section class="card"><h2>¿Quién ha hecho más?</h2>
      <p class="b" style="margin:6px 0 10px">${esc(verdict)}</p>
      ${sum && people.length === 2 ? `<div class="vs" role="img" aria-label="${esc(A.name)} ${tot[A.id]}, ${esc(B.name)} ${tot[B.id]}"><i style="--c:${A.color};width:${(tot[A.id] / sum * 100).toFixed(1)}%"></i><i style="--c:${B.color};width:${(tot[B.id] / sum * 100).toFixed(1)}%"></i></div>
        <div class="row small b" style="justify-content:space-between;margin-top:6px"><span>${esc(A.name)} · ${tot[A.id]}</span><span>${esc(B.name)} · ${tot[B.id]}</span></div>` : ''}
      <h2 style="margin-top:18px;font-size:16px">Por día</h2>
      <div class="bars" role="img" aria-label="Gráfica de barras por día de ${MES[mo]}">${bars.join('')}</div><div class="bx">${labels.join('')}</div>
      <h2 style="margin-top:18px;font-size:16px">Mes a mes</h2>
      <table class="hist"><thead><tr><th>Mes</th>${people.map((p) => `<th class="num">${esc(p.name)}</th>`).join('')}<th>Gana</th></tr></thead><tbody>${hist.join('')}</tbody></table>
    </section>
  </div>`;
}
function counterForm(c, preset) {
  openModal(`<form id="fC"><h2>${c ? 'Editar' : 'Algo que contar'}</h2>
    <label class="f" for="cT">¿Qué contamos?</label><input class="f" id="cT" maxlength="40" required value="${esc(c ? c.title : preset || '')}" placeholder="Caca, ducha, gimnasio…">
    <label class="f" for="cI">Icono (opcional: un emoji o símbolo)</label><input class="f" id="cI" maxlength="8" value="${esc(c?.icon || '')}" placeholder="Por ejemplo 🚿">
    <div class="foot">${c ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`,
  (m) => {
    dangerBtn(async () => { await api.remove('counters', { id: c.id }); S.counters = S.counters.filter((x) => x.id !== c.id); S.counter_events = S.counter_events.filter((e) => e.counter_id !== c.id); ui.counter = null; render(); toast('Borrado'); })(m);
    $('#fC').onsubmit = async (e) => { e.preventDefault(); const o = { title: $('#cT').value.trim().slice(0, 40), icon: $('#cI').value.trim().slice(0, 8) || null }; if (!o.title) return;
      try { if (c) { await api.update('counters', { id: c.id }, o); Object.assign(c, o); } else S.counters.push(await api.insert('counters', o)); closeModal(); render(); } catch (err) { toast('No se ha podido guardar: ' + err.message); } };
  });
}

/* ================= APARIENCIA (por dispositivo) ================= */
const ACCENTS = [['#7b1e2e', 'Granate'], ['#c83f72', 'Frambuesa'], ['#f2a0bd', 'Rosa pastel'], ['#9b7fd1', 'Lavanda'], ['#2c5d9e', 'Azul'], ['#4fb59a', 'Menta'], ['#f0a07a', 'Melocotón'], ['#2b2d42', 'Noche']];
const onColor = (hex) => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const L = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const lum = 0.2126 * L(r) + 0.7152 * L(g) + 0.0722 * L(b); return lum > 0.4 ? '#2b1118' : '#fff'; };
function applyLook() {
  const root = document.documentElement, acc = LS.get('duo.accent', null);
  if (acc && /^#[0-9a-f]{6}$/i.test(acc) && acc.toLowerCase() !== '#7b1e2e') { root.dataset.accent = '1'; root.style.setProperty('--wine', acc); root.style.setProperty('--onWine', onColor(acc)); }
  else { delete root.dataset.accent; root.style.removeProperty('--wine'); root.style.removeProperty('--onWine'); }
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = acc || '#7b1e2e';
  const bg = LS.get('duo.bg', null);
  if (bg) { root.style.setProperty('--bgimg', `url("${bg}")`); root.style.setProperty('--bgop', String(LS.get('duo.bgop', 0.35))); document.body.classList.add('has-bg'); }
  else { root.style.removeProperty('--bgimg'); document.body.classList.remove('has-bg'); }
}
applyLook();
async function pickBackground(file) {
  try {
    const blob = await compress(file, 1400, 0.75);
    const url = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
    try { localStorage.setItem('duo.bg', JSON.stringify(url)); } catch { return toast('La imagen es demasiado grande para guardarla en este dispositivo'); }
    applyLook(); toast('Fondo cambiado en este dispositivo');
  } catch (e) { toast('No se ha podido usar esa imagen: ' + e.message); }
}

/* ================= acciones ================= */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id, v = el.dataset.v;
  const act = ACTIONS[a]; if (!act) return;
  if (el.tagName === 'A' && a !== 'goCosas' && a !== 'goMusica') e.preventDefault();
  try { await act(id, v, el, e); } catch (err) { toast('No se ha podido guardar: ' + err.message); }
});
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'ideaForm') return;
  e.preventDefault(); const i = $('#ideaIn'), body = i.value.trim().slice(0, 200); if (!body) return;
  i.value = '';
  try { S.gift_ideas.push(await api.insert('gift_ideas', { body, user_id: me.id })); render(); const n = $('#ideaIn'); if (n) n.focus(); } catch (err) { i.value = body; toast(err.message); }
});
document.addEventListener('change', async (e) => {
  const bx = e.target.closest('[data-bought]');
  if (bx) {
    const r = S.wish_reservations.find((x) => x.wish_id === bx.dataset.bought); if (!r) return;
    const bought = bx.checked, patch = { bought, bought_at: bought ? new Date().toISOString() : null };
    try { await api.update('wish_reservations', { wish_id: r.wish_id, by: me.id }, patch); Object.assign(r, patch); render(); } catch (err) { bx.checked = !bought; toast(err.message); }
    return;
  }
  const ib = e.target.closest('[data-idea]');
  if (ib) {
    const x = S.gift_ideas.find((y) => y.id === ib.dataset.idea); if (!x) return;
    try { await api.update('gift_ideas', { id: x.id }, { done: ib.checked }); x.done = ib.checked; render(); } catch (err) { ib.checked = !ib.checked; toast(err.message); }
    return;
  }
  const inp = e.target.closest('[data-upload]'); if (!inp || !inp.files || !inp.files[0]) return;
  if (inp.dataset.upload === 'daily') { const f = inp.files[0]; inp.value = ''; await keepRaw(f); await openFilterEditor(f); }
});
const ACTIONS = {
  gNew: (id, v) => GA.gNew(v), gOpen: (id) => GA.gOpen(id), gBack: () => GA.gBack(), gMove: (id, v) => GA.gMove(id, v),
  gResign: (id) => GA.gResign(id), gDel: (id) => GA.gDel(id), gMini: (id, v) => GA.gMini(v),
  gBotPick: (id, v) => GA.gBotPick(v), gBot: (id, v) => GA.gBot(v), gRank: (id, v) => GA.gRank(v),
  replyTo: (id) => { ui.replyTo = id; render(); const ta = $('#chatInput'); if (ta) ta.focus(); },
  replyCancel: () => { ui.replyTo = null; render(); },
  jumpMsg: (id) => { const el = document.getElementById('m-' + id); if (!el) return toast('Ese mensaje es de otro día'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); },
  settings: openSettings,
  camera: () => openCamera(),
  recTab: (_, v) => { ui.rec = v; if (v === 'mus') spRefresh(); render(); },
  mDay: (_, v) => { ui.mDay = Math.min(0, ui.mDay + Number(v)); render(); },
  // Avisos que mando yo al otro (juegos o música): los puedo apagar para no molestar
  notifyToggle: async (_, k) => { if (!['notify_games', 'notify_music'].includes(k)) return; const v = me[k] === false; await api.update('members', { id: me.id }, { [k]: v }); me[k] = v; toast(v ? `${partner ? partner.name : 'Tu pareja'} volverá a recibir tus avisos` : `Ya no le llegarán tus avisos de ${k === 'notify_games' ? 'juegos' : 'música'}`); render(); },
  spConnect: async (_, __, el) => { el.disabled = true; try { const r = await api.spotify('start'); location.href = r.url; } catch (err) { toast('No se ha podido conectar: ' + err.message); el.disabled = false; } },
  spOff: async (_, __, el) => { el.disabled = true; try { await api.spotify('disconnect'); S.spotify_status = await api.loadTable('spotify_status'); toast('Spotify desconectado'); closeModal(); openSettings(); render(); } catch (err) { toast('No se ha podido desconectar: ' + err.message); el.disabled = false; } },
  chatDay: (_, k) => { const ms = S.messages.filter((m) => m.day === k).sort((a, b) => a.created_at.localeCompare(b.created_at)); const dd = dDate(strDn(k)); openModal(`<h2>${dd.getDate()} de ${MES[dd.getMonth()]} ${dd.getFullYear()}</h2><div class="chat" style="max-height:65dvh">${bubbles(ms)}</div><div class="foot"><button class="btn" data-close>Cerrar</button></div>`); },
  cnew: () => counterForm(null),
  cpreset: (_, v) => counterForm(null, v),
  cedit: (id) => counterForm(S.counters.find((c) => c.id === id)),
  copen: (id) => { ui.counter = id; ui.cMonth = 0; render(); window.scrollTo(0, 0); },
  cback: () => { ui.counter = null; render(); window.scrollTo(0, 0); },
  cmonth: (_, v) => { ui.cMonth = Math.min(0, ui.cMonth + Number(v)); render(); },
  cplus: async (id, uid) => { const row = await api.insert('counter_events', { counter_id: id, user_id: uid }); S.counter_events.unshift(row); render(); const c = S.counters.find((x) => x.id === id); toast(`+1 ${c ? c.title : ''} · ${nameOf(uid)}`, async () => { await api.remove('counter_events', { id: row.id }); S.counter_events = S.counter_events.filter((e) => e.id !== row.id); render(); }); },
  cminus: async (id, uid) => { const t = today(); const evs = S.counter_events.filter((e) => e.counter_id === id && e.user_id === uid && evDay(e) === t).sort((a, b) => b.at.localeCompare(a.at)); if (!evs.length) return toast(`Hoy no hay ninguno de ${nameOf(uid)} que quitar`); await api.remove('counter_events', { id: evs[0].id }); S.counter_events = S.counter_events.filter((e) => e.id !== evs[0].id); render(); toast('Quitado uno'); },
  accent: (_, v) => { if (v === 'reset') localStorage.removeItem('duo.accent'); else LS.set('duo.accent', v); applyLook(); for (const b of document.querySelectorAll('#acc [data-v]')) b.setAttribute('aria-pressed', String(b.dataset.v === (v === 'reset' ? '#7b1e2e' : v))); },
  bgOff: () => { localStorage.removeItem('duo.bg'); applyLook(); toast('Fondo quitado'); },
  zoomPhoto: (_, __, el) => openPhoto(el.dataset.id, el.dataset.path, el.dataset.cap),
  react: (id) => { const p = S.daily_photos.find((x) => x.id === id); if (p) openPhoto(p.id, p.path, `${nameOf(p.user_id)} · ${sd(strDn(p.day))}`, true); },
  recNew: () => recForm(null),
  recEdit: (id) => recForm(S.recs.find((r) => r.id === id)),
  recsTab: (_, v) => { ui.recs = v; render(); },
  recKind: (_, v) => { ui.recKind = v; render(); },
  recStatus: async (id, v) => { const r = S.recs.find((x) => x.id === id); if (!r) return; try { await api.update('recs', { id }, { status: v, updated_at: new Date().toISOString() }); r.status = v; render(); if (v === 'terminado') toast('¡Terminada! Ponle nota y cuéntale qué te ha parecido'); } catch (err) { toast(err.message); } },
  recRate: async (id, v) => { const r = S.recs.find((x) => x.id === id); if (!r) return; const n = r.rating === Number(v) ? null : Number(v); try { await api.update('recs', { id }, { rating: n, updated_at: new Date().toISOString() }); r.rating = n; render(); } catch (err) { toast(err.message); } },
  recReply: (id) => recReplyForm(S.recs.find((r) => r.id === id)),
  pushOn: async (_, __, el) => { el.disabled = true; try { await enablePush(); } catch (err) { toast('No se han podido activar: ' + err.message); el.disabled = false; } },
  pushOff: async () => { closeModal(); await disablePush(); },
  pushTest: async () => { try { await api.testPush(); toast('Aviso de prueba enviado: debería llegar en unos segundos'); } catch (err) { toast('No se ha podido enviar: ' + err.message); } },
  hideInstall: () => { LS.set('duo.hideInstall', true); render(); },
  install: async () => { if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; render(); } },
  goCosas: () => { ui.planes = 'cosas'; },
  goMusica: () => { ui.rec = 'mus'; spRefresh(); },
  mood: (_, v) => setMood(v),
  moodNote: () => moodNoteForm(),
  moodCal: () => openMoodCal(0),
  pdf: (_, v) => downloadMonth(v),
  moodMore: () => { ui.moodLimit = (ui.moodLimit || 30) + 30; render(); },
  juntos: () => openJuntos(),
  letterNew: () => letterForm(),
  letterOpen: (id) => openLetter(id),
  letterRead: (id) => readLetter(id),
  noteNew: () => noteForm(),
  songNew: () => songForm(),
  buzon: () => openBuzon(),
  cdNew: () => cdForm(null),
  cdEdit: (id) => cdForm(S.countdowns.find((c) => c.id === id)),
  moNew: () => moForm(null),
  moView: (id) => moView(id),
  moEdit: (id) => moForm(S.moments.find((m) => m.id === id)),
  mapOpen: (id) => openMap(id),
  placeEdit: (id) => { const p = S.places.find((x) => x.id === id); if (p) placeForm(p); },
  plPick: () => openPlaylistPicker(),
  poke: async (_, __, el) => { el.disabled = true; await api.insert('pokes', {}); toast(`Toque enviado a ${partner.name}`); setTimeout(() => { el.disabled = false; }, 4000); },
  planesTab: (_, v) => { ui.planes = v; render(); },
  rfilter: (_, v) => { ui.rutFilter = v; render(); },
  rnew: () => routineForm(null),
  redit: (id) => routineForm(S.routines.find((r) => r.id === id)),
  rplus: async (id) => { const r = S.routines.find((x) => x.id === id); const row = await api.insert('routine_marks', { routine_id: id }); S.routine_marks.push(row); render(); toast(`¡Apuntado! ${r.title}`, async () => { await api.remove('routine_marks', { id: row.id }); S.routine_marks = S.routine_marks.filter((m) => m.id !== row.id); render(); }); },
  rminus: async (id) => { const r = S.routines.find((x) => x.id === id), w = rstate(r).w; const ms = marksOf(r).filter((m) => { const x = dn(m.at); return x >= w.s && x < w.e; }).sort((a, b) => b.at.localeCompare(a.at)); if (!ms.length) return; await api.remove('routine_marks', { id: ms[0].id }); S.routine_marks = S.routine_marks.filter((m) => m.id !== ms[0].id); render(); toast('Quitada la última'); },
  todoAdd: () => { ui.addTodo = true; render(); const f = $('#tdTitle'); if (f) f.focus(); },
  todoCancel: () => { ui.addTodo = false; render(); },
  todoDone: async (id) => {
    const t = S.todos.find((x) => x.id === id);
    if (t.repeatable) { const row = await api.insert('todo_marks', { todo_id: id }); S.todo_marks.push(row); render(); toast(`¡Hecho! ${t.title}`, async () => { await api.remove('todo_marks', { id: row.id }); S.todo_marks = S.todo_marks.filter((m) => m.id !== row.id); render(); }); }
    else { const now = new Date().toISOString(); await api.update('todos', { id }, { done_at: now, done_by: me.id }); Object.assign(t, { done_at: now, done_by: me.id }); render(); toast(`¡Hecho! Pasa a «Ya lo hicimos»`, async () => { await api.update('todos', { id }, { done_at: null, done_by: null }); Object.assign(t, { done_at: null, done_by: null }); render(); }); }
  },
  todoUndo: async (id) => { const t = S.todos.find((x) => x.id === id); await api.update('todos', { id }, { done_at: null, done_by: null }); Object.assign(t, { done_at: null, done_by: null }); render(); toast('Vuelve a pendientes'); },
  todoEdit: (id) => todoForm(S.todos.find((x) => x.id === id)),
  quieroTab: (_, v) => { ui.quiero = v; render(); },
  wishPutAway: async () => {
    const l = S.wish_reservations.filter((r) => r.bought && !r.put_away); if (!l.length) return;
    try { for (const r of l) { await api.update('wish_reservations', { wish_id: r.wish_id, by: me.id }, { put_away: true }); r.put_away = true; } toast(`${l.length === 1 ? 'Quitado' : 'Quitados'} de la lista`); render(); } catch (err) { toast(err.message); }
  },
  wishUnaway: async (id) => { const r = S.wish_reservations.find((x) => x.wish_id === id); if (!r) return; try { await api.update('wish_reservations', { wish_id: id, by: me.id }, { put_away: false }); r.put_away = false; render(); } catch (err) { toast(err.message); } },
  wishGift: async (id) => {
    const w = S.wishes.find((x) => x.id === id); if (!w || !confirm(`¿Ya le has dado «${w.title}»? Desaparecerá de la lista de los dos y quedará como regalado.`)) return;
    try { await api.rpc('wish_gifted', { p_id: id }); w.gifted_at = new Date().toISOString(); w.gifted_by = me.id; toast('🎁 Regalado'); render(); } catch (err) { toast(err.message); }
  },
  ideaDel: async (id) => { try { await api.remove('gift_ideas', { id }); S.gift_ideas = S.gift_ideas.filter((x) => x.id !== id); render(); } catch (err) { toast(err.message); } },
  ideasClear: async () => {
    const l = S.gift_ideas.filter((x) => x.user_id === me.id && x.done); if (!l.length || !confirm(`¿Borrar ${l.length === 1 ? 'la idea marcada' : `las ${l.length} ideas marcadas`}?`)) return;
    try { for (const x of l) await api.remove('gift_ideas', { id: x.id }); S.gift_ideas = S.gift_ideas.filter((x) => !l.includes(x)); render(); } catch (err) { toast(err.message); }
  },
  wnew: (_, v) => wishForm(null, v),
  wedit: (id) => wishForm(S.wishes.find((w) => w.id === id)),
  zoom: (id) => { const w = S.wishes.find((x) => x.id === id); if (!w) return; openModal(`<h2>${esc(w.title)}</h2>${w.image_path && urls[w.image_path] ? `<img class="lightbox" src="${esc(urls[w.image_path])}" alt="${esc(w.title)}" style="width:100%">` : ''}${w.note ? `<p>${esc(w.note)}</p>` : ''}${w.url && /^https:\/\//.test(w.url) ? `<p><a href="${esc(w.url)}" target="_blank" rel="noopener">Abrir enlace</a></p>` : ''}<div class="foot"><button class="btn" data-close>Cerrar</button></div>`); },
  reserve: async (id) => { const has = S.wish_reservations.some((r) => r.wish_id === id); if (has) { await api.remove('wish_reservations', { wish_id: id, by: me.id }); S.wish_reservations = S.wish_reservations.filter((r) => r.wish_id !== id); } else { S.wish_reservations.push(await api.insert('wish_reservations', { wish_id: id })); toast('Reservado. Solo lo ves tú'); } render(); },
  pelisTab: (_, v) => { ui.pelis = v; render(); },
  mnew: () => movieForm(null),
  medit: (id) => movieForm(S.movies.find((m) => m.id === id)),
  mpick: () => { const todo = S.movies.filter((m) => !m.seen_at); if (!todo.length) return; let p; do { p = todo[Math.floor(Math.random() * todo.length)].id; } while (todo.length > 1 && p === ui.pick); ui.pick = p; render(); },
  mseen: async (id) => { const m = S.movies.find((x) => x.id === id), now = new Date().toISOString(); await api.update('movies', { id }, { seen_at: now }); m.seen_at = now; if (ui.pick === id) ui.pick = null; render(); toast(`«${m.title}» a vistas. Ponedle nota`, async () => { await api.update('movies', { id }, { seen_at: null }); m.seen_at = null; render(); }); },
  mrate: async (id, v) => { const row = await api.upsert('movie_ratings', { movie_id: id, user_id: me.id, stars: +v }); S.movie_ratings = S.movie_ratings.filter((r) => !(r.movie_id === id && r.user_id === me.id)).concat(row); render(); },
  recMore: () => { ui.recLimit += 21; render(); }
};
function bindTodoForm() {
  const f = $('#fTodo'); if (!f || f.dataset.bound) return; f.dataset.bound = '1';
  let rep = false;
  $('#tdKind').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; rep = b.dataset.v === 'rep'; for (const x of $('#tdKind').children) x.setAttribute('aria-pressed', String(x === b)); };
  f.onsubmit = async (e) => { e.preventDefault(); const title = $('#tdTitle').value.trim(); if (!title) return; try { S.todos.push(await api.insert('todos', { title: title.slice(0, 80), repeatable: rep })); ui.addTodo = false; render(); } catch (err) { toast('No se ha podido guardar: ' + err.message); } };
}

/* ================= foto del día ================= */
async function compress(file, max = 1600, q = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No puedo leer esa imagen')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', q));
  } finally { URL.revokeObjectURL(url); }
}
const rnd = () => Math.random().toString(36).slice(2, 10);
// iPhone con Dúo en la pantalla de inicio: al abrir la cámara del sistema, iOS a veces recarga la app y la foto se pierde
const isIosApp = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches);
const isTouch = () => matchMedia('(pointer: coarse)').matches || /android|iphone|ipad|ipod/i.test(navigator.userAgent);
async function openCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('Este navegador no deja usar la cámara');
  let stream, facing = 'user';
  const start = async () => {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1600 }, height: { ideal: 1200 } }, audio: false }); }
    catch (e) { if (e && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); else throw e; }
    const v = $('#camV'); if (v) { v.srcObject = stream; v.style.transform = facing === 'user' ? 'scaleX(-1)' : 'none'; }
  };
  try { await start(); } catch (e) {
    const n = e && e.name;
    return toast(n === 'NotAllowedError' || n === 'SecurityError' ? 'El navegador ha bloqueado la cámara: pulsa el icono de la cámara o del candado junto a la dirección y permítela'
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No encuentro ninguna webcam conectada. Puedes elegir una foto del ordenador'
      : n === 'NotReadableError' || n === 'AbortError' ? 'La cámara la está usando otra aplicación (Cámara, Teams, Zoom…). Ciérrala y vuelve a probar'
      : 'No se ha podido abrir la cámara: ' + (e && e.message ? e.message : n));
  }
  let cams = [];
  try { cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); } catch {}
  let shot = null;
  openModal(`<h2>Foto del día</h2>
    <div style="position:relative;border-radius:16px;overflow:hidden;background:#000">
      <video id="camV" autoplay playsinline muted style="display:block;width:100%;max-height:65dvh;object-fit:cover"></video>
      <img id="camI" alt="Tu foto" hidden style="display:block;width:100%;max-height:65dvh;object-fit:cover">
    </div>
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button>
      ${cams.length > 1 ? '<button type="button" class="btn2" id="camFlip">Cambiar cámara</button>' : ''}
      <button type="button" class="btn2" id="camRe" hidden>Repetir</button>
      <button type="button" class="btn" id="camShot">Hacer foto</button>
      <button type="button" class="btn" id="camOk" hidden>Usar esta</button></div>`,
  () => {
    const v = $('#camV'); v.srcObject = stream; v.style.transform = facing === 'user' ? 'scaleX(-1)' : 'none';
    modalCleanup = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); if ($('#camI') && $('#camI').src) URL.revokeObjectURL($('#camI').src); };
    const show = (taken) => { $('#camV').hidden = taken; $('#camI').hidden = !taken; $('#camShot').hidden = taken; $('#camRe').hidden = !taken; $('#camOk').hidden = !taken; if ($('#camFlip')) $('#camFlip').hidden = taken; };
    $('#camShot').onclick = () => {
      const vw = v.videoWidth, vh = v.videoHeight; if (!vw) return;
      const c = document.createElement('canvas'); c.width = vw; c.height = vh;
      c.getContext('2d').drawImage(v, 0, 0, vw, vh);
      c.toBlob((b) => { if (!b) return toast('No se ha podido hacer la foto'); shot = b; if ($('#camI').src) URL.revokeObjectURL($('#camI').src); $('#camI').src = URL.createObjectURL(b); show(true); }, 'image/jpeg', 0.9);
    };
    $('#camRe').onclick = () => { shot = null; show(false); };
    if ($('#camFlip')) $('#camFlip').onclick = async () => { facing = facing === 'user' ? 'environment' : 'user'; try { await start(); } catch { toast('No se ha podido cambiar de cámara'); } };
    $('#camOk').onclick = async () => { if (!shot) return; const b = shot; closeModal(); await keepRaw(b); await openFilterEditor(b); };
  });
}
/* ================= filtros de la foto ================= */
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const sat = (k) => (r, g, b) => { const l = lum(r, g, b); return [l + (r - l) * k, l + (g - l) * k, l + (b - l) * k]; };
// Ayudas de los filtros: x,y van de 0 a 1 dentro de la foto
const vig = (x, y, k = 0.9) => 1 - k * ((x - 0.5) ** 2 + (y - 0.5) ** 2) * 1.6;
const mix = (a, b, t) => a + (b - a) * t;
const tone = (l, lo, hi) => [mix(lo[0], hi[0], l / 255), mix(lo[1], hi[1], l / 255), mix(lo[2], hi[2], l / 255)];
const sepiaOf = (r, g, b) => [0.393 * r + 0.769 * g + 0.189 * b, 0.349 * r + 0.686 * g + 0.168 * b, 0.272 * r + 0.534 * g + 0.131 * b];
const FILTERS = [
  ['normal', 'Normal', null],
  ['vivo', 'Vivo', sat(1.45)],
  ['rosita', 'Rosita', (r, g, b) => { const [a, c, d] = sat(1.1)(r, g, b); return [a * 1.04 + 22, c * 0.94 + 6, d * 0.98 + 22]; }],
  ['dorada', 'Hora dorada', (r, g, b, x, y) => { const [a, c, d] = sat(1.15)(r, g, b); const k = 1 - y * 0.35; return [a * 1.1 + 26 * k, c * 1.03 + 12 * k, d * 0.82]; }],
  ['atardecer', 'Atardecer', (r, g, b, x, y) => [r * 1.08 + mix(40, 10, y), g * 0.95 + mix(12, -4, y), b * 0.9 + mix(-6, 34, y)]],
  ['calido', 'Cálido', (r, g, b) => [r * 1.08 + 10, g * 1.02 + 4, b * 0.86]],
  ['frio', 'Frío', (r, g, b) => [r * 0.9, g * 1.0 + 2, b * 1.1 + 12]],
  ['pastel', 'Pastel', (r, g, b) => { const [a, c, d] = sat(0.65)(r, g, b); return [a * 0.78 + 62, c * 0.76 + 54, d * 0.78 + 62]; }],
  ['sonador', 'Soñador', (r, g, b, x, y) => { const v = 1 - vig(x, y, 1.1); return [mix(r * 0.9 + 30, 255, v * 0.55), mix(g * 0.9 + 22, 240, v * 0.55), mix(b * 0.9 + 34, 248, v * 0.55)]; }],
  ['fresa', 'Fresa', (r, g, b) => { const [a, c, d] = sat(1.25)(r, g, b); return [a * 1.12 + 8, c * 0.9, d * 0.96 + 10]; }],
  ['lavanda', 'Lavanda', (r, g, b) => { const [a, c, d] = sat(0.8)(r, g, b); return [a * 0.95 + 18, c * 0.88 + 8, d * 1.05 + 30]; }],
  ['menta', 'Menta', (r, g, b) => { const [a, c, d] = sat(0.85)(r, g, b); return [a * 0.88 + 8, c * 1.02 + 22, d * 0.98 + 18]; }],
  ['cine', 'Cine', (r, g, b) => { const l = lum(r, g, b) / 255; return [r * 1.05 + mix(-12, 24, l), g * 1.0 + mix(6, 8, l), b * 0.98 + mix(26, -18, l)]; }],
  ['retro', 'Años 70', (r, g, b) => { const [a, c, d] = sat(0.8)(r, g, b); return [a * 0.85 + 40, c * 0.82 + 36, d * 0.7 + 22]; }],
  ['polaroid', 'Polaroid', (r, g, b, x, y) => { const v = vig(x, y, 0.55), [a, c, d] = sat(0.85)(r, g, b); return [(a * 0.86 + 32) * v + 6, (c * 0.84 + 28) * v + 4, (d * 0.8 + 26) * v]; }],
  ['lomo', 'Lomo', (r, g, b, x, y) => { const v = Math.max(0, vig(x, y, 1.5)), [a, c, d] = sat(1.5)(r, g, b); return [((a - 128) * 1.3 + 128) * v, ((c - 128) * 1.3 + 128) * v, ((d - 128) * 1.2 + 128) * v]; }],
  ['pelicula', 'Película', (r, g, b) => { const n = (Math.random() - 0.5) * 34, [a, c, d] = sat(0.9)(r, g, b); return [a * 0.9 + 18 + n, c * 0.9 + 14 + n, d * 0.86 + 12 + n]; }],
  ['mate', 'Mate', (r, g, b) => [r * 0.84 + 30, g * 0.84 + 28, b * 0.84 + 32]],
  ['luminoso', 'Luminoso', (r, g, b) => [r * 1.12 + 18, g * 1.12 + 18, b * 1.1 + 18]],
  ['drama', 'Dramático', (r, g, b, x, y) => { const v = Math.max(0, vig(x, y, 1.1)), [a, c, d] = sat(0.9)(r, g, b); return [((a - 128) * 1.45 + 118) * v, ((c - 128) * 1.45 + 118) * v, ((d - 128) * 1.45 + 122) * v]; }],
  ['contraste', 'Contraste', (r, g, b) => [(r - 128) * 1.3 + 128, (g - 128) * 1.3 + 128, (b - 128) * 1.3 + 128]],
  ['bn', 'B/N', (r, g, b) => { const l = lum(r, g, b); return [l, l, l]; }],
  ['noir', 'Noir', (r, g, b, x, y) => { const l = ((lum(r, g, b) - 128) * 1.55 + 120) * Math.max(0, vig(x, y, 1.2)); return [l, l, l]; }],
  ['sepia', 'Sepia', (r, g, b) => sepiaOf(r, g, b)],
  ['vintage', 'Vintage', (r, g, b) => { const sp = sepiaOf(r, g, b); return [0, 1, 2].map((i) => ([r, g, b][i] * 0.55 + sp[i] * 0.45) * 0.86 + 28); }],
  ['desvaido', 'Desvaído', (r, g, b) => { const [a, c, d] = sat(0.7)(r, g, b); return [a * 0.82 + 34, c * 0.82 + 34, d * 0.82 + 38]; }],
  ['duotono', 'Dúo', (r, g, b) => tone(lum(r, g, b), [70, 12, 30], [255, 212, 224])],
  ['oceano', 'Océano', (r, g, b) => tone(lum(r, g, b), [8, 30, 70], [190, 240, 255])],
  ['invierno', 'Invierno', (r, g, b) => { const [a, c, d] = sat(0.6)(r, g, b); return [a * 0.92 + 20, c * 0.98 + 26, d * 1.04 + 40]; }],
  ['noche', 'Noche', (r, g, b) => { const l = lum(r, g, b); return [l * 0.75 + 10, l * 0.85 + 18, l * 1.05 + 40]; }]
];
const clamp = (x) => (x < 0 ? 0 : x > 255 ? 255 : x);
function applyFilter(ctx, w, h, fn) {
  if (!fn) return;
  const im = ctx.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { const x = (p % w) / w, y = Math.floor(p / w) / h; const o = fn(d[i], d[i + 1], d[i + 2], x, y); d[i] = clamp(o[0]); d[i + 1] = clamp(o[1]); d[i + 2] = clamp(o[2]); }
  ctx.putImageData(im, 0, 0);
}
function drawScaled(img, max) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, c.width, c.height);
  return { c, ctx };
}
async function openFilterEditor(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  let img;
  try { img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No puedo leer esa imagen')); i.src = url; }); }
  catch (e) { URL.revokeObjectURL(url); return toast(e.message); }
  const prev = drawScaled(img, 720), thumbs = {};
  for (const [id, , fn] of FILTERS) { const t = drawScaled(img, 120); applyFilter(t.ctx, t.c.width, t.c.height, fn); thumbs[id] = t.c.toDataURL('image/jpeg', 0.7); }
  const base = prev.ctx.getImageData(0, 0, prev.c.width, prev.c.height);
  let pick = 'normal';
  openModal(`<h2>Elige un filtro</h2>
    <img id="fxPrev" alt="Vista previa" style="display:block;width:100%;max-height:55dvh;object-fit:contain;border-radius:14px;background:#000">
    <div id="fxList" style="display:flex;gap:8px;overflow-x:auto;padding:10px 2px 4px;scroll-snap-type:x mandatory">
      ${FILTERS.map(([id, name]) => `<button type="button" data-fx="${id}" aria-pressed="${id === pick}" style="flex:none;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px;border-radius:12px;min-height:0;font-size:12px;font-weight:800;border:2px solid ${id === pick ? 'var(--wine)' : 'transparent'}"><img src="${thumbs[id]}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:8px">${name}</button>`).join('')}
    </div>
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button><button type="button" class="btn" id="fxOk">Subir foto</button></div>`,
  () => {
    let sending = false;
    modalCleanup = () => { URL.revokeObjectURL(url); if (!sending) pend.del(); }; // si cancela a propósito, no se le vuelve a ofrecer
    const show = () => {
      prev.ctx.putImageData(base, 0, 0);
      applyFilter(prev.ctx, prev.c.width, prev.c.height, FILTERS.find((f) => f[0] === pick)[2]);
      $('#fxPrev').src = prev.c.toDataURL('image/jpeg', 0.85);
      for (const b of $('#fxList').children) { const on = b.dataset.fx === pick; b.setAttribute('aria-pressed', String(on)); b.style.borderColor = on ? 'var(--wine)' : 'transparent'; }
    };
    show();
    $('#fxList').onclick = (e) => { const b = e.target.closest('[data-fx]'); if (!b) return; pick = b.dataset.fx; show(); };
    $('#fxOk').onclick = async () => {
      sending = true; $('#fxOk').disabled = true; $('#fxOk').textContent = 'Preparando…';
      const full = drawScaled(img, api.mode === 'demo' ? 700 : 1600);
      applyFilter(full.ctx, full.c.width, full.c.height, FILTERS.find((f) => f[0] === pick)[2]);
      const blob = await new Promise((res) => full.c.toBlob(res, 'image/jpeg', api.mode === 'demo' ? 0.7 : 0.85));
      closeModal();
      if (!blob) return toast('No se ha podido preparar la foto');
      await uploadDaily(blob, true);
    };
  });
}
/* ---- foto pendiente: se guarda en el móvil nada más hacerla, para no perderla si la app se recarga o falla la subida ---- */
const pend = {
  db: () => new Promise((res, rej) => { const r = indexedDB.open('duo-pendiente', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }),
  async op(mode, fn) { const db = await this.db(); return await new Promise((res, rej) => { const tx = db.transaction('p', mode), q = fn(tx.objectStore('p')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }); },
  set(v) { return this.op('readwrite', (st) => st.put(v, 'daily')).catch(() => {}); },
  get() { return this.op('readonly', (st) => st.get('daily')).catch(() => null); },
  del() { return this.op('readwrite', (st) => st.delete('daily')).catch(() => {}); },
};
let pendBusy = false;
async function checkPending() {
  if (pendBusy || api.mode === 'demo') return; const p = await pend.get(); if (!p || !p.blob) return;
  const ts = dayStr(today());
  if (p.day !== ts) return pend.del();
  if (photosOf(me.id, ts).some((x) => Date.parse(x.created_at || x.at || 0) >= (p.at || 0) - 1000)) return pend.del(); // ya se subió
  if (!p.raw) { pendBusy = true; try { await uploadDaily(p.blob, true); } finally { pendBusy = false; } return; }
  openModal(`<h2>📷 Tienes una foto sin subir</h2><p>La foto del día que hiciste a las ${new Date(p.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} no llegó a subirse. ¿La subimos ahora?</p>
    <div class="foot"><button type="button" class="btn2" id="pdNo">Descartar</button><button type="button" class="btn" id="pdYes">Subirla</button></div>`, () => {
    $('#pdNo').onclick = () => { pend.del(); closeModal(); };
    $('#pdYes').onclick = () => { closeModal(); openFilterEditor(p.blob); };
  });
}
const keepRaw = (blob) => pend.set({ blob, raw: true, day: dayStr(today()), at: Date.now() });
async function uploadDaily(file, ready = false) {
  const ts = dayStr(today());
  const attempt = Math.max(0, ...photosOf(me.id, ts).map((p) => p.attempt || 1)) + 1;
  await refreshPosted();
  if (photoSt.state !== 'abierta') { render(); return toast(photoSt.state === 'antes' ? 'Aún no ha llegado la hora de la foto' : 'Se ha pasado la hora de hoy'); }
  toast('Subiendo foto…');
  try {
    const blob = ready ? file : await compress(file, api.mode === 'demo' ? 700 : 1600, api.mode === 'demo' ? 0.7 : 0.82);
    if (api.mode !== 'demo') await pend.set({ blob, raw: false, day: ts, at: Date.now() });
    const path = `daily/${ts}/${me.id}-${rnd()}.jpg`;
    for (let i = 1; ; i++) { try { await api.upload(path, blob); break; } catch (e) { if (i >= 3) throw e; await new Promise((r) => setTimeout(r, 1500 * i)); } } // la cobertura del móvil a veces falla
    try { S.daily_photos.unshift(await api.insert('daily_photos', { day: ts, path, attempt })); }
    catch (e) { await api.removeFile(path).catch(() => {}); throw e; }
    pend.del();
    S.daily_photos = await api.loadTable('daily_photos');
    await refreshPosted(); await loadUrls(); render();
    toast(partner && postedToday.includes(partner.id) ? `¡Subida! Ya puedes ver la de ${partner.name}` : '¡Subida!');
  } catch (e) { toast(api.mode !== 'demo' ? 'No se ha podido subir, pero la foto está guardada en el móvil: la subiré en cuanto haya conexión' : 'No se ha podido subir: ' + e.message); }
}

/* ================= formularios ================= */
function openModal(html, onOpen) {
  const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false;
  const f = !html.includes('data-nofocus') && m.querySelector('input:not([type=file]),textarea'); if (f) setTimeout(() => f.focus(), 30);
  onOpen && onOpen(m);
}
let modalCleanup = null;
const closeModal = () => { if (modalCleanup) { try { modalCleanup(); } catch {} modalCleanup = null; } $('#modal').hidden = true; $('#modal').innerHTML = ''; };
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
const optsHtml = (id, opts, cur) => `<div class="opts" id="${id}">${opts.map(([v, l]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
const optsVal = (id) => $(`#${id} [aria-pressed=true]`)?.dataset.v;
const bindOpts = (m) => m.querySelectorAll('.opts').forEach((o) => { o.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of o.children) x.setAttribute('aria-pressed', String(x === b)); }; });
function dangerBtn(onConfirm) {
  return (m) => { const b = m.querySelector('[data-del]'); if (!b) return; b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '¿Seguro? Pulsa otra vez'; return; } closeModal(); try { await onConfirm(); } catch (err) { toast('No se ha podido borrar: ' + err.message); } }; };
}
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, parseInt(v, 10) || lo));

function routineForm(r) {
  const whoOpts = [['', 'Los dos'], ...S.members.map((m) => [m.id, m.name])];
  openModal(`<form id="fR"><h2>${r ? 'Editar rutina' : 'Nueva rutina'}</h2>
    <label class="f" for="rT">¿Qué?</label><input class="f" id="rT" maxlength="80" required value="${esc(r?.title || '')}" placeholder="Cenar fuera, flores…">
    <label class="f">¿Para quién?</label>${optsHtml('rW', whoOpts, r ? (r.who || '') : '')}
    <label class="f" for="rV">¿Cuántas veces y cada cuánto?</label>
    <div class="freq"><input class="f" id="rV" type="number" inputmode="numeric" min="1" max="99" value="${r?.target || 1}" aria-label="Veces"><span>vez/veces cada</span><input class="f" id="rN" type="number" inputmode="numeric" min="1" max="12" value="${r?.n || 1}" aria-label="Cada"><select class="f" id="rU" aria-label="Unidad">${[['d', 'día(s)'], ['w', 'semana(s)'], ['m', 'mes(es)']].map(([k, l]) => `<option value="${k}" ${(r?.unit || 'm') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <label class="f" for="rNo">Nota (opcional)</label><input class="f" id="rNo" maxlength="140" value="${esc(r?.note || '')}">
    <div class="foot">${r ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`,
  (m) => {
    bindOpts(m);
    dangerBtn(async () => { await api.remove('routines', { id: r.id }); S.routines = S.routines.filter((x) => x.id !== r.id); render(); toast('Rutina borrada'); })(m);
    $('#fR').onsubmit = async (e) => {
      e.preventDefault();
      const o = { title: $('#rT').value.trim().slice(0, 80), who: optsVal('rW') || null, target: num($('#rV').value, 1, 99), n: num($('#rN').value, 1, 12), unit: $('#rU').value, note: $('#rNo').value.trim().slice(0, 140) || null };
      if (!o.title) return;
      try { if (r) { await api.update('routines', { id: r.id }, o); Object.assign(r, o); } else S.routines.push(await api.insert('routines', o)); closeModal(); render(); } catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}
function todoForm(t) {
  openModal(`<form id="fT"><h2>Editar</h2>
    <label class="f" for="tT">¿Qué?</label><input class="f" id="tT" maxlength="80" required value="${esc(t.title)}">
    <label class="f">Tipo</label>${optsHtml('tK', [['once', 'Una vez'], ['rep', 'Se puede repetir']], t.repeatable ? 'rep' : 'once')}
    <div class="foot"><button type="button" class="danger" data-del>Borrar</button><button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`,
  (m) => {
    bindOpts(m);
    dangerBtn(async () => { await api.remove('todos', { id: t.id }); S.todos = S.todos.filter((x) => x.id !== t.id); render(); toast('Borrado'); })(m);
    $('#fT').onsubmit = async (e) => { e.preventDefault(); const o = { title: $('#tT').value.trim().slice(0, 80), repeatable: optsVal('tK') === 'rep' }; if (!o.title) return; await api.update('todos', { id: t.id }, o); Object.assign(t, o); closeModal(); render(); };
  });
}
function wishForm(w, kind) {
  const k = w ? w.kind : kind, needsImg = k === 'captura' || k === 'foto';
  openModal(`<form id="fW"><h2>${w ? 'Editar' : 'Añadir ' + KIND[k].toLowerCase()}</h2>
    ${needsImg ? `<label class="f" for="wF">${k === 'captura' ? 'Captura de pantalla' : 'Foto'}${w ? ' (déjalo vacío para no cambiarla)' : ''}</label><input class="f" id="wF" type="file" accept="image/*" ${w ? '' : 'required'}>` : ''}
    <label class="f" for="wT">¿Qué es?</label><input class="f" id="wT" maxlength="80" required value="${esc(w?.title || '')}" placeholder="Zapatillas blancas, ir a la nieve…">
    ${k === 'enlace' ? `<label class="f" for="wU">Enlace</label><input class="f" id="wU" type="url" inputmode="url" required placeholder="https://…" value="${esc(w?.url || '')}">` : ''}
    <label class="f" for="wN">Detalles (opcional)</label><input class="f" id="wN" maxlength="200" value="${esc(w?.note || '')}" placeholder="Talla, color, dónde lo viste…">
    <div class="foot">${w ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`,
  (m) => {
    dangerBtn(async () => { await api.remove('wishes', { id: w.id }); if (w.image_path) await api.removeFile(w.image_path).catch(() => {}); S.wishes = S.wishes.filter((x) => x.id !== w.id); render(); toast('Borrado'); })(m);
    $('#fW').onsubmit = async (e) => {
      e.preventDefault(); const b = e.submitter; b.disabled = true; b.textContent = 'Guardando…';
      try {
        let url = k === 'enlace' ? $('#wU').value.trim() : null;
        if (url && !/^https:\/\//i.test(url)) url = 'https://' + url.replace(/^http:\/\//i, '');
        const o = { kind: k, title: $('#wT').value.trim().slice(0, 80), note: $('#wN').value.trim().slice(0, 200) || null, url };
        const file = needsImg && $('#wF').files[0];
        if (file) { const blob = await compress(file, api.mode === 'demo' ? 700 : 1600, api.mode === 'demo' ? 0.7 : 0.82); o.image_path = await api.upload(`wishes/${me.id}/${rnd()}.jpg`, blob); }
        if (w) { await api.update('wishes', { id: w.id }, o); if (file && w.image_path) api.removeFile(w.image_path).catch(() => {}); Object.assign(w, o); }
        else S.wishes.push(await api.insert('wishes', o));
        await loadUrls(); closeModal(); render();
      } catch (err) { b.disabled = false; b.textContent = 'Guardar'; toast('No se ha podido guardar: ' + err.message); }
    };
  });
}
function movieForm(mv) {
  openModal(`<form id="fM"><h2>${mv ? 'Editar' : 'Añadir peli o serie'}</h2>
    <label class="f" for="mT">Título</label><input class="f" id="mT" maxlength="80" required value="${esc(mv?.title || '')}">
    <label class="f">¿Qué es?</label>${optsHtml('mK', [['peli', 'Peli'], ['serie', 'Serie']], mv?.kind || 'peli')}
    <label class="f" for="mN">Nota (opcional)</label><input class="f" id="mN" maxlength="140" value="${esc(mv?.note || '')}" placeholder="Dónde verla, por qué capítulo vais…">
    ${mv && mv.seen_at ? '<button type="button" class="btn2 btn-wide" style="margin-top:12px" id="mBack">Volver a «Por ver»</button>' : ''}
    <div class="foot">${mv ? '<button type="button" class="danger" data-del>Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`,
  (m) => {
    bindOpts(m);
    dangerBtn(async () => { await api.remove('movies', { id: mv.id }); S.movies = S.movies.filter((x) => x.id !== mv.id); render(); toast('Borrada'); })(m);
    const back = $('#mBack'); if (back) back.onclick = async () => { await api.update('movies', { id: mv.id }, { seen_at: null }); mv.seen_at = null; closeModal(); render(); };
    $('#fM').onsubmit = async (e) => { e.preventDefault(); const o = { title: $('#mT').value.trim().slice(0, 80), kind: optsVal('mK'), note: $('#mN').value.trim().slice(0, 140) || null }; if (!o.title) return; try { if (mv) { await api.update('movies', { id: mv.id }, o); Object.assign(mv, o); } else S.movies.push(await api.insert('movies', o)); closeModal(); render(); } catch (err) { toast('No se ha podido guardar: ' + err.message); } };
  });
}
function openSettings() {
  const set = S.settings[0] || {};
  let col = me.color, both = set.both_color || '#7b1e2e';
  const sw = (id, cur) => `<div class="swatches" id="${id}">${[...new Set([...PALETTE, '#7b1e2e', cur])].map((c) => `<button type="button" data-c="${c}" style="--c:${c}" aria-label="Color ${c}" aria-pressed="${c === cur}"></button>`).join('')}</div>`;
  openModal(`<form id="fS"><h2>Ajustes</h2>
    <label class="f" for="sN">Tu nombre</label><input class="f" id="sN" maxlength="24" value="${esc(me.name)}">
    <label class="f">Tu color</label>${sw('sC', col)}
    <label class="f">Color de las cosas de los dos</label>${sw('sB', both)}
    ${partner ? '' : `<div class="install" style="margin-top:16px">Código para que tu pareja se una: <b style="font-size:18px;letter-spacing:.08em">${esc(set.invite_code || '')}</b><br>Que abra la app, cree su cuenta y escriba este código.</div>`}
    <h2 style="font-size:18px;margin-top:18px">Apariencia <span class="small mute b">(solo en este dispositivo)</span></h2>
    <label class="f">Color de la app</label>
    <div class="swatches" id="acc">${ACCENTS.map(([c, n]) => `<button type="button" data-act="accent" data-v="${c}" style="--c:${c}" title="${n}" aria-label="${n}" aria-pressed="${(LS.get('duo.accent', '#7b1e2e') || '#7b1e2e').toLowerCase() === c}"></button>`).join('')}
      <label title="Otro color" style="display:inline-flex;align-items:center;gap:6px" class="small b">Otro<input type="color" id="accCustom" value="${esc(LS.get('duo.accent', '#7b1e2e'))}" style="width:44px;height:44px;padding:0;border:0;background:none"></label></div>
    <label class="f">Imagen de fondo</label>
    <div class="row"><label class="btn2" style="display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:999px;font-weight:800;cursor:pointer">Elegir imagen<input type="file" accept="image/*" id="bgFile" hidden></label>
      ${LS.get('duo.bg', null) ? '<button type="button" class="btn2" data-act="bgOff">Quitar fondo</button>' : ''}</div>
    ${LS.get('duo.bg', null) ? `<label class="f" for="bgOp">Intensidad del fondo</label><input id="bgOp" type="range" min="0.1" max="0.9" step="0.05" value="${LS.get('duo.bgop', 0.35)}" style="width:100%">` : ''}
    <h2 style="font-size:18px;margin-top:18px">🧠 Fotos de la Memoria</h2>
    <p class="small mute" style="margin:4px 0 8px">Las fotos con las que se juega a la Memoria en Juegos. Las que pongas le salen también a ${esc(partner ? partner.name : 'tu pareja')}.</p>
    <button type="button" class="btn2" id="memoSet">Elegir fotos (${S.memo_cards.length})</button>
    <h2 style="font-size:18px;margin-top:18px">🌸 Pétalo, tu diario</h2>
    <p class="small mute" style="margin:4px 0 8px">Cambia entre Dúo y Pétalo con el botón «💞 Dúo · 🌸 Pétalo» de arriba. Se abre aquí mismo, con tu misma cuenta.</p>
    <h2 style="font-size:18px;margin-top:18px">Spotify</h2>
    <div class="row">${spOf(me.id)?.connected ? '<span class="b" style="color:var(--ok)">Conectado<span id="spWho" class="mute" style="font-weight:700"></span></span><button type="button" class="btn2" data-act="spOff">Desconectar</button>' : '<span class="mute b">Sin conectar</span><button type="button" class="btn" data-act="spConnect">Conectar mi Spotify</button>'}</div>
    ${spOf(me.id)?.connected ? `<div class="row" style="margin-top:10px;justify-content:space-between;flex-wrap:nowrap"><span class="small b">Canciones dedicadas a: <span class="mute">${esc(spOf(me.id)?.playlist_name || 'ninguna lista')}</span></span><button type="button" class="btn2" data-act="plPick">Elegir lista</button></div>` : ''}
    <label class="row b" style="margin-top:12px;gap:10px;cursor:pointer;flex-wrap:nowrap"><input type="checkbox" id="sMus" ${me.music_alerts !== false ? 'checked' : ''} style="width:22px;height:22px;flex:none;accent-color:var(--wine)"><span>Avisarme cuando ${esc(partner ? partner.name : 'mi pareja')} ponga música</span></label>
    <p class="small mute" style="margin:4px 0 0">Como mucho un aviso por hora, solo cuando empieza a escuchar tras un rato sin música.</p>
    <h2 style="font-size:18px;margin-top:18px">Avisos</h2>
    <label class="f">Avisos en este dispositivo</label>
    <div class="row">${pushState === 'on' ? '<span class="b" style="color:var(--ok)">Activados</span><button type="button" class="btn2" data-act="pushTest">Probar</button><button type="button" class="btn2" data-act="pushOff">Desactivar</button>'
      : pushState === 'off' ? '<span class="mute b">Desactivados</span><button type="button" class="btn" data-act="pushOn">Activar</button>'
      : pushState === 'denied' ? '<span class="mute b">Bloqueados en los ajustes del sistema</span>'
      : pushState === 'needs-install' ? '<span class="mute b">Añade la app a la pantalla de inicio para poder activarlos</span>'
      : '<span class="mute b">Este navegador no admite avisos</span>'}</div>
    ${api.mode === 'demo' ? '<div class="install" style="margin-top:16px">Modo de prueba: los datos solo están en este navegador.<div class="row" style="margin-top:8px"><button type="button" class="btn2" id="dSwitch">Ver como la otra persona</button><button type="button" class="btn2" id="dReset">Borrar datos de prueba</button></div></div>' : ''}
    <p class="small mute" style="margin:14px 0 0">Versión ${esc(APP_VERSION)}</p>
    <div class="foot"><button type="button" class="danger" id="sOut">Cerrar sesión</button><button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`,
  (m) => {
    $('#memoSet').onclick = () => memoManager();
    if ($('#spWho')) api.spotifyMe().then((r) => { const el = $('#spWho'); if (el && r && r.name) el.textContent = ' como ' + r.name; else if (el && r && r.error) el.textContent = ' (Spotify no responde: ' + r.error + ')'; }).catch(() => {});
    const pickSw = (id, set) => { $(`#${id}`).onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; set(b.dataset.c); for (const x of $(`#${id}`).children) x.setAttribute('aria-pressed', String(x === b)); }; };
    pickSw('sC', (c) => { col = c; }); pickSw('sB', (c) => { both = c; });
    const ac = $('#accCustom'); if (ac) ac.oninput = () => { LS.set('duo.accent', ac.value); applyLook(); };
    const bf = $('#bgFile'); if (bf) bf.onchange = async () => { const f = bf.files[0]; if (f) { await pickBackground(f); closeModal(); openSettings(); } };
    const mu = $('#sMus'); if (mu) mu.onchange = async () => { const v = mu.checked; try { await api.update('members', { id: me.id }, { music_alerts: v }); me.music_alerts = v; toast(v ? 'Te avisaré cuando ponga música' : 'Ya no te avisaré de la música'); } catch (err) { mu.checked = !v; toast('No se ha podido guardar: ' + err.message); } };
    const bo = $('#bgOp'); if (bo) bo.oninput = () => { LS.set('duo.bgop', Number(bo.value)); applyLook(); };
    $('#sOut').onclick = async () => { await api.signOut(); location.reload(); };
    if ($('#dSwitch')) { $('#dSwitch').onclick = () => { api.switchUser(); location.reload(); }; $('#dReset').onclick = () => { api.reset(); location.reload(); }; }
    $('#fS').onsubmit = async (e) => {
      e.preventDefault();
      const name = $('#sN').value.trim().slice(0, 24) || me.name;
      try {
        await api.update('members', { id: me.id }, { name, color: col }); Object.assign(me, { name, color: col });
        if (both !== set.both_color) { await api.update('settings', { id: 1 }, { both_color: both }); set.both_color = both; }
        closeModal(); route();
      } catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

/* ================= toast ================= */
let tT = null, undoFn = null;
function toast(msg, undo) {
  $('#toastMsg').textContent = msg; undoFn = undo || null; $('#toastBtn').hidden = !undo; $('#toast').hidden = false;
  clearTimeout(tT); tT = setTimeout(() => { $('#toast').hidden = true; undoFn = null; }, 5000);
}
$('#toastBtn').onclick = async () => { const f = undoFn; $('#toast').hidden = true; undoFn = null; if (f) { try { await f(); } catch (err) { toast('No se ha podido deshacer'); } } };

/* ================= avisos (push) ================= */
let pushState = 'unsupported';
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushCapable = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64ToBytes = (s) => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, rej) => setTimeout(() => rej(new Error('El servicio de la app no está listo')), 8000))]);
async function refreshPushState() {
  try {
    if (!pushCapable()) pushState = isIOS && !isStandalone() ? 'needs-install' : 'unsupported';
    else if (Notification.permission === 'denied') pushState = 'denied';
    else {
      const reg = await swReady(), sub = await reg.pushManager.getSubscription();
      if (sub && Notification.permission === 'granted') { await api.savePush(sub).catch(() => {}); pushState = 'on'; }
      else pushState = 'off';
    }
  } catch { pushState = pushCapable() ? 'off' : 'unsupported'; }
  if (view === 'hoy') render();
}
async function enablePush() {
  if (!pushCapable()) { toast(isIOS ? 'Primero añade la app a la pantalla de inicio y ábrela desde el icono' : 'Este navegador no admite avisos'); return; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { pushState = perm === 'denied' ? 'denied' : 'off'; render(); return toast('Sin permiso no puedo mandarte avisos'); }
  const reg = await swReady();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) });
  await api.savePush(sub);
  pushState = 'on'; render();
  toast('Avisos activados en este dispositivo');
}
async function disablePush() {
  try { const reg = await swReady(), sub = await reg.pushManager.getSubscription(); if (sub) { await api.removePush(sub.endpoint); await sub.unsubscribe(); } } catch {}
  pushState = 'off'; render(); toast('Avisos desactivados en este dispositivo');
}
function pushCard() {
  if (pushState === 'on' || pushState === 'unsupported') return '';
  const txt = pushState === 'needs-install' ? 'Para recibir avisos en el iPhone, primero añade la app a la pantalla de inicio y ábrela desde el icono.'
    : pushState === 'denied' ? 'Los avisos están bloqueados para esta app. Actívalos en los ajustes del sistema (Notificaciones) y vuelve a abrirla.'
    : 'Activa los avisos para enterarte de los toques, de cuándo sube su foto y de los recordatorios, aunque tengas la app cerrada.';
  return `<section class="card" style="border:2px solid var(--wine)"><h2>Avisos</h2><p class="small mute b" style="margin:6px 0 10px">${txt}</p>${pushState === 'off' ? '<button class="btn btn-wide" data-act="pushOn">Activar avisos</button>' : ''}</section>`;
}

/* ================= service worker ================= */
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const had = !!navigator.serviceWorker.controller; let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  // Si hay una versión nueva publicada, recarga al volver a la app
  const checkVersion = async () => { try { const v = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()); if (v.version && v.version !== APP_VERSION && !reloading) { reloading = true; location.reload(); } } catch {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
  checkVersion();
}
