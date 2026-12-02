// Pétalo · diario de cada uno, compartiendo lo que cada uno elija.
import { createApi, TABLES, keyOf } from './api.js';
import { VAPID_PUBLIC_KEY } from '../../js/config.js';

const VERSION = '2026.12.02-1';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5, SHIFT = 4 * 36e5; // el día cambia a las 4:00, como en Dúo
const calDn = (t) => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const dn = (t) => calDn(new Date(t).getTime() - SHIFT);
const today = () => dn(Date.now());
const dDate = (n) => { const d = new Date(n * DAY); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12); };
const dayStr = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const strDn = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const rnd = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const isTouch = () => matchMedia('(pointer: coarse)').matches;

const MOODS = [['genial', '😄', 'Genial', '#2e9d5b'], ['bien', '🙂', 'Bien', '#7cbf55'], ['normal', '😐', 'Normal', '#c9b458'], ['cansado', '😴', 'Cansad@', '#8a7fc0'], ['regular', '😕', 'Regular', '#e08a3c'], ['mal', '😢', 'Mal', '#c2413b']];
const WEATHER = [['sol', '☀️', 'Sol'], ['nubes', '⛅', 'Algo de nubes'], ['nublado', '☁️', 'Nublado'], ['lluvia', '🌧️', 'Lluvia'], ['tormenta', '⛈️', 'Tormenta'], ['nieve', '❄️', 'Nieve'], ['niebla', '🌫️', 'Niebla'], ['viento', '💨', 'Viento']];
const SECTIONS = [['weather', '🌤️', 'El tiempo'], ['sleep', '🌙', 'Sueño'], ['water', '💧', 'Agua'], ['body', '⚡', 'Energía y estrés'], ['habits', '✅', 'Hábitos'], ['goals', '🎯', 'Objetivos del día'], ['gratitude', '🙏', 'Gratitud'], ['best', '⭐', 'Lo mejor del día'], ['text', '📖', 'Diario (texto)'], ['photos', '📷', 'Fotos']];
const HAB_COLORS = ['#f7a8c0', '#ec6f97', '#c3a9ec', '#9cc8f2', '#8fd3b6', '#f7d977', '#f8b38b', '#e59ad9'];
const PROMPTS = ['¿Qué te ha hecho sonreír hoy?', '¿Qué has aprendido hoy?', '¿Qué te gustaría recordar de este día dentro de un año?', 'Describe un momento bonito de hoy con todo detalle.', '¿Qué te ha preocupado hoy y cómo lo has llevado?', '¿Qué le dirías a tu yo de hace un año?', '¿Qué canción describe tu día?', '¿Qué has hecho hoy solo para ti?', '¿A quién te gustaría dar las gracias hoy y por qué?', '¿Qué es lo que más te ilusiona de esta semana?', 'Escribe tres cosas que te gustan de ti.', '¿Qué te ha costado hoy y qué has hecho para superarlo?', '¿Cuál ha sido el mejor momento con tu pareja esta semana?', '¿Qué plan te apetece hacer pronto?', '¿Cómo te has cuidado hoy?', '¿Qué te ha sorprendido hoy?', 'Si hoy fuera una película, ¿cómo se llamaría?', '¿Qué olor, sabor o sonido te ha gustado hoy?', '¿Qué te gustaría soltar o dejar atrás?', '¿Qué sueño tienes ahora mismo?', '¿Qué conversación de hoy te ha dejado pensando?', '¿Qué harías mañana si no tuvieras ninguna obligación?', '¿De qué estás orgullosa u orgulloso hoy?', '¿Qué pequeño detalle ha hecho tu día mejor?', '¿Qué te dirías para darte ánimos ahora mismo?', '¿Cómo ha estado tu cuerpo hoy? ¿Qué necesita?', 'Escribe una carta corta a alguien que quieres.', '¿Qué rincón de tu ciudad te hace sentir bien?', '¿Qué hábito te está ayudando últimamente?', '¿Qué te ha hecho reír hoy?'];

let api, user, me, partner, view = 'hoy';
const S = Object.fromEntries(TABLES.map((t) => [t, []]));
let urls = {};
const ui = { day: 0, pday: 0, month: 0, pmonth: 0, mode: 'dia', pmode: 'dia' };

/* ---------------- arranque ---------------- */
applyTheme();
boot();
async function boot() {
  try { api = await createApi(); } catch { return gate('<p>No se ha podido cargar. Revisa la conexión.</p>'); }
  user = await api.session().catch(() => null);
  if (!user) return loginView();
  enter();
}
async function enter() {
  try { await loadAll(); } catch (e) { return gate(`<p>No llego a los datos: ${esc(e.message)}</p>`); }
  me = S.members.find((m) => m.id === user.id);
  if (!me) return gate(`<p class="b">Esta cuenta aún no está en Dúo.</p><p class="mute">Entra primero en Dúo con este correo y únete a tu pareja; luego vuelve aquí.</p><button class="btn2" id="out">Salir</button>`, () => { $('#out').onclick = async () => { await api.signOut(); location.reload(); }; });
  partner = S.members.find((m) => m.id !== me.id) || null;
  if (!mySettings()) { try { S.journal_settings.push(await api.upsert('journal_settings', { user_id: me.id })); } catch {} }
  $('#gate').innerHTML = ''; $('#app').hidden = false;
  api.onChange(onRemote);
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshAll(); });
  setInterval(() => { if (!typing()) render(); }, 60e3);
  route();
  registerSW();
}
async function loadAll() { const res = await Promise.all(TABLES.map((t) => api.loadTable(t))); TABLES.forEach((t, i) => { S[t] = res[i]; }); await loadUrls(); }
async function loadUrls() { const p = S.journal_photos.map((x) => x.path).filter((x) => !urls[x]); if (p.length) Object.assign(urls, await api.urls(p).catch(() => ({}))); }
async function refreshAll() { try { await loadAll(); if (!typing()) render(); } catch {} }
let pend = new Set(), remoteT = null;
function onRemote(t) {
  pend.add(t); clearTimeout(remoteT);
  remoteT = setTimeout(async () => { const ts = [...pend]; pend = new Set(); try { await Promise.all(ts.map(async (x) => { S[x] = await api.loadTable(x); })); await loadUrls(); } catch {} if (!typing()) render(); }, 600);
}
const typing = () => { const a = document.activeElement; return a && $('#view').contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== 'checkbox'; };

function gate(html, after) { $('#app').hidden = true; $('#gate').innerHTML = `<div class="gate"><div class="box"><div class="logo">🌸</div><h1>Pétalo</h1>${html}</div></div>`; if (after) after(); }
function loginView() {
  gate(`<p class="mute b" style="margin-top:0">Tu diario. Con la misma cuenta que Dúo.</p>
    <form id="fIn" style="text-align:left"><label class="f-l" for="em">Correo</label><input class="f" id="em" type="email" autocomplete="email" required>
    <label class="f-l" for="pw">Contraseña</label><input class="f" id="pw" type="password" autocomplete="current-password" required>
    <p class="small mute" id="err" style="min-height:18px"></p><button class="btn btn-wide">Entrar</button></form>`, () => {
    $('#fIn').onsubmit = async (e) => {
      e.preventDefault(); $('#err').textContent = '';
      try { await api.signIn($('#em').value.trim(), $('#pw').value); user = await api.session(); enter(); }
      catch (err) { $('#err').textContent = /invalid/i.test(err.message) ? 'Correo o contraseña incorrectos (son los mismos de Dúo).' : err.message; }
    };
  });
}

/* ---------------- navegación ---------------- */
const TABS = () => [['hoy', '🌸', 'Hoy'], ['mes', '📊', 'Mes'], ['otro', '💞', partner ? partner.name : 'Pareja'], ['ajustes', '⚙️', 'Ajustes']];
function route() { const h = location.hash.slice(1); view = TABS().some((t) => t[0] === h) ? h : 'hoy'; render(); window.scrollTo(0, 0); }
function render() {
  const nav = TABS().map(([k, e, l]) => `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}><span aria-hidden="true">${e}</span>${esc(l)}</a>`).join('');
  $('#tabs').innerHTML = nav; $('#sideLinks').innerHTML = nav;
  const v = { hoy: () => vDayPage(me.id, ui.day, true), mes: () => vMonthPage(me.id, 'month'), otro: vOtro, ajustes: vSettings }[view];
  $('#view').innerHTML = v();
  bindView();
}

/* ---------------- datos del día ---------------- */
const mySettings = () => S.journal_settings.find((s) => s.user_id === me.id);
const shareOf = (k) => !!(mySettings()?.share || {})[k];
const entry = (uid, ds, kind) => S.journal_entries.find((e) => e.user_id === uid && e.day === ds && e.kind === kind);
const dataOf = (uid, ds, kind) => entry(uid, ds, kind)?.data || {};
const moodsOf = (uid, ds) => S.moods.filter((x) => x.user_id === uid && x.day === ds).sort((a, b) => a.at.localeCompare(b.at));
const moodInfo = (k) => MOODS.find((m) => m[0] === k);
const fem = (uid) => /[aа]$/i.test((S.members.find((m) => m.id === uid) || {}).name || '');
const moodLabel = (k, uid) => (moodInfo(k)?.[2] || k).replace('@', fem(uid) ? 'a' : 'o');
const habitsOf = (uid) => S.habits.filter((h) => h.user_id === uid && !h.archived).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
const isoDow = (n) => { const d = dDate(n).getDay(); return d === 0 ? 7 : d; };
const checked = (hid, ds) => S.habit_checks.some((c) => c.habit_id === hid && c.day === ds);
const habitStreak = (h) => { let n = today(), c = 0; if (!checked(h.id, dayStr(n))) n--; for (let i = 0; i < 400; i++, n--) { if (!(h.days || []).includes(isoDow(n))) continue; if (checked(h.id, dayStr(n))) c++; else break; } return c; };
const photosOf = (uid, ds) => S.journal_photos.filter((p) => p.user_id === uid && p.day === ds).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
const nameOf = (uid) => (S.members.find((m) => m.id === uid) || {}).name || '';

const saveTimers = {};
function saveEntry(kind, ds, data, opts = {}) {
  const cur = entry(me.id, ds, kind);
  const shared = opts.shared ?? (cur ? (['text'].includes(kind) ? cur.shared : shareOf(kind)) : shareOf(kind));
  const row = { user_id: me.id, day: ds, kind, data, shared, updated_at: new Date().toISOString() };
  if (cur) Object.assign(cur, row); else S.journal_entries.push(row);
  const key = kind + ds; clearTimeout(saveTimers[key]);
  const st = $(`[data-saved="${kind}"]`); if (st) st.textContent = 'Guardando…';
  saveTimers[key] = setTimeout(async () => {
    try { await api.upsert('journal_entries', row); const s2 = $(`[data-saved="${kind}"]`); if (s2) s2.textContent = 'Guardado ✓'; }
    catch (err) { toast('No se ha podido guardar: ' + err.message); }
  }, opts.now ? 0 : 700);
}

/* ---------------- vista del día ---------------- */
function dayHead(n, isMe) {
  const d = dDate(n), isToday = n === today();
  return `<div class="dayhead"><div><div class="d">${isToday ? 'Hoy' : cap(DIA[d.getDay()])} ${isToday ? '· ' + d.getDate() + ' de ' + MES[d.getMonth()] : d.getDate() + ' de ' + MES[d.getMonth()]}</div>
    <div class="sub">${isToday ? cap(DIA[d.getDay()]) : d.getFullYear()}${isMe ? '' : ' · diario de ' + esc(partner ? partner.name : '')}</div></div>
    <div class="nav2"><button class="btn2 sq" data-act="${isMe ? 'dayPrev' : 'pdayPrev'}" aria-label="Día anterior">‹</button>${!isToday ? `<button class="btn2" data-act="${isMe ? 'dayToday' : 'pdayToday'}">Hoy</button>` : ''}<button class="btn2 sq" data-act="${isMe ? 'dayNext' : 'pdayNext'}" aria-label="Día siguiente" ${isToday ? 'disabled' : ''}>›</button></div></div>`;
}
const shareBtn = (kind, ds) => {
  if (!partner) return '';
  const on = ['text', 'photos'].includes(kind) ? dayShared(kind, ds) : shareOf(kind);
  return `<button class="share${on ? ' on' : ''}" data-act="share" data-k="${kind}" data-d="${ds}" title="${on ? 'Lo puede ver ' + esc(partner.name) : 'Solo lo ves tú'}">${on ? '👁 Lo ve ' + esc(partner.name) : '🔒 Solo tú'}</button>`;
};
function dayShared(kind, ds) {
  if (kind === 'text') { const e = entry(me.id, ds, 'text'); return e ? e.shared : shareOf('text'); }
  const ph = photosOf(me.id, ds); return ph.length ? ph.every((p) => p.shared) : shareOf('photos');
}
const cardHead = (emoji, title, kind, ds, extra = '') => `<div class="row sb"><h2><span class="e" aria-hidden="true">${emoji}</span>${title}</h2><div class="row" style="gap:6px">${extra}${kind ? shareBtn(kind, ds) : ''}</div></div>`;

function vDayPage(uid, off, edit) {
  const n = today() + off, ds = dayStr(n);
  if (!edit) return vDayRead(uid, n);
  const prompt = PROMPTS[n % PROMPTS.length];
  const mood = moodsOf(uid, ds), last = mood.slice(-1)[0], isToday = n === today();
  const w = dataOf(uid, ds, 'weather'), sl = dataOf(uid, ds, 'sleep'), wa = dataOf(uid, ds, 'water'), bo = dataOf(uid, ds, 'body');
  const go = dataOf(uid, ds, 'goals').items || [], gr = dataOf(uid, ds, 'gratitude').items || [], be = dataOf(uid, ds, 'best').t || '', tx = dataOf(uid, ds, 'text').t || '';
  const hs = habitsOf(uid).filter((h) => (h.days || []).includes(isoDow(n)));
  const hrs = sleepHours(sl);
  return `${dayHead(n, true)}
  <div class="prompt">✍️ ${esc(prompt)}</div>
  <div class="grid two">
    <section class="card">${cardHead('💗', isToday ? '¿Cómo estás ahora?' : 'Ánimo', null, ds, partner ? '<span class="small mute b">lo veis los dos</span>' : '')}
      ${isToday ? `<div class="moods">${MOODS.map(([k, e]) => `<button data-act="mood" data-v="${k}" aria-pressed="${last?.mood === k}"><span aria-hidden="true">${e}</span><small>${esc(moodLabel(k, uid))}</small></button>`).join('')}</div>` : ''}
      ${mood.length ? `<div class="mchips">${mood.map((x) => `<span class="mchip"><i>${moodInfo(x.mood)?.[1] || '•'}</i>${hhmm(x.at)}</span>`).join('')}</div>` : `<p class="small mute" style="margin:8px 0 0">${isToday ? 'Púlsalo cada vez que cambies: se guarda con la hora (y sale también en Dúo).' : 'Sin ánimo apuntado este día.'}</p>`}
    </section>
    <section class="card">${cardHead('🌤️', 'El tiempo', 'weather', ds, isToday ? '<button class="lnk small" data-act="autoWeather">Rellenar</button>' : '')}
      <div class="chips" style="margin-top:10px">${WEATHER.map(([k, e, l]) => `<button class="chip" data-act="weather" data-v="${k}" aria-pressed="${w.w === k}" title="${l}">${e} ${l}</button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><label class="small b" for="temp">Temperatura</label><input class="time" id="temp" type="number" inputmode="numeric" data-in="temp" value="${esc(w.temp ?? '')}" placeholder="°C" style="width:90px"> <span class="small mute b">°C</span></div>
    </section>
    <section class="card">${cardHead('🌙', 'Sueño', 'sleep', ds)}
      <div class="kv" style="margin-top:10px"><label class="small b" for="sf">Me acosté</label><input class="time" id="sf" type="time" data-in="sleepFrom" value="${esc(sl.from || '')}">
      <label class="small b" for="st">Me levanté</label><input class="time" id="st" type="time" data-in="sleepTo" value="${esc(sl.to || '')}"></div>
      <div class="row sb" style="margin-top:10px"><span class="small b">Calidad</span><div class="scale">${[1, 2, 3, 4, 5].map((i) => `<button data-act="sleepQ" data-v="${i}" class="${(sl.q || 0) >= i ? '' : 'off'}" aria-label="${i} de 5">🌙</button>`).join('')}</div></div>
      <p class="small b mute" style="margin:8px 0 0" id="sleepH">${hrs ? `Has dormido ${fmtH(hrs)}` : ''}</p>
    </section>
    <section class="card">${cardHead('💧', 'Agua', 'water', ds, `<span class="small b mute">${wa.n || 0}/8</span>`)}
      <div class="glasses" style="margin-top:10px">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<button data-act="water" data-v="${i}" class="${(wa.n || 0) >= i ? 'on' : ''}" aria-label="${i} vasos">💧</button>`).join('')}</div>
    </section>
    <section class="card">${cardHead('⚡', 'Energía y estrés', 'body', ds)}
      <div class="row sb" style="margin-top:10px"><span class="small b">Energía</span><div class="scale">${[1, 2, 3, 4, 5].map((i) => `<button data-act="energy" data-v="${i}" class="${(bo.energy || 0) >= i ? '' : 'off'}" aria-label="Energía ${i} de 5">⚡</button>`).join('')}</div></div>
      <div class="row sb" style="margin-top:8px"><span class="small b">Estrés</span><div class="scale">${[1, 2, 3, 4, 5].map((i) => `<button data-act="stress" data-v="${i}" class="${(bo.stress || 0) >= i ? '' : 'off'}" aria-label="Estrés ${i} de 5">🌀</button>`).join('')}</div></div>
    </section>
    <section class="card">${cardHead('✅', 'Hábitos', 'habits', ds, '<button class="lnk small" data-act="habits">Editar</button>')}
      <div class="habits">${hs.length ? hs.map((h) => { const on = checked(h.id, ds), s = habitStreak(h); return `<button class="hab${on ? ' on' : ''}" data-act="habit" data-id="${esc(h.id)}" style="--hc:${esc(h.color || '#ec6f97')}" aria-pressed="${on}"><span class="ck">${on ? '✓' : ''}</span><span class="em" aria-hidden="true">${esc(h.emoji || '•')}</span>${esc(h.name)}${s > 1 ? `<span class="st">🔥 ${s}</span>` : ''}</button>`; }).join('') : `<p class="small mute" style="margin:0">${habitsOf(uid).length ? 'Hoy no toca ninguno.' : 'Añade los hábitos que quieras seguir: beber agua, leer, skincare, gimnasio…'}</p><button class="btn2" data-act="habits">Añadir hábitos</button>`}</div>
    </section>
    <section class="card">${cardHead('🎯', 'Objetivos del día', 'goals', ds)}
      <div class="list3">${[0, 1, 2].map((i) => `<div class="goal${go[i]?.done ? ' done' : ''}"><input type="checkbox" data-act="goalDone" data-i="${i}" ${go[i]?.done ? 'checked' : ''} aria-label="Hecho"><input class="f" data-in="goal" data-i="${i}" maxlength="120" value="${esc(go[i]?.t || '')}" placeholder="Objetivo ${i + 1}"></div>`).join('')}</div>
    </section>
    <section class="card">${cardHead('🙏', 'Gratitud', 'gratitude', ds)}
      <div class="list3">${[0, 1, 2].map((i) => `<input class="f" data-in="grat" data-i="${i}" maxlength="160" value="${esc(gr[i] || '')}" placeholder="Hoy agradezco…" style="margin:0">`).join('')}</div>
    </section>
  </div>
  <section class="card" style="margin-top:14px">${cardHead('⭐', 'Lo mejor del día', 'best', ds)}
    <input class="f" data-in="best" maxlength="200" value="${esc(be)}" placeholder="Una frase sobre lo mejor de hoy" style="margin-top:10px">
  </section>
  <section class="card" style="margin-top:14px">${cardHead('📖', 'Querido diario…', 'text', ds)}
    <textarea class="f journal" data-in="text" rows="8" maxlength="20000" placeholder="${esc(prompt)}" style="margin-top:10px">${esc(tx)}</textarea>
    <div class="row sb"><span class="saved" data-saved="text"></span><span class="small mute b">${tx ? plural(tx.trim().split(/\s+/).length, 'palabra', 'palabras') : ''}</span></div>
    <div class="row sb" style="margin-top:12px"><h2><span class="e" aria-hidden="true">📷</span>Fotos del día</h2>${shareBtn('photos', ds)}</div>
    <div class="photos">${photosOf(uid, ds).map((p) => `<div class="ph">${urls[p.path] ? `<img src="${esc(urls[p.path])}" alt="Foto del diario" data-zoom="${esc(urls[p.path])}" loading="lazy">` : ''}<button data-act="photoDel" data-id="${esc(p.id)}" aria-label="Borrar foto">×</button></div>`).join('')}<label class="add" aria-label="Añadir foto">＋<input type="file" accept="image/*" multiple data-in="photo" hidden></label></div>
  </section>`;
}
const sleepHours = (sl) => { if (!sl.from || !sl.to) return 0; const [a, b] = sl.from.split(':').map(Number), [c, d] = sl.to.split(':').map(Number); let m = (c * 60 + d) - (a * 60 + b); if (m <= 0) m += 1440; return m / 60; };
const fmtH = (h) => `${Math.floor(h)} h${Math.round((h % 1) * 60) ? ' ' + Math.round((h % 1) * 60) + ' min' : ''}`;

function vDayRead(uid, n) {
  const ds = dayStr(n), name = nameOf(uid);
  const mood = moodsOf(uid, ds), w = entry(uid, ds, 'weather'), sl = entry(uid, ds, 'sleep'), wa = entry(uid, ds, 'water'), bo = entry(uid, ds, 'body');
  const go = entry(uid, ds, 'goals'), gr = entry(uid, ds, 'gratitude'), be = entry(uid, ds, 'best'), tx = entry(uid, ds, 'text');
  const hs = habitsOf(uid), ph = photosOf(uid, ds);
  const cards = [];
  if (mood.length) cards.push(`<section class="card"><h2>💗 Ánimo</h2><div class="mchips">${mood.map((x) => `<span class="mchip"><i>${moodInfo(x.mood)?.[1] || '•'}</i>${hhmm(x.at)} · ${esc(moodLabel(x.mood, uid))}</span>`).join('')}</div>${mood.filter((x) => x.note).map((x) => `<p class="small mute" style="margin:6px 0 0">${hhmm(x.at)} · «${esc(x.note)}»</p>`).join('')}</section>`);
  if (w && (w.data.w || w.data.temp != null)) { const wi = WEATHER.find((x) => x[0] === w.data.w); cards.push(`<section class="card"><h2>🌤️ El tiempo</h2><p class="tagline" style="margin:10px 0 0">${wi ? wi[1] + ' ' + wi[2] : ''}${w.data.temp != null && w.data.temp !== '' ? ' · ' + esc(w.data.temp) + ' °C' : ''}</p></section>`); }
  if (sl && sleepHours(sl.data)) cards.push(`<section class="card"><h2>🌙 Sueño</h2><p class="b" style="margin:8px 0 0">${fmtH(sleepHours(sl.data))} · de ${esc(sl.data.from)} a ${esc(sl.data.to)}</p>${sl.data.q ? `<p style="margin:4px 0 0">${'🌙'.repeat(sl.data.q)}</p>` : ''}</section>`);
  if (wa && wa.data.n) cards.push(`<section class="card"><h2>💧 Agua</h2><p style="margin:8px 0 0;font-size:22px">${'💧'.repeat(wa.data.n)}</p></section>`);
  if (bo && (bo.data.energy || bo.data.stress)) cards.push(`<section class="card"><h2>⚡ Energía y estrés</h2><p style="margin:8px 0 0">Energía ${'⚡'.repeat(bo.data.energy || 0)}<br>Estrés ${'🌀'.repeat(bo.data.stress || 0)}</p></section>`);
  if (hs.length) { const due = hs.filter((h) => (h.days || []).includes(isoDow(n))); if (due.length) cards.push(`<section class="card"><h2>✅ Hábitos</h2><div class="habits">${due.map((h) => { const on = checked(h.id, ds); return `<div class="hab${on ? ' on' : ''}" style="--hc:${esc(h.color || '#ec6f97')}"><span class="ck">${on ? '✓' : ''}</span><span class="em">${esc(h.emoji || '•')}</span>${esc(h.name)}</div>`; }).join('')}</div></section>`); }
  if (go && (go.data.items || []).some((x) => x && x.t)) cards.push(`<section class="card"><h2>🎯 Objetivos</h2><div class="list3">${go.data.items.filter((x) => x && x.t).map((x) => `<div class="b">${x.done ? '✅' : '⬜'} ${esc(x.t)}</div>`).join('')}</div></section>`);
  if (gr && (gr.data.items || []).some(Boolean)) cards.push(`<section class="card"><h2>🙏 Gratitud</h2><div class="list3">${gr.data.items.filter(Boolean).map((x) => `<div class="b">· ${esc(x)}</div>`).join('')}</div></section>`);
  if (be && be.data.t) cards.push(`<section class="card"><h2>⭐ Lo mejor del día</h2><p class="hand" style="font-size:26px;margin:6px 0 0;color:var(--pinkInk)">${esc(be.data.t)}</p></section>`);
  const big = [];
  if (tx && tx.data.t) big.push(`<section class="card" style="margin-top:14px"><h2>📖 Querido diario…</h2><p style="white-space:pre-wrap;line-height:1.6;margin:10px 0 0">${esc(tx.data.t)}</p></section>`);
  if (ph.length) big.push(`<section class="card" style="margin-top:14px"><h2>📷 Fotos</h2><div class="photos">${ph.map((p) => `<div class="ph">${urls[p.path] ? `<img src="${esc(urls[p.path])}" alt="Foto de ${esc(name)}" data-zoom="${esc(urls[p.path])}" loading="lazy">` : ''}</div>`).join('')}</div></section>`);
  return `${dayHead(n, false)}${cards.length || big.length ? `<div class="grid two">${cards.join('')}</div>${big.join('')}` : `<div class="card empty">${esc(name)} no ha compartido nada de este día.</div>`}`;
}

/* ---------------- mes ---------------- */
function monthRange(off) { const t = dDate(today()), first = new Date(t.getFullYear(), t.getMonth() + off, 1, 12); const a = dn(first), b = dn(new Date(first.getFullYear(), first.getMonth() + 1, 1, 12)) - 1; return { first, a, b, days: b - a + 1 }; }
const dominantMood = (uid, ds) => { const l = moodsOf(uid, ds); if (!l.length) return null; const c = {}; for (const x of l) c[x.mood] = (c[x.mood] || 0) + 1; const m = Math.max(...Object.values(c)); return l.slice().reverse().find((x) => c[x.mood] === m).mood; };
function donut(parts) {
  const tot = parts.reduce((s, p) => s + p[1], 0); if (!tot) return '';
  let a = 0; const R = 42, C = 2 * Math.PI * R;
  return `<svg viewBox="0 0 110 110" width="120" height="120" role="img" aria-label="Reparto">${parts.map(([, v, col]) => { const len = v / tot * C, s = `<circle cx="55" cy="55" r="${R}" fill="none" stroke="${col}" stroke-width="18" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-a}" transform="rotate(-90 55 55)"/>`; a += len; return s; }).join('')}<text x="55" y="61" text-anchor="middle" font-size="18" font-weight="900" fill="currentColor">${tot}</text></svg>`;
}
function vMonthPage(uid, which) {
  const isMe = uid === me.id, off = isMe ? ui.month : ui.pmonth, { first, a, b, days } = monthRange(off);
  const lead = (first.getDay() + 6) % 7, ds = (i) => dayStr(a + i);
  const head = `<div class="dayhead"><div><div class="d">${cap(MES[first.getMonth()])}</div><div class="sub">${first.getFullYear()}${isMe ? '' : ' · ' + esc(nameOf(uid))}</div></div><div class="nav2"><button class="btn2 sq" data-act="${isMe ? 'monPrev' : 'pmonPrev'}" aria-label="Mes anterior">‹</button><button class="btn2 sq" data-act="${isMe ? 'monNext' : 'pmonNext'}" aria-label="Mes siguiente" ${off >= 0 ? 'disabled' : ''}>›</button></div></div>`;
  // ánimo
  const mc = {}; for (const x of S.moods) if (x.user_id === uid && strDn(x.day) >= a && strDn(x.day) <= b) mc[x.mood] = (mc[x.mood] || 0) + 1;
  const cal = `<div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="h">${d}</div>`).join('')}${'<div></div>'.repeat(lead)}${Array.from({ length: days }, (_, i) => { const m = dominantMood(uid, ds(i)), info = m && moodInfo(m); return `<button class="c${info ? ' has' : ''}${a + i === today() ? ' today' : ''}" style="${info ? 'background:' + info[3] : ''}" data-act="goDay" data-v="${a + i}" data-u="${isMe ? 'me' : 'p'}" aria-label="Día ${i + 1}">${info ? `<i>${info[1]}</i>` : i + 1}</button>`; }).join('')}</div>`;
  const moodCard = `<section class="card"><h2>💗 Ánimo del mes</h2><div style="margin-top:10px">${cal}</div>${Object.keys(mc).length ? `<div class="donut" style="margin-top:12px">${donut(MOODS.filter((m) => mc[m[0]]).map((m) => [m[0], mc[m[0]], m[3]]))}<div class="legend">${MOODS.filter((m) => mc[m[0]]).map((m) => `<div><i style="background:${m[3]}"></i>${m[1]} ${esc(moodLabel(m[0], uid))} · ${mc[m[0]]}</div>`).join('')}</div></div>` : ''}<button class="lnk small" style="margin-top:8px" data-act="pixels" data-u="${isMe ? 'me' : 'p'}">Ver el año en píxeles</button></section>`;
  // hábitos
  const hs = habitsOf(uid);
  const dayPct = Array.from({ length: days }, (_, i) => { const due = hs.filter((h) => (h.days || []).includes(isoDow(a + i))); return due.length ? due.filter((h) => checked(h.id, ds(i))).length / due.length : null; });
  const habitCard = hs.length ? `<section class="card"><h2>✅ Hábitos</h2>
    <div class="bars" aria-label="Porcentaje de hábitos por día">${dayPct.map((p, i) => `<span class="${p ? '' : 'z'}" style="height:${Math.max(2, (p || 0) * 100)}%" title="${i + 1}: ${p == null ? '—' : Math.round(p * 100) + '%'}"></span>`).join('')}</div><div class="axis"><span>1</span><span>${Math.ceil(days / 2)}</span><span>${days}</span></div>
    <div class="hgrid" style="margin-top:12px"><table><tbody>${hs.map((h) => { let due = 0, done = 0; const cells = Array.from({ length: days }, (_, i) => { const d = (h.days || []).includes(isoDow(a + i)), on = checked(h.id, ds(i)); if (d && a + i <= today()) { due++; if (on) done++; } return `<td class="${on ? 'on' : ''}" style="--hc:${esc(h.color || '#ec6f97')};${d ? '' : 'opacity:.35'}" title="${i + 1}"></td>`; }).join(''); return `<tr><th>${esc(h.emoji || '')} ${esc(h.name)}</th>${cells}<td class="pct">${due ? Math.round(done / due * 100) + '%' : '—'}</td></tr>`; }).join('')}</tbody></table></div></section>` : '';
  // sueño, agua, cuerpo, tiempo
  const sl = Array.from({ length: days }, (_, i) => sleepHours(dataOf(uid, ds(i), 'sleep')));
  const slv = sl.filter(Boolean), avg = (l) => l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0;
  const water = Array.from({ length: days }, (_, i) => dataOf(uid, ds(i), 'water').n || 0);
  const en = Array.from({ length: days }, (_, i) => dataOf(uid, ds(i), 'body').energy || 0).filter(Boolean), stv = Array.from({ length: days }, (_, i) => dataOf(uid, ds(i), 'body').stress || 0).filter(Boolean);
  const wc = {}; for (let i = 0; i < days; i++) { const w = dataOf(uid, ds(i), 'weather').w; if (w) wc[w] = (wc[w] || 0) + 1; }
  const sleepCard = slv.length ? `<section class="card"><h2>🌙 Sueño</h2><div class="stats"><div class="stat"><div class="n">${fmtH(avg(slv)).replace(' min', '′')}</div><div class="l">de media</div></div><div class="stat"><div class="n">${fmtH(Math.max(...slv)).replace(' min', '′')}</div><div class="l">la noche más larga</div></div><div class="stat"><div class="n">${slv.filter((x) => x >= 8).length}</div><div class="l">noches de 8 h o más</div></div></div><div class="bars">${sl.map((h, i) => `<span class="${h ? '' : 'z'}" style="height:${Math.min(100, h / 10 * 100)}%;background:var(--lilac)" title="${i + 1}: ${h ? fmtH(h) : '—'}"></span>`).join('')}</div><div class="axis"><span>1</span><span>${days}</span></div></section>` : '';
  const waterCard = water.some(Boolean) ? `<section class="card"><h2>💧 Agua</h2><div class="stats"><div class="stat"><div class="n">${avg(water.filter(Boolean)).toFixed(1)}</div><div class="l">vasos al día</div></div><div class="stat"><div class="n">${water.filter((x) => x >= 8).length}</div><div class="l">días con 8 vasos</div></div><div class="stat"><div class="n">${water.reduce((s, x) => s + x, 0)}</div><div class="l">vasos en total</div></div></div><div class="bars">${water.map((x, i) => `<span class="${x ? '' : 'z'}" style="height:${x / 8 * 100}%;background:var(--sky)" title="${i + 1}: ${x}"></span>`).join('')}</div></section>` : '';
  const bodyCard = en.length || stv.length ? `<section class="card"><h2>⚡ Energía y estrés</h2><div class="stats" style="grid-template-columns:1fr 1fr"><div class="stat"><div class="n">${avg(en).toFixed(1)}/5</div><div class="l">energía media</div></div><div class="stat"><div class="n">${avg(stv).toFixed(1)}/5</div><div class="l">estrés medio</div></div></div></section>` : '';
  const weatherCard = Object.keys(wc).length ? `<section class="card"><h2>🌤️ El tiempo</h2><div class="chips" style="margin-top:10px">${WEATHER.filter((w) => wc[w[0]]).map((w) => `<span class="tagline">${w[1]} ${plural(wc[w[0]], 'día', 'días')}</span>`).join('')}</div></section>` : '';
  // escritura
  const texts = S.journal_entries.filter((e) => e.user_id === uid && e.kind === 'text' && e.data.t && strDn(e.day) >= a && strDn(e.day) <= b);
  const bests = S.journal_entries.filter((e) => e.user_id === uid && e.kind === 'best' && e.data.t && strDn(e.day) >= a && strDn(e.day) <= b).sort((x, y) => x.day.localeCompare(y.day));
  const grat = S.journal_entries.filter((e) => e.user_id === uid && e.kind === 'gratitude' && strDn(e.day) >= a && strDn(e.day) <= b).reduce((s, e) => s + (e.data.items || []).filter(Boolean).length, 0);
  const words = texts.reduce((s, e) => s + e.data.t.trim().split(/\s+/).length, 0);
  const photos = S.journal_photos.filter((p) => p.user_id === uid && strDn(p.day) >= a && strDn(p.day) <= b).length;
  const writeCard = texts.length || bests.length || grat || photos ? `<section class="card"><h2>📖 Escritura</h2><div class="stats"><div class="stat"><div class="n">${texts.length}</div><div class="l">días escritos</div></div><div class="stat"><div class="n">${words}</div><div class="l">palabras</div></div><div class="stat"><div class="n">${grat}</div><div class="l">cosas agradecidas</div></div></div>${photos ? `<p class="small mute b" style="margin:8px 0 0">${plural(photos, 'foto', 'fotos')} en el diario</p>` : ''}${bests.length ? `<h3 style="font-size:15px;margin:14px 0 6px">⭐ Lo mejor de cada día</h3><div class="list3">${bests.map((e) => `<button class="hab" style="min-height:40px" data-act="goDay" data-v="${strDn(e.day)}" data-u="${isMe ? 'me' : 'p'}"><span class="small mute b" style="min-width:42px">${dDate(strDn(e.day)).getDate()} ${MES[dDate(strDn(e.day)).getMonth()].slice(0, 3)}</span>${esc(e.data.t)}</button>`).join('')}</div>` : ''}</section>` : '';
  const cards = [moodCard, habitCard, sleepCard, waterCard, bodyCard, weatherCard, writeCard].filter(Boolean);
  return `${head}<div class="grid two">${cards.join('')}</div>`;
}
function openPixels(uid) {
  const y = dDate(today()).getFullYear();
  const rows = MES.map((m, mi) => { const n = new Date(y, mi + 1, 0).getDate(); return `<div class="m">${m.slice(0, 3)}</div>${Array.from({ length: 31 }, (_, d) => { if (d >= n) return '<div style="visibility:hidden"></div>'; const k = dn(new Date(y, mi, d + 1, 12)), md = dominantMood(uid, dayStr(k)), info = md && moodInfo(md); return `<div style="${info ? 'background:' + info[3] : ''}" title="${d + 1} ${m}${info ? ': ' + esc(moodLabel(md, uid)) : ''}"></div>`; }).join('')}`; }).join('');
  openModal(`<h2>${y} en píxeles${uid === me.id ? '' : ' · ' + esc(nameOf(uid))}</h2><p class="small mute b" style="margin:4px 0 12px">Cada cuadradito es un día, del color del ánimo que más se repitió.</p><div class="pixels">${rows}</div><div class="legend" style="grid-template-columns:repeat(3,1fr);margin-top:12px">${MOODS.map((m) => `<div><i style="background:${m[3]}"></i>${esc(moodLabel(m[0], uid))}</div>`).join('')}</div><div class="foot"><button class="btn" data-close>Cerrar</button></div>`);
}

/* ---------------- diario del otro ---------------- */
function vOtro() {
  if (!partner) return '<div class="card empty">Cuando tu pareja entre en Dúo, aquí verás lo que comparta de su diario.</div>';
  const seg = `<div class="seg"><button data-act="pmode" data-v="dia" aria-pressed="${ui.pmode === 'dia'}">Día</button><button data-act="pmode" data-v="mes" aria-pressed="${ui.pmode === 'mes'}">Mes</button></div>`;
  return seg + (ui.pmode === 'dia' ? vDayRead(partner.id, today() + ui.pday) : vMonthPage(partner.id, 'p'));
}

/* ---------------- ajustes ---------------- */
function vSettings() {
  const s = mySettings() || { share: {}, reminder_hour: 22 }, th = localStorage.getItem('petalo.theme') || 'auto';
  return `<div class="dayhead"><div><div class="d">Ajustes</div><div class="sub">${esc(me.name)}</div></div></div>
  <div class="grid two">
    <section class="card"><h2>👁 Qué ve ${esc(partner ? partner.name : 'tu pareja')}</h2><p class="small mute" style="margin:4px 0 6px">Lo que dejes apagado solo lo ves tú. El ánimo es el mismo que en Dúo y lo veis siempre los dos. El texto y las fotos también se pueden cambiar día a día con su botón.</p>
      ${SECTIONS.map(([k, e, l]) => `<label class="switch"><span>${e} ${esc(l)}${['text', 'photos'].includes(k) ? ' <span class="small mute">(por defecto)</span>' : ''}</span><input type="checkbox" data-share="${k}" ${s.share && s.share[k] ? 'checked' : ''}></label>`).join('')}
    </section>
    <section class="card"><h2>🔔 Recordatorio</h2><p class="small mute" style="margin:4px 0 8px">Un aviso para escribir el diario, solo si ese día aún no has escrito nada.</p>
      <select class="f" id="remH"><option value="">Sin recordatorio</option>${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${s.reminder_hour === h ? 'selected' : ''}>A las ${h}:00</option>`).join('')}</select>
      <div id="pushBox" style="margin-top:10px"></div>
      <h2 style="margin-top:18px">🌤️ El tiempo</h2><p class="small mute" style="margin:4px 0 8px">«Rellenar» usa ${s.lat ? 'tu ubicación guardada' : 'Burgos'}.</p><button class="btn2" data-act="setLoc">📍 Usar mi ubicación</button>
      <h2 style="margin-top:18px">🎨 Aspecto</h2><div class="opts" style="margin-top:8px">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => `<button data-act="theme" data-v="${k}" aria-pressed="${th === k}">${l}</button>`).join('')}</div>
      <h2 style="margin-top:18px">✅ Hábitos</h2><button class="btn2" style="margin-top:8px" data-act="habits">Editar mis hábitos</button>
      <div class="row sb" style="margin-top:22px"><span class="small mute b">Pétalo ${VERSION}</span><button class="lnk" data-act="logout">Cerrar sesión</button></div>
    </section>
  </div>`;
}

/* ---------------- interacción ---------------- */
function bindView() {
  if (view === 'ajustes') {
    document.querySelectorAll('[data-share]').forEach((c) => { c.onchange = () => setShare(c.dataset.share, c.checked); });
    $('#remH').onchange = async (e) => { const v = e.target.value === '' ? null : Number(e.target.value); try { await api.update('journal_settings', { user_id: me.id }, { reminder_hour: v }); mySettings().reminder_hour = v; toast(v == null ? 'Sin recordatorio' : `Te lo recordaré a las ${v}:00`); } catch (err) { toast(err.message); } };
    pushBox();
  }
}
async function setShare(kind, on) {
  try {
    await api.rpc('journal_set_share', { p_kind: kind, p_on: on });
    const s = mySettings(); s.share = { ...s.share, [kind]: on };
    if (kind === 'habits') S.habits.filter((h) => h.user_id === me.id).forEach((h) => { h.shared = on; });
    else if (!['text', 'photos'].includes(kind)) S.journal_entries.filter((e) => e.user_id === me.id && e.kind === kind).forEach((e) => { e.shared = on; });
    const l = SECTIONS.find((x) => x[0] === kind)[2];
    toast(on ? `${partner ? partner.name : 'Tu pareja'} ya puede ver: ${l.toLowerCase()}` : `${l} ahora solo lo ves tú`);
    render();
  } catch (err) { toast('No se ha podido cambiar: ' + err.message); render(); }
}
async function shareDay(kind, ds) {
  const on = !dayShared(kind, ds);
  try {
    if (kind === 'text') { const cur = entry(me.id, ds, 'text'); saveEntry('text', ds, cur ? cur.data : { t: '' }, { shared: on, now: true }); }
    else { for (const p of photosOf(me.id, ds)) { await api.update('journal_photos', { id: p.id }, { shared: on }); p.shared = on; } if (!photosOf(me.id, ds).length) return setShare('photos', on); }
    toast(on ? `${partner.name} puede ver ${kind === 'text' ? 'lo que escribiste este día' : 'las fotos de este día'}` : 'Ahora solo lo ves tú');
    render();
  } catch (err) { toast(err.message); }
}

const ACTIONS = {
  dayPrev: () => { ui.day--; render(); }, dayNext: () => { ui.day = Math.min(0, ui.day + 1); render(); }, dayToday: () => { ui.day = 0; render(); },
  pdayPrev: () => { ui.pday--; render(); }, pdayNext: () => { ui.pday = Math.min(0, ui.pday + 1); render(); }, pdayToday: () => { ui.pday = 0; render(); },
  monPrev: () => { ui.month--; render(); }, monNext: () => { ui.month = Math.min(0, ui.month + 1); render(); },
  pmonPrev: () => { ui.pmonth--; render(); }, pmonNext: () => { ui.pmonth = Math.min(0, ui.pmonth + 1); render(); },
  pmode: (el) => { ui.pmode = el.dataset.v; render(); },
  goDay: (el) => { const off = Number(el.dataset.v) - today(); if (el.dataset.u === 'me') { ui.day = off; location.hash = '#hoy'; route(); } else { ui.pday = off; ui.pmode = 'dia'; render(); window.scrollTo(0, 0); } },
  pixels: (el) => openPixels(el.dataset.u === 'me' ? me.id : partner.id),
  share: (el) => { const k = el.dataset.k; if (['text', 'photos'].includes(k)) shareDay(k, el.dataset.d); else setShare(k, !shareOf(k)); },
  mood: async (el) => {
    const ds = dayStr(today()), last = moodsOf(me.id, ds).slice(-1)[0]; if (last && last.mood === el.dataset.v) return;
    try { S.moods.unshift(await api.insert('moods', { user_id: me.id, day: ds, mood: el.dataset.v })); render(); } catch (err) { toast(err.message); }
  },
  weather: (el) => { const ds = curDs(), d = { ...dataOf(me.id, ds, 'weather') }; d.w = d.w === el.dataset.v ? null : el.dataset.v; saveEntry('weather', ds, d); render(); },
  autoWeather: () => autoWeather(),
  sleepQ: (el) => { const ds = curDs(), d = { ...dataOf(me.id, ds, 'sleep'), q: Number(el.dataset.v) }; saveEntry('sleep', ds, d); render(); },
  water: (el) => { const ds = curDs(), cur = dataOf(me.id, ds, 'water').n || 0, v = Number(el.dataset.v); saveEntry('water', ds, { n: cur === v ? v - 1 : v }); render(); },
  energy: (el) => { const ds = curDs(); saveEntry('body', ds, { ...dataOf(me.id, ds, 'body'), energy: Number(el.dataset.v) }); render(); },
  stress: (el) => { const ds = curDs(); saveEntry('body', ds, { ...dataOf(me.id, ds, 'body'), stress: Number(el.dataset.v) }); render(); },
  habit: async (el) => {
    const ds = curDs(), id = el.dataset.id, on = checked(id, ds);
    try {
      if (on) { await api.remove('habit_checks', { habit_id: id, day: ds }); S.habit_checks = S.habit_checks.filter((c) => !(c.habit_id === id && c.day === ds)); }
      else { S.habit_checks.push(await api.upsert('habit_checks', { habit_id: id, user_id: me.id, day: ds })); }
      render();
    } catch (err) { toast(err.message); }
  },
  goalDone: (el) => { const ds = curDs(), items = [...(dataOf(me.id, ds, 'goals').items || [])]; const i = Number(el.dataset.i); items[i] = { ...(items[i] || { t: '' }), done: el.checked }; saveEntry('goals', ds, { items }); el.closest('.goal').classList.toggle('done', el.checked); },
  habits: () => habitsManager(),
  photoDel: async (el) => { const p = S.journal_photos.find((x) => x.id === el.dataset.id); if (!p || !confirm('¿Borrar esta foto del diario?')) return; try { await api.remove('journal_photos', { id: p.id }); api.removeFile(p.path).catch(() => {}); S.journal_photos = S.journal_photos.filter((x) => x.id !== p.id); render(); } catch (err) { toast(err.message); } },
  setLoc: () => { if (!navigator.geolocation) return toast('Este dispositivo no da la ubicación'); navigator.geolocation.getCurrentPosition(async (pos) => { const lat = +pos.coords.latitude.toFixed(3), lng = +pos.coords.longitude.toFixed(3); try { await api.update('journal_settings', { user_id: me.id }, { lat, lng }); Object.assign(mySettings(), { lat, lng }); toast('Ubicación guardada para el tiempo'); render(); } catch (err) { toast(err.message); } }, () => toast('No se ha podido saber dónde estás')); },
  theme: (el) => { localStorage.setItem('petalo.theme', el.dataset.v); applyTheme(); render(); },
  logout: async () => { await api.signOut(); location.reload(); },
  pushOn: () => enablePush(), pushOff: () => disablePush(),
};
const curDs = () => dayStr(today() + ui.day);
document.addEventListener('click', (e) => {
  const z = e.target.closest('[data-zoom]'); if (z) { const o = document.createElement('div'); o.className = 'zoom'; o.innerHTML = `<img src="${esc(z.dataset.zoom)}" alt="">`; o.onclick = () => o.remove(); document.body.appendChild(o); return; }
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.type === 'checkbox') return;
  const f = ACTIONS[el.dataset.act]; if (f) { e.preventDefault(); f(el); }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches('[data-act=goalDone]')) return ACTIONS.goalDone(el);
  if (el.matches('[data-in=photo]')) return addPhotos([...el.files]);
});
document.addEventListener('input', (e) => {
  const el = e.target, k = el.dataset && el.dataset.in; if (!k || !me) return;
  const ds = curDs();
  if (k === 'text') { saveEntry('text', ds, { t: el.value }); return; }
  if (k === 'best') return saveEntry('best', ds, { t: el.value.slice(0, 200) });
  if (k === 'temp') { const d = { ...dataOf(me.id, ds, 'weather') }; d.temp = el.value === '' ? null : Number(el.value); return saveEntry('weather', ds, d); }
  if (k === 'sleepFrom' || k === 'sleepTo') { const d = { ...dataOf(me.id, ds, 'sleep'), [k === 'sleepFrom' ? 'from' : 'to']: el.value }; saveEntry('sleep', ds, d); const h = sleepHours(d), x = $('#sleepH'); if (x) x.textContent = h ? `Has dormido ${fmtH(h)}` : ''; return; }
  if (k === 'goal') { const items = [...(dataOf(me.id, ds, 'goals').items || [])], i = Number(el.dataset.i); items[i] = { ...(items[i] || { done: false }), t: el.value.slice(0, 120) }; return saveEntry('goals', ds, { items }); }
  if (k === 'grat') { const items = [...(dataOf(me.id, ds, 'gratitude').items || [])], i = Number(el.dataset.i); items[i] = el.value.slice(0, 160); return saveEntry('gratitude', ds, { items }); }
});

async function autoWeather() {
  const s = mySettings() || {}, lat = s.lat ?? 42.344, lng = s.lng ?? -3.697;
  try {
    const j = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&timezone=Europe%2FMadrid`).then((r) => r.json());
    const c = j.current || {}, code = c.weather_code;
    const w = code === 0 ? 'sol' : code <= 2 ? 'nubes' : code === 3 ? 'nublado' : code <= 48 ? 'niebla' : code <= 67 || (code >= 80 && code <= 82) ? 'lluvia' : code <= 77 || code === 85 || code === 86 ? 'nieve' : code >= 95 ? 'tormenta' : 'nublado';
    const ds = curDs(); saveEntry('weather', ds, { w: (c.wind_speed_10m || 0) > 35 && w !== 'lluvia' ? 'viento' : w, temp: Math.round(c.temperature_2m) }); render(); toast('Tiempo de ahora rellenado');
  } catch { toast('No se ha podido consultar el tiempo'); }
}
async function addPhotos(files) {
  const ds = curDs();
  for (const f of files.slice(0, 6)) {
    try {
      const blob = await compress(f, api.mode === 'demo' ? 700 : 1600, api.mode === 'demo' ? 0.7 : 0.82);
      const path = await api.upload(`journal/${me.id}/${ds}/${rnd()}.jpg`, blob);
      S.journal_photos.push(await api.insert('journal_photos', { user_id: me.id, day: ds, path, shared: dayShared('photos', ds) }));
    } catch (err) { toast('No se ha podido subir: ' + err.message); }
  }
  await loadUrls(); render();
}
async function compress(file, max, q) {
  const bmp = await createImageBitmap(file).catch(async () => { const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); return img; });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
}

/* ---------------- hábitos ---------------- */
function habitsManager() {
  const hs = habitsOf(me.id);
  openModal(`<h2>Mis hábitos</h2><p class="small mute" style="margin:4px 0 10px">${shareOf('habits') ? `${esc(partner ? partner.name : 'Tu pareja')} los puede ver.` : 'Solo los ves tú.'}</p>
    <div class="list3">${hs.map((h) => `<button class="hab" data-hedit="${esc(h.id)}" style="--hc:${esc(h.color)}"><span class="em">${esc(h.emoji || '•')}</span>${esc(h.name)}<span class="st">${h.days.length === 7 ? 'todos los días' : h.days.map((d) => 'LMXJVSD'[d - 1]).join(' ')}</span></button>`).join('') || '<p class="small mute">Aún no tienes hábitos.</p>'}</div>
    <div class="foot"><button class="btn2" data-close>Cerrar</button><button class="btn" id="hNew">Añadir hábito</button></div>`, (m) => {
    $('#hNew').onclick = () => habitForm(null);
    m.querySelectorAll('[data-hedit]').forEach((b) => { b.onclick = () => habitForm(S.habits.find((h) => h.id === b.dataset.hedit)); });
  });
}
function habitForm(h) {
  const IDEAS = [['💧', 'Beber agua'], ['📖', 'Leer'], ['🧴', 'Skincare'], ['🏋️', 'Gimnasio'], ['🚶', 'Caminar'], ['🧘', 'Meditar'], ['🥗', 'Comer sano'], ['📵', 'Sin móvil antes de dormir'], ['💊', 'Vitaminas'], ['🛏️', 'Hacer la cama'], ['📚', 'Estudiar'], ['🎸', 'Practicar música']];
  let days = h ? [...h.days] : [1, 2, 3, 4, 5, 6, 7], color = h?.color || HAB_COLORS[S.habits.length % HAB_COLORS.length];
  openModal(`<form id="fH"><h2>${h ? 'Editar hábito' : 'Nuevo hábito'}</h2>
    ${h ? '' : `<div class="chips" style="margin:8px 0">${IDEAS.map(([e, n]) => `<button type="button" class="chip" data-idea="${esc(e)}|${esc(n)}">${e} ${esc(n)}</button>`).join('')}</div>`}
    <div class="row" style="flex-wrap:nowrap"><input class="f" id="hE" maxlength="4" value="${esc(h?.emoji || '✨')}" style="width:64px;text-align:center;font-size:22px" aria-label="Emoji"><input class="f" id="hN" maxlength="60" required value="${esc(h?.name || '')}" placeholder="Nombre del hábito"></div>
    <label class="f-l">Días</label><div class="opts" id="hD">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<button type="button" data-d="${d}" aria-pressed="${days.includes(d)}" style="width:44px;padding:0">${'LMXJVSD'[d - 1]}</button>`).join('')}</div>
    <label class="f-l">Color</label><div class="opts" id="hC">${HAB_COLORS.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === color}" style="width:44px;padding:0;background:${c}" aria-label="Color"></button>`).join('')}</div>
    <div class="foot">${h ? '<button type="button" class="danger" id="hDel">Borrar</button>' : ''}<button type="button" class="btn2" id="hBack">Volver</button><button class="btn">Guardar</button></div></form>`, (m) => {
    m.querySelectorAll('[data-idea]').forEach((b) => { b.onclick = () => { const [e, n] = b.dataset.idea.split('|'); $('#hE').value = e; $('#hN').value = n; }; });
    m.querySelectorAll('#hD [data-d]').forEach((b) => { b.onclick = () => { const d = Number(b.dataset.d); days = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort(); b.setAttribute('aria-pressed', String(days.includes(d))); }; });
    m.querySelectorAll('#hC [data-c]').forEach((b) => { b.onclick = () => { color = b.dataset.c; m.querySelectorAll('#hC [data-c]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
    $('#hBack').onclick = () => habitsManager();
    const del = $('#hDel'); if (del) del.onclick = async () => { if (!confirm('¿Borrar este hábito y todo su historial?')) return; await api.remove('habits', { id: h.id }); S.habits = S.habits.filter((x) => x.id !== h.id); S.habit_checks = S.habit_checks.filter((c) => c.habit_id !== h.id); habitsManager(); render(); };
    $('#fH').onsubmit = async (e) => {
      e.preventDefault(); if (!days.length) return toast('Elige al menos un día');
      const o = { name: $('#hN').value.trim().slice(0, 60), emoji: $('#hE').value.trim().slice(0, 4) || '✨', color, days };
      try { if (h) { await api.update('habits', { id: h.id }, o); Object.assign(h, o); } else S.habits.push(await api.insert('habits', { ...o, user_id: me.id, sort: habitsOf(me.id).length, shared: shareOf('habits') })); habitsManager(); render(); }
      catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

/* ---------------- avisos ---------------- */
const pushCapable = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
async function pushBox() {
  const box = $('#pushBox'); if (!box) return;
  if (!pushCapable()) { box.innerHTML = `<p class="small mute b">${isIOS && !standalone() ? 'Para recibir el recordatorio en el iPhone, primero añade Pétalo a la pantalla de inicio y ábrela desde el icono.' : 'Este navegador no admite avisos.'}</p>`; return; }
  let on = false; try { const reg = await navigator.serviceWorker.ready; on = !!(await reg.pushManager.getSubscription()) && Notification.permission === 'granted'; } catch {}
  box.innerHTML = on ? '<div class="row sb"><span class="small b">✓ Avisos activados en este dispositivo</span><button class="lnk small" data-act="pushOff">Desactivar</button></div>'
    : Notification.permission === 'denied' ? '<p class="small mute b">Los avisos están bloqueados para Pétalo en los ajustes del sistema.</p>' : '<button class="btn btn-wide" data-act="pushOn">Activar avisos en este dispositivo</button>';
}
const b64ToBytes = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map((c) => c.charCodeAt(0))); };
async function enablePush() {
  if (!pushCapable()) return toast('Primero añade Pétalo a la pantalla de inicio');
  if (await Notification.requestPermission() !== 'granted') return toast('Sin permiso no puedo mandarte avisos');
  try { const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription(); if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) }); await api.savePush(sub); toast('Avisos activados'); }
  catch (err) { toast('No se han podido activar: ' + err.message); }
  pushBox();
}
async function disablePush() { try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { await api.removePush(sub.endpoint); await sub.unsubscribe(); } } catch {} toast('Avisos desactivados'); pushBox(); }

/* ---------------- utilidades ---------------- */
function applyTheme() { const t = localStorage.getItem('petalo.theme') || 'auto'; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
function openModal(html, after) {
  const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false;
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); };
  if (after) after(m);
}
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
  let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && !typing()) { reloaded = true; location.reload(); } });
  const check = async () => { try { const v = await fetch('version.json?' + Date.now(), { cache: 'no-store' }).then((r) => r.json()); if (v.version && v.version !== VERSION && !typing()) location.reload(); } catch {} };
  setTimeout(check, 4000); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
