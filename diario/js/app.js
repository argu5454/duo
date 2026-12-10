// Pétalo · diario de cada uno, compartiendo lo que cada uno elija.
import { createApi, TABLES } from './api.js';
import { VAPID_PUBLIC_KEY } from '../../js/config.js';
import { compareRange, fmtCmp, CMP, CMP_ALL } from '../../js/compara.js';

const VERSION = '2026.12.10-6';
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
const fmt1 = (x) => (Math.round(x * 10) / 10).toLocaleString('es-ES');
const monday = (n) => n - (dDate(n).getDay() + 6) % 7;

const MOODS = [['genial', '😄', 'Genial', '#2e9d5b'], ['bien', '🙂', 'Bien', '#7cbf55'], ['normal', '😐', 'Normal', '#c9b458'], ['cansado', '😴', 'Cansad@', '#8a7fc0'], ['regular', '😕', 'Regular', '#e08a3c'], ['mal', '😢', 'Mal', '#c2413b']];
const WEATHER = [['sol', '☀️', 'Sol'], ['nubes', '⛅', 'Algo de nubes'], ['nublado', '☁️', 'Nublado'], ['lluvia', '🌧️', 'Lluvia'], ['tormenta', '⛈️', 'Tormenta'], ['nieve', '❄️', 'Nieve'], ['niebla', '🌫️', 'Niebla'], ['viento', '💨', 'Viento']];
const EMOTIONS = ['Calma', 'Alegría', 'Ilusión', 'Gratitud', 'Amor', 'Orgullo', 'Alivio', 'Cansancio', 'Aburrimiento', 'Nervios', 'Ansiedad', 'Estrés', 'Tristeza', 'Soledad', 'Frustración', 'Enfado', 'Culpa', 'Miedo'];
const SELFCARE = ['Descansar', 'Ducha o baño relajante', 'Skincare', 'Leer', 'Música', 'Naturaleza', 'Un hobby', 'Cocinar algo rico', 'Pedir ayuda', 'Decir que no', 'Estirar', 'Siesta'];
const SOCIAL = ['Nada', 'Un poco', 'Bastante', 'Mucho'];

// Apartados que se pueden apuntar. Cada uno explica, en corto, por qué se recomienda.
const TRACKERS = [
  ['emotions', '🏷️', 'Emociones', 'Ponerle nombre a lo que sientes («etiquetado afectivo») ayuda a bajar su intensidad (Lieberman y otros, 2007).', true],
  ['sleep', '🌙', 'Sueño', 'Los adultos necesitan 7 h o más; dormir poco empeora el ánimo, la concentración y el estrés (Academia Americana de Medicina del Sueño).', true],
  ['body', '⚡', 'Energía y estrés', 'Apuntar tu nivel de estrés te ayuda a ver qué días y situaciones lo disparan.', true],
  ['move', '👟', 'Pasos', 'Caminar más se asocia a mejor salud y ánimo; el beneficio crece sobre todo hasta unos 7.000–10.000 pasos al día (Paluch y otros, 2022). Míralos en Salud o Google Fit.', true],
  ['gym', '🏋️', 'Gimnasio', 'La OMS recomienda ejercicios de fuerza al menos 2 días a la semana; el entrenamiento de fuerza se asocia a menos síntomas de depresión (Gordon y otros, 2018).', false],
  ['bike', '🚴', 'Bici', 'La bici cuenta como actividad aeróbica para los 150–300 minutos semanales que recomienda la OMS, y se asocia a menos estrés.', false],
  ['outdoor', '🌳', 'Aire libre', 'Pasar unas 2 horas a la semana en la naturaleza se asocia a más bienestar (White y otros, 2019). La luz del día también ayuda al sueño.', true],
  ['social', '🤝', 'Conexión', 'Las relaciones cercanas son de lo que más predice el bienestar a largo plazo (Estudio de Harvard sobre el desarrollo adulto).', true],
  ['mind', '🧘', 'Calma y respiración', 'Unos minutos de respiración lenta o atención plena reducen el estrés y la ansiedad (metaanálisis de Khoury y otros, 2015).', true],
  ['screen', '📱', 'Redes sociales', 'Limitar las redes a unos 30 minutos al día redujo la soledad y el bajón en un estudio (Hunt y otros, 2018).', true],
  ['water', '💧', 'Agua', 'Incluso una deshidratación ligera puede empeorar el ánimo y la concentración.', true],
  ['food', '🥦', 'Fruta y verdura', 'Comer más fruta y verdura se asocia a mejor ánimo y bienestar (Conner y otros, 2015). La OMS recomienda unas 5 raciones al día.', false],
  ['caffeine', '☕', 'Cafeína', 'La cafeína hasta 6 horas antes de dormir puede quitar sueño (Drake y otros, 2013).', false],
  ['selfcare', '🛁', 'Me he cuidado', 'Pequeños gestos de autocuidado suman: lo importante es hacerlos, no hacerlos perfectos.', false],
  ['habits', '✅', 'Hábitos', 'Apuntar los hábitos ayuda a mantenerlos; si un día fallas, no pasa nada: lo que cuenta es volver.', true],
  ['goals', '🎯', 'Tres cosas para hoy', 'Proponerse pocas cosas concretas y alcanzables da sensación de avance sin agobiar.', true],
  ['gratitude', '🙏', 'Gratitud', 'Apuntar cosas que agradeces, aunque sean pequeñas, se asocia a más bienestar (Emmons y McCullough, 2003). Si hoy no te sale, no pasa nada.', true],
  ['best', '✨', 'Un momento para guardar', 'Pararse a saborear un buen momento, aunque sea pequeño, alarga su efecto positivo.', true],
  ['kindness', '💝', 'Un gesto amable', 'Hacer o recibir gestos amables mejora el ánimo de quien los hace (Lyubomirsky y otros, 2005).', false],
  ['cycle', '🌸', 'Ciclo', 'Apuntar el ciclo ayuda a entender cambios de energía, ánimo o sueño a lo largo del mes.', false],
  ['weather', '🌤️', 'El tiempo', 'El tiempo influye en el ánimo de muchas personas; apuntarlo ayuda a ver si te afecta.', true],
  ['text', '📖', 'Querido diario', 'Escribir sobre lo que sientes y piensas ayuda a ordenarlo y a procesarlo (Pennebaker).', true],
  ['photos', '📷', 'Fotos', '', true],
];
const TR0 = Object.fromEntries(TRACKERS.map((t) => [t[0], t]));
const customOf = (k) => (typeof k === 'string' && k.startsWith('c_') ? S.journal_custom.find((c) => 'c_' + c.id === k) : null);
const ctr = (c) => ['c_' + c.id, c.emoji || '⭐', c.name, c.why || '', false, c];
const TR = new Proxy(TR0, { get: (o, k) => o[k] || (customOf(k) ? ctr(customOf(k)) : undefined) });
const customsOf = (uid) => S.journal_custom.filter((c) => c.user_id === uid).sort((a, b) => a.sort - b.sort || (a.created_at || '').localeCompare(b.created_at || ''));
const trackersFor = (uid) => [...TRACKERS, ...customsOf(uid).map(ctr)];
// Cafeína aproximada por unidad (EFSA 2015 y etiquetas). Un café = 80 mg (un espresso).
const CAF_MG = 80;
const CAF_DRINKS = [['monster', '🟢', 'Energética grande (500 ml)', 160], ['redbull', '🔵', 'Energética pequeña (250 ml)', 80], ['cola', '🥤', 'Coca-Cola o refresco de cola (lata)', 35], ['te', '🍵', 'Té', 50]]; // la clave «redbull» se mantiene para no perder lo ya apuntado
const cafMg = (d) => (d.n || 0) * CAF_MG + CAF_DRINKS.reduce((a, [k, , , mg]) => a + ((d.ex || {})[k] || 0) * mg, 0);
const CTYPES = [['check', 'Sí o no', 'Hecho / no hecho'], ['count', 'Contador', 'Sumar de uno en uno (vasos, veces…)'], ['number', 'Número', 'Escribir una cantidad (km, páginas, euros…)']];
// Medidas con número, para objetivos y gráficas
const METRICS = {
  sleep: { label: 'Horas de sueño', short: 'Sueño', unit: 'h', kind: 'sleep', get: (d) => (sleepHours(d) || null), agg: 'avg', op: '>=', def: 7, period: 'dia', max: 12, color: 'var(--lilac)' },
  move: { label: 'Pasos', short: 'Pasos', unit: 'pasos', kind: 'move', get: (d) => d.steps ?? null, agg: 'avg', op: '>=', def: 8000, period: 'dia', max: 15000, color: 'var(--mint)' },
  gym: { label: 'Días de gimnasio', short: 'Gimnasio', unit: 'días', kind: 'gym', get: (d) => (d.done ? 1 : d.done === false ? 0 : null), agg: 'sum', op: '>=', def: 3, period: 'semana', max: 1, color: 'var(--lilac)' },
  bike: { label: 'Kilómetros en bici', short: 'Bici', unit: 'km', kind: 'bike', get: (d) => d.km ?? null, agg: 'sum', op: '>=', def: 30, period: 'semana', max: 40, color: 'var(--sky)' },
  outdoor: { label: 'Minutos al aire libre', short: 'Aire libre', unit: 'min', kind: 'outdoor', get: (d) => d.min ?? null, agg: 'sum', op: '>=', def: 120, period: 'semana', max: 120, color: '#b9dca0' },
  mind: { label: 'Minutos de calma', short: 'Calma', unit: 'min', kind: 'mind', get: (d) => d.min ?? null, agg: 'sum', op: '>=', def: 10, period: 'dia', max: 30, color: 'var(--lilac)' },
  screen: { label: 'Horas de redes sociales', short: 'Redes', unit: 'h', kind: 'screen', get: (d) => d.h ?? null, agg: 'avg', op: '<=', def: 1, period: 'dia', max: 6, color: 'var(--sky)' },
  water: { label: 'Vasos de agua', short: 'Agua', unit: 'vasos', kind: 'water', get: (d) => d.n ?? null, agg: 'avg', op: '>=', def: 6, period: 'dia', max: 10, color: 'var(--sky)' },
  food: { label: 'Raciones de fruta y verdura', short: 'Fruta y verdura', unit: 'raciones', kind: 'food', get: (d) => d.n ?? null, agg: 'avg', op: '>=', def: 5, period: 'dia', max: 8, color: '#b9dca0' },
  caffeine: { label: 'Cafeína (en cafés)', short: 'Cafeína', unit: 'cafés', kind: 'caffeine', get: (d) => (d.n == null && !d.ex ? null : Math.round((cafMg(d) / CAF_MG) * 2) / 2), agg: 'avg', op: '<=', def: 2, period: 'dia', max: 6, color: 'var(--peach)' },
  social: { label: 'Nivel de conexión', short: 'Conexión', unit: '', kind: 'social', get: (d) => d.lvl ?? null, agg: 'avg', op: '>=', def: 2, period: 'dia', max: 3, color: 'var(--peach)' },
  energy: { label: 'Energía (1–5)', short: 'Energía', unit: '', kind: 'body', get: (d) => d.energy ?? null, agg: 'avg', op: '>=', def: 3, period: 'dia', max: 5, color: 'var(--lemon)' },
  stress: { label: 'Estrés (1–5)', short: 'Estrés', unit: '', kind: 'body', get: (d) => d.stress ?? null, agg: 'avg', op: '<=', def: 2, period: 'dia', max: 5, color: 'var(--peach)' },
};
const DEFAULT_TARGETS = [{ id: 't1', metric: 'sleep', op: '>=', value: 7, period: 'dia' }, { id: 't2', metric: 'move', op: '>=', value: 8000, period: 'dia' }, { id: 't3', metric: 'outdoor', op: '>=', value: 120, period: 'semana' }];
const HAB_COLORS = ['#f4a6c0', '#e888aa', '#d9c8f4', '#bcd9f5', '#b7e4d2', '#f9e3a0', '#fbcfb5', '#efb3e3'];
// Ideas para escribir: abiertas y amables, que valgan también para un día malo.
const PROMPTS = ['¿Cómo te sientes ahora mismo? Ponle nombre, sin juzgarlo.', 'Escribe lo que te pase por la cabeza, sin filtro, durante unos minutos.', '¿Qué ha ocupado más tus pensamientos hoy?', 'Si hoy ha sido difícil, ¿qué le dirías a una amiga que hubiera tenido tu mismo día?', '¿Qué necesitas ahora mismo?', '¿Hubo algún momento, aunque fuera corto, en el que estuvieras un poco mejor?', '¿Qué te ha costado hoy y cómo lo has afrontado?', 'De lo que te preocupa, ¿qué está en tu mano y qué no?', '¿Qué pequeña cosa podrías hacer mañana para cuidarte?', '¿Cómo está tu cuerpo hoy? ¿Qué te está pidiendo?', '¿Con quién te has sentido a gusto últimamente?', '¿Qué te gustaría soltar o dejar de exigirte?', '¿Qué has hecho hoy, por pequeño que sea, de lo que puedas estar orgullosa u orgulloso?', '¿Qué es importante para ti esta semana?', '¿Hay algo que te gustaría decirle a alguien y no le has dicho?', 'Describe un lugar donde te sientas en calma.', '¿Qué emoción ha sido la más fuerte hoy? ¿Qué crees que la ha provocado?', '¿Qué te ayudaría a descansar mejor esta noche?', 'Escribe una cosa que te gustaría recordar de este día, aunque sea pequeña.', '¿Qué estás aprendiendo sobre ti últimamente?', '¿Qué te daría un poco de ilusión para los próximos días?', 'Si pudieras pedirle algo a tu yo de dentro de un año, ¿qué sería?'];
const BGS = [['nube', 'Nube rosa', 'linear-gradient(160deg,#fff7fa,#ffe3ec)'], ['blanco', 'Blanco', 'linear-gradient(#fffdfd,#fffdfd)'], ['melocoton', 'Melocotón', 'linear-gradient(160deg,#fff8f3,#ffe2d4)'], ['lavanda', 'Lavanda', 'linear-gradient(160deg,#fbf8ff,#ece3fb)'], ['menta', 'Menta', 'linear-gradient(160deg,#f7fffb,#def5ea)'], ['cielo', 'Cielo', 'linear-gradient(160deg,#f7fbff,#dfeefc)'], ['algodon', 'Algodón', 'radial-gradient(circle at 20% 10%,#ffe3ec 0,transparent 40%),radial-gradient(circle at 80% 30%,#ece3fb 0,transparent 40%),radial-gradient(circle at 40% 90%,#dff0fb 0,transparent 45%),#fffafb']];

let api, user, me, partner, view = 'hoy';
const S = Object.fromEntries(TABLES.map((t) => [t, []]));
let urls = {};
const ui = { day: 0, pday: 0, month: 0, pmonth: 0, year: 0, mode: 'mes', pmode: 'dia', why: {}, prompt: 0 };

/* ---------------- arranque ---------------- */
applyTheme(); applyBg();
boot();
async function boot() {
  try { api = await createApi(); } catch { return gate('<p>No se ha podido cargar. Revisa la conexión.</p>'); }
  user = await api.session().catch(() => null);
  if (!user) return loginView();
  enter();
}
async function enter() {
  try { await loadAll(); } catch (e) { return gate(`<p>No llego a los datos: ${esc(e.message)}</p>`); }
  if (api.mode !== 'demo') api.loadTable('activo_settings').then((r) => { if (r && r.length) { activoOn = true; try { render(); } catch {} } }).catch(() => {});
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
  sharedIn();
}
async function loadAll() { const res = await Promise.all(TABLES.map((t) => api.loadTable(t))); TABLES.forEach((t, i) => { S[t] = res[i]; }); await loadUrls(); }
async function loadUrls() { const p = [...S.journal_photos.map((x) => x.path), ...S.journal_saves.map((x) => x.thumb_path)].filter((x) => x && !urls[x]); if (p.length) Object.assign(urls, await api.urls(p).catch(() => ({}))); }
async function refreshAll() { try { await loadAll(); if (!typing()) render(); } catch {} }
let pend = new Set(), remoteT = null;
function onRemote(t) {
  pend.add(t); clearTimeout(remoteT);
  remoteT = setTimeout(async () => { const ts = [...pend]; pend = new Set(); try { await Promise.all(ts.map(async (x) => { S[x] = await api.loadTable(x); })); await loadUrls(); } catch {} if (!typing()) render(); }, 600);
}
const typing = () => { const a = document.activeElement; return a && $('#view').contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && !['checkbox', 'file'].includes(a.type); };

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
const TABS = () => [['hoy', '🌸', 'Hoy'], ['mes', '📊', 'Mes y año'], ['videos', '🎬', 'Vídeos'], ['otro', '💞', partner ? partner.name : 'Pareja'], ['ajustes', '⚙️', 'Ajustes']];
function route() { const h = location.hash.slice(1); view = TABS().some((t) => t[0] === h) || (h === 'panel' && isAdmin()) ? h : 'hoy'; render(); window.scrollTo(0, 0); }
let activoOn = false; // solo aparece en las cuentas que tienen Activo activado
const appSw = (cls) => { const q = api && api.mode === 'demo' ? '?demo' : ''; return `<nav class="appsw ${cls}" aria-label="Cambiar de app"><a href="../${q}"><span aria-hidden="true">💞</span> Dúo</a><a href="./${q}" aria-current="page"><span aria-hidden="true">🌸</span> Pétalo</a>${activoOn && !q ? `<a href="../activo/"><span aria-hidden="true">👟</span> Activo</a>` : ''}${!q ? `<a href="../fuerza/"><span aria-hidden="true">🏋️</span> Fuerza</a>` : ''}</nav>`; };
function render() {
  const nav = TABS().map(([k, e, l]) => `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}><span aria-hidden="true">${e}</span>${esc(l)}</a>`).join('');
  $('#tabs').innerHTML = nav; $('#sideLinks').innerHTML = nav + (isAdmin() ? `<a href="#panel" ${view === 'panel' ? 'aria-current="page"' : ''}><span aria-hidden="true">🛠️</span>Panel</a>` : ''); $('#sideSw').innerHTML = appSw('d');
  const v = { hoy: () => vDayPage(ui.day), mes: () => vStats(me.id), otro: vOtro, ajustes: vSettings, panel: vPanel, videos: vVideos }[view];
  $('#view').innerHTML = appSw('m') + v();
  bindView();
}

/* ---------------- datos ---------------- */
const mySettings = () => S.journal_settings.find((s) => s.user_id === me.id);
const settingsOf = (uid) => S.journal_settings.find((s) => s.user_id === uid) || {};
const shareOf = (k) => !!(mySettings()?.share || {})[k];
const enabledList = () => { const e = mySettings()?.enabled; return Array.isArray(e) ? e : TRACKERS.filter((t) => t[4]).map((t) => t[0]); };
const hiddenList = () => (Array.isArray(mySettings()?.hidden) ? mySettings().hidden : []);
const isOn = (k) => enabledList().includes(k) && !hiddenList().includes(k);
const enabledFor = (uid) => { const e = settingsOf(uid).enabled; return Array.isArray(e) ? e : TRACKERS.filter((t) => t[4]).map((t) => t[0]); };
const hiddenFor = (uid) => (Array.isArray(settingsOf(uid).hidden) ? settingsOf(uid).hidden : []);
const isOnFor = (uid, k) => enabledFor(uid).includes(k) && !hiddenFor(uid).includes(k);
const isAdmin = () => S.journal_admins.some((a) => a.user_id === me.id);
const fixT = (l) => l.map((t) => (t.metric === 'move' && t.value < 1000 ? { ...t, value: 8000, period: 'dia' } : t));
const targetsOf = (uid) => fixT(targetsOf0(uid));
const targetsOf0 = (uid) => { const t = settingsOf(uid).targets; return Array.isArray(t) && t.length ? t : uid === me.id && !Array.isArray(settingsOf(uid).enabled) ? DEFAULT_TARGETS : (Array.isArray(t) ? t : []); };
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
const sleepHours = (sl) => { if (!sl || !sl.from || !sl.to) return 0; const [a, b] = sl.from.split(':').map(Number), [c, d] = sl.to.split(':').map(Number); let m = (c * 60 + d) - (a * 60 + b); if (m <= 0) m += 1440; return m / 60; };
const fmtH = (h) => `${Math.floor(h)} h${Math.round((h % 1) * 60) ? ' ' + Math.round((h % 1) * 60) + ' min' : ''}`;
const metricVal = (uid, ds, mk) => { const M = METRICS[mk]; const v = M.get(dataOf(uid, ds, M.kind)); return v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v); };
const fmtVal = (mk, v) => v == null ? '—' : mk === 'sleep' ? fmtH(v) : mk === 'social' ? SOCIAL[Math.round(v)] || fmt1(v) : `${fmt1(v)}${METRICS[mk].unit ? ' ' + METRICS[mk].unit : ''}`;
const meets = (op, v, t) => (op === '<=' ? v <= t : v >= t);
// Valor del objetivo en un día (diario) o en la semana que contiene ese día
function targetState(uid, t, n) {
  const M = METRICS[t.metric]; if (!M) return null;
  if (t.period === 'semana') {
    const a = monday(n); let sum = 0, any = false, cnt = 0;
    for (let d = a; d < a + 7 && d <= today(); d++) { const v = metricVal(uid, dayStr(d), t.metric); if (v != null) { sum += v; cnt++; any = true; } }
    const val = M.agg === 'avg' ? (cnt ? sum / cnt : null) : (any ? sum : 0);
    return { val, ok: val != null && meets(t.op, val, t.value), week: true };
  }
  const v = metricVal(uid, dayStr(n), t.metric);
  return { val: v, ok: v != null && meets(t.op, v, t.value) };
}
const targetName = (t) => { const M = METRICS[t.metric]; return `${M.short} ${t.op === '<=' ? 'como mucho' : 'al menos'} ${t.metric === 'sleep' ? fmtH(t.value) : t.metric === 'social' ? SOCIAL[t.value] : t.value + (M.unit ? ' ' + M.unit : '')} ${t.period === 'semana' ? 'a la semana' : 'al día'}`; };

const saveTimers = {};
function saveEntry(kind, ds, data, opts = {}) {
  const cur = entry(me.id, ds, kind);
  const shared = opts.shared ?? (cur && kind === 'text' ? cur.shared : shareOf(kind));
  const row = { user_id: me.id, day: ds, kind, data, shared, updated_at: new Date().toISOString() };
  if (cur) Object.assign(cur, row); else S.journal_entries.push(row);
  const key = kind + ds; clearTimeout(saveTimers[key]);
  const st = $(`[data-saved="${kind}"]`); if (st) st.textContent = 'Guardando…';
  saveTimers[key] = setTimeout(async () => {
    try { await api.upsert('journal_entries', row); const s2 = $(`[data-saved="${kind}"]`); if (s2) s2.textContent = 'Guardado ✓'; }
    catch (err) { toast('No se ha podido guardar: ' + err.message); }
  }, opts.now ? 0 : 700);
}
async function saveSettings(patch) {
  const s = mySettings(); Object.assign(s, patch);
  try { await api.update('journal_settings', { user_id: me.id }, patch); } catch (err) { toast('No se ha podido guardar: ' + err.message); }
}

/* ---------------- Hoy ---------------- */
function dayHead(n, isMe) {
  const d = dDate(n), isToday = n === today();
  return `<div class="dayhead"><div><div class="d">${isToday ? 'Hoy' : cap(DIA[d.getDay()])} · ${d.getDate()} de ${MES[d.getMonth()]}</div>
    <div class="sub">${isToday ? cap(DIA[d.getDay()]) : d.getFullYear()}${isMe ? '' : ' · diario de ' + esc(partner ? partner.name : '')}</div></div>
    <div class="nav2"><button class="btn2 sq" data-act="${isMe ? 'dayPrev' : 'pdayPrev'}" aria-label="Día anterior">‹</button>${!isToday ? `<button class="btn2" data-act="${isMe ? 'dayToday' : 'pdayToday'}">Hoy</button>` : ''}<button class="btn2 sq" data-act="${isMe ? 'dayNext' : 'pdayNext'}" aria-label="Día siguiente" ${isToday ? 'disabled' : ''}>›</button></div></div>`;
}
const shareBtn = (kind, ds) => {
  if (!partner) return '';
  const on = ['text', 'photos'].includes(kind) ? dayShared(kind, ds) : shareOf(kind);
  return `<button class="share${on ? ' on' : ''}" data-act="share" data-k="${kind}" data-d="${ds}" title="${on ? 'Lo puede ver ' + esc(partner.name) : 'Solo lo ves tú'}">${on ? '👁 ' + esc(partner.name) : '🔒 Solo tú'}</button>`;
};
function dayShared(kind, ds) {
  if (kind === 'text') { const e = entry(me.id, ds, 'text'); return e ? e.shared : shareOf('text'); }
  const ph = photosOf(me.id, ds); return ph.length ? ph.every((p) => p.shared) : shareOf('photos');
}
const why = (k) => TR[k] && TR[k][3] ? `<button class="info" data-act="why" data-k="${k}" aria-label="Por qué">i</button>` : '';
const whyBox = (k) => ui.why[k] ? `<div class="why">🔬 ${esc(TR[k][3])}</div>` : '';
const card = (k, ds, body, extra = '', title) => `<section class="card"><div class="row sb"><h2><span class="e" aria-hidden="true">${TR[k][1]}</span>${title || TR[k][2]}</h2><div class="row" style="gap:6px">${extra}${why(k)}${shareBtn(k, ds)}</div></div>${whyBox(k)}${body}</section>`;
function targetBar(mk, n) {
  const t = targetsOf(me.id).find((x) => x.metric === mk); if (!t) return '';
  const st = targetState(me.id, t, n), v = st.val || 0, pct = t.op === '<=' ? (v <= t.value ? 100 : Math.max(0, 100 - (v - t.value) / t.value * 100)) : Math.min(100, v / t.value * 100);
  return `<div class="prog${st.ok ? ' ok' : ''}"><span style="width:${Math.round(pct)}%"></span></div><div class="goalmeta"><span>🎯 ${esc(targetName(t))}</span><span>${st.ok ? '¡Conseguido!' : st.week ? 'Esta semana: ' + fmtVal(mk, st.val) : ''}</span></div>`;
}
function stepper(kind, field, v, unit, step, quick, max, edit) {
  return `<div class="stepper"><button class="btn2 sq" data-act="step" data-k="${kind}" data-f="${field}" data-v="${-step}" aria-label="Menos">−</button>${edit ? `<div class="v"><input type="number" inputmode="decimal" min="0" max="${max}" data-in="num" data-k="${kind}" data-f="${field}" value="${v ?? ''}" placeholder="0" aria-label="${esc(unit)}"><small>${unit}</small></div>` : `<div class="v">${v ?? 0}<small>${unit}</small></div>`}<button class="btn2 sq" data-act="step" data-k="${kind}" data-f="${field}" data-v="${step}" data-max="${max}" aria-label="Más">+</button></div>
    ${quick ? `<div class="quick">${quick.map((q) => `<button data-act="step" data-k="${kind}" data-f="${field}" data-v="${q}" data-max="${max}">+${q}</button>`).join('')}</div>` : ''}`;
}
// En pantallas anchas, dos columnas independientes: lo que crece en una no mueve la otra
const wide = () => matchMedia('(min-width:760px)').matches;
function twoCols(cards) {
  if (!wide()) return `<div class="grid">${cards.join('')}</div>`;
  return `<div class="cols2"><div class="col">${cards.filter((_, i) => i % 2 === 0).join('')}</div><div class="col">${cards.filter((_, i) => i % 2 === 1).join('')}</div></div>`;
}
{ let was = null; addEventListener('resize', () => { const w = wide(); if (was !== null && w !== was && typeof render === 'function' && !document.querySelector('#modal:not([hidden])')) render(); was = w; }); }
function vDayPage(off) {
  const uid = me.id, n = today() + off, ds = dayStr(n), isToday = n === today();
  const prompt = PROMPTS[(n + ui.prompt) % PROMPTS.length];
  const mood = moodsOf(uid, ds), last = mood.slice(-1)[0];
  const D = (k) => dataOf(uid, ds, k);
  const cards = [];
  // Ánimo + emociones
  cards.push(`<section class="card"><div class="row sb"><h2><span class="e">💗</span>${isToday ? '¿Cómo estás ahora?' : '¿Cómo estuviste?'}</h2>${partner ? '<span class="small mute b">lo veis los dos</span>' : ''}</div>
    ${`<div class="moods">${MOODS.map(([k, e]) => `<button data-act="mood" data-v="${k}" aria-pressed="${last?.mood === k}"><span aria-hidden="true">${e}</span><small>${esc(moodLabel(k, uid))}</small></button>`).join('')}</div>`}
    ${mood.length ? `<div class="mchips">${mood.map((x) => `<button class="mchip" data-act="moodDel" data-id="${esc(x.id)}" title="Pulsa para borrarlo"><i>${moodInfo(x.mood)?.[1] || '•'}</i>${hhmm(x.at)}</button>`).join('')}</div>` : ''}<p class="small mute" style="margin:8px 0 0">${isToday ? 'Márcalo cada vez que cambies; se guarda con la hora (y sale también en Dúo).' : mood.length ? 'Pulsa una cara para cambiar el ánimo de ese día, o una de las de abajo para borrarla.' : 'Elige cómo estuviste ese día.'}</p>
    ${isOn('emotions') ? `<div class="row sb" style="margin-top:12px"><span class="small b">Ponle nombre a lo que sientes</span><div class="row" style="gap:6px">${why('emotions')}${shareBtn('emotions', ds)}</div></div>${whyBox('emotions')}<div class="emos">${EMOTIONS.map((x) => `<button data-act="emo" data-v="${esc(x)}" aria-pressed="${(D('emotions').list || []).includes(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
  </section>`);
  for (const c of customsOf(uid)) if (isOn('c_' + c.id)) cards.push(customCard(c, ds, n));
  if (isOn('sleep')) { const sl = D('sleep'), h = sleepHours(sl); cards.push(card('sleep', ds, `<div class="kv" style="margin-top:10px"><label class="small b" for="sf">Me acosté</label><input class="time" id="sf" type="time" data-in="sleepFrom" value="${esc(sl.from || '')}"><label class="small b" for="st">Me levanté</label><input class="time" id="st" type="time" data-in="sleepTo" value="${esc(sl.to || '')}"></div>
    <div class="row sb" style="margin-top:10px"><span class="small b">Cómo he descansado</span><div class="scale">${[1, 2, 3, 4, 5].map((i) => `<button data-act="sleepQ" data-v="${i}" class="${(sl.q || 0) >= i ? '' : 'off'}" aria-label="${i} de 5">🌙</button>`).join('')}</div></div>
    <p class="small b mute" style="margin:8px 0 0" id="sleepH">${h ? `Has dormido ${fmtH(h)}` : ''}</p>${targetBar('sleep', n)}`)); }
  let bodyIdx = -1;
  if (isOn('body')) { const bo = D('body'); bodyIdx = cards.length; cards.push(card('body', ds, `<div class="row sb" style="margin-top:10px"><span class="small b">Energía</span><div class="scale">${[1, 2, 3, 4, 5].map((i) => `<button data-act="lvl" data-k="body" data-f="energy" data-v="${i}" class="${(bo.energy || 0) >= i ? '' : 'off'}" aria-label="Energía ${i} de 5">⚡</button>`).join('')}</div></div>
    <div class="row sb" style="margin-top:8px"><span class="small b">Estrés</span><div class="scale">${[1, 2, 3, 4, 5].map((i) => `<button data-act="lvl" data-k="body" data-f="stress" data-v="${i}" class="${(bo.stress || 0) >= i ? '' : 'off'}" aria-label="Estrés ${i} de 5">🌀</button>`).join('')}</div></div>`)); }
  if (isOn('caffeine')) { const ca = D('caffeine'), mg = cafMg(ca), eq = Math.round((mg / CAF_MG) * 2) / 2; cards.push(card('caffeine', ds, `<div class="small b mute" style="margin-bottom:4px">Cafés (≈ ${CAF_MG} mg cada uno)</div><div class="icons">${(() => { const cups = ca.n || 0, ext = Math.max(0, eq - cups), slots = Math.max(6, Math.ceil(eq)); let html = '', empty = 0; for (let i = 0; i < slots; i++) { if (i < cups) html += `<button data-act="count" data-k="caffeine" data-v="${i + 1}" class="on" aria-label="${i + 1} tazas de café">☕</button>`; else if (i < cups + ext) html += `<button class="ex${cups + ext - i < 1 ? ' half' : ''}" disabled aria-label="Equivalente de otras bebidas">☕</button>`; else { empty++; html += `<button data-act="count" data-k="caffeine" data-v="${cups + empty}" aria-label="${cups + empty} tazas de café">☕</button>`; } } return html; })()}</div>${eq > (ca.n || 0) ? `<div class="row small b" style="gap:12px;margin-top:4px"><span>☕ Tazas de café</span><span><i class="lg" style="background:#e7dcfb;box-shadow:inset 0 0 0 1.5px #9b7fd4"></i>Otras bebidas, pasadas a cafés</span></div>` : ''}<div class="row" style="margin-top:8px"><label class="small b" for="cl">El último a las</label><input class="time" id="cl" type="time" data-in="cafLast" value="${esc(ca.last || '')}"></div>
    <details style="margin-top:10px" ${ca.ex && Object.values(ca.ex).some(Boolean) ? 'open' : ''}><summary class="small b">Otras bebidas con cafeína</summary>${CAF_DRINKS.map(([k, e, l, m]) => { const c = (ca.ex || {})[k] || 0; return `<div class="row" style="justify-content:space-between;gap:8px;margin:6px 0;flex-wrap:nowrap"><span class="small" style="flex:1;min-width:0">${e} ${esc(l)} <span class="mute">· ${m} mg${m === CAF_MG ? ' = 1 café' : ` ≈ ${String(Math.round((m / CAF_MG) * 10) / 10).replace('.', ',')} cafés`}</span></span><span class="row" style="gap:6px;flex:none"><button class="btn2" style="min-height:34px;width:34px;padding:0" data-act="cafEx" data-k="${k}" data-d="-1" aria-label="Quitar ${esc(l)}" ${c ? '' : 'disabled'}>−</button><b style="min-width:16px;text-align:center">${c}</b><button class="btn2" style="min-height:34px;width:34px;padding:0" data-act="cafEx" data-k="${k}" data-d="1" aria-label="Añadir ${esc(l)}">+</button></span></div>`; }).join('')}</details>
    ${mg ? `<div style="margin-top:10px"><div class="row" style="justify-content:space-between"><b>≈ ${mg} mg de cafeína</b><span class="small b">equivale a ${String(eq).replace('.', ',')} ${eq === 1 ? 'café' : 'cafés'}</span></div><div style="height:10px;border-radius:999px;background:var(--line);overflow:hidden;margin-top:4px"><i style="display:block;height:100%;width:${Math.min(100, (mg / 400) * 100)}%;background:${mg > 400 ? '#d9534f' : mg > 300 ? '#e8a33d' : 'var(--peach)'}"></i></div><p class="small mute" style="margin:4px 0 0">${mg > 400 ? 'Te has pasado de los 400 mg al día que la EFSA considera seguros para un adulto.' : `Te quedan unos ${400 - mg} mg hasta los 400 mg al día que la EFSA considera seguros (y mejor no más de 200 mg de golpe).`}</p></div>` : ''}${targetBar('caffeine', n)}`)); }
  if (isOn('move')) cards.push(card('move', ds, stepper('move', 'steps', D('move').steps, 'pasos', 500, [1000, 2000, 5000], 100000, true) + (D('move').auto ? '<p class="small mute b" style="margin:6px 0 0">📲 Puestos por el atajo del iPhone. Puedes cambiarlos.</p>' : '') + targetBar('move', n)));
  if (isOn('gym')) { const gy = D('gym'); const gymCard = (card('gym', ds, `<div class="chips" style="margin-top:10px"><button class="chip" data-act="gymDone" data-v="1" aria-pressed="${gy.done === true}">💪 He ido</button><button class="chip" data-act="gymDone" data-v="0" aria-pressed="${gy.done === false}">Hoy descanso</button></div>
    ${gy.done ? `<div class="emos">${['Pecho', 'Espalda', 'Tríceps', 'Bíceps', 'Cuádriceps', 'Femoral', 'Gemelos', 'Abductores', 'Aductores', 'Hombro', 'Cinta', 'Abdominales'].map((x) => `<button data-act="multi" data-k="gym" data-f="type" data-v="${x}" aria-pressed="${(gy.type || []).includes(x)}">${x}</button>`).join('')}</div>` : ''}${targetBar('gym', n)}`)); if (bodyIdx >= 0) cards[bodyIdx] = `<div class="stack">${cards[bodyIdx]}${gymCard}</div>`; else cards.push(gymCard); }
  if (isOn('bike')) cards.push(card('bike', ds, stepper('bike', 'km', D('bike').km, 'km', 1, [5, 10, 20], 400, true) + targetBar('bike', n)));
  if (isOn('outdoor')) cards.push(card('outdoor', ds, stepper('outdoor', 'min', D('outdoor').min, 'min', 5, [10, 20, 30], 900) + targetBar('outdoor', n)));
  if (isOn('mind')) cards.push(card('mind', ds, stepper('mind', 'min', D('mind').min, 'min', 1, [3, 5, 10], 240) + targetBar('mind', n)));
  if (isOn('social')) { const so = D('social'); cards.push(card('social', ds, `<p class="small mute" style="margin:6px 0 0">¿Has tenido hoy un rato de conexión de verdad con alguien?</p><div class="chips" style="margin-top:8px">${SOCIAL.map((l, i) => `<button class="chip" data-act="lvl" data-k="social" data-f="lvl" data-v="${i}" aria-pressed="${so.lvl === i}">${l}</button>`).join('')}</div><input class="f" data-in="socialWho" maxlength="80" value="${esc(so.who || '')}" placeholder="Con quién (opcional)" style="margin-top:8px">${targetBar('social', n)}`)); }
  if (isOn('screen')) cards.push(card('screen', ds, stepper('screen', 'h', D('screen').h, 'h', 0.5, null, 16) + '<p class="small mute" style="margin:6px 0 0">Mírala en «Tiempo de uso» del móvil si quieres el dato exacto.</p>' + targetBar('screen', n)));
  if (isOn('water')) { const wa = D('water').n || 0; cards.push(card('water', ds, `<div class="icons">${Array.from({ length: 10 }, (_, i) => `<button data-act="count" data-k="water" data-v="${i + 1}" class="${wa > i ? 'on' : ''}" aria-label="${i + 1} vasos">💧</button>`).join('')}</div>${targetBar('water', n)}`, `<span class="small b mute">${wa}</span>`)); }
  if (isOn('food')) { const fo = D('food').n || 0; cards.push(card('food', ds, `<div class="icons">${Array.from({ length: 8 }, (_, i) => `<button data-act="count" data-k="food" data-v="${i + 1}" class="${fo > i ? 'on' : ''}" aria-label="${i + 1} raciones">${['🍎', '🥦', '🍌', '🥕', '🍓', '🥗', '🍊', '🫑'][i]}</button>`).join('')}</div>${targetBar('food', n)}`, `<span class="small b mute">${fo}</span>`)); }
  if (isOn('selfcare')) { const sc = D('selfcare').list || []; cards.push(card('selfcare', ds, `<div class="emos">${SELFCARE.map((x) => `<button data-act="multi" data-k="selfcare" data-v="${esc(x)}" aria-pressed="${sc.includes(x)}">${esc(x)}</button>`).join('')}</div>`)); }
  if (isOn('cycle')) { const cy = D('cycle'); cards.push(card('cycle', ds, `<div class="chips" style="margin-top:10px">${[['no', 'Sin regla'], ['leve', 'Regla leve'], ['media', 'Regla media'], ['fuerte', 'Regla fuerte']].map(([k, l]) => `<button class="chip" data-act="pick" data-k="cycle" data-f="flow" data-v="${k}" aria-pressed="${cy.flow === k}">${l}</button>`).join('')}</div><div class="emos">${['Dolor', 'Hinchazón', 'Cansancio', 'Antojos', 'Sensibilidad', 'Dolor de cabeza'].map((x) => `<button data-act="multi" data-k="cycle" data-f="sym" data-v="${esc(x)}" aria-pressed="${(cy.sym || []).includes(x)}">${esc(x)}</button>`).join('')}</div>`)); }
  if (isOn('weather')) { const w = D('weather'); cards.push(card('weather', ds, `<div class="chips" style="margin-top:10px">${WEATHER.map(([k, e, l]) => `<button class="chip" data-act="pick" data-k="weather" data-f="w" data-v="${k}" aria-pressed="${w.w === k}">${e} ${l}</button>`).join('')}</div><div class="row" style="margin-top:8px"><label class="small b" for="temp">Temperatura</label><input class="time" id="temp" type="number" inputmode="numeric" data-in="temp" value="${esc(w.temp ?? '')}" placeholder="°C" style="width:90px"></div>`, isToday ? '<button class="lnk small" data-act="autoWeather">Rellenar</button>' : '')); }
  if (isOn('habits')) { const hs = habitsOf(uid).filter((h) => (h.days || []).includes(isoDow(n))); cards.push(card('habits', ds, `<div class="habits">${hs.length ? hs.map((h) => { const on = checked(h.id, ds), s = habitStreak(h); return `<button class="hab${on ? ' on' : ''}" data-act="habit" data-id="${esc(h.id)}" style="--hc:${esc(h.color || '#f4a6c0')}" aria-pressed="${on}"><span class="ck">${on ? '✓' : ''}</span><span class="em" aria-hidden="true">${esc(h.emoji || '•')}</span>${esc(h.name)}${s > 1 ? `<span class="st">${s} seguidos</span>` : ''}</button>`; }).join('') : `<p class="small mute" style="margin:0">${habitsOf(uid).length ? 'Hoy no toca ninguno.' : 'Añade los hábitos que quieras seguir.'}</p><button class="btn2" data-act="habits">Añadir hábitos</button>`}</div>`, '<button class="lnk small" data-act="habits">Editar</button>')); }
  if (isOn('goals')) { const go = D('goals').items || []; cards.push(card('goals', ds, `<div class="list3">${[0, 1, 2].map((i) => `<div class="goal${go[i]?.done ? ' done' : ''}"><input type="checkbox" data-act="goalDone" data-i="${i}" ${go[i]?.done ? 'checked' : ''} aria-label="Hecho"><input class="f" data-in="goal" data-i="${i}" maxlength="120" value="${esc(go[i]?.t || '')}" placeholder="${['Algo pequeño y concreto', 'Otra cosa (opcional)', 'Y otra (opcional)'][i]}"></div>`).join('')}</div>`)); }
  if (isOn('gratitude')) { const gr = D('gratitude').items || []; cards.push(card('gratitude', ds, `<p class="small mute" style="margin:6px 0 0">Si te apetece: algo, por pequeño que sea, que agradezcas hoy.</p><div class="list3">${[0, 1, 2].map((i) => `<input class="f" data-in="grat" data-i="${i}" maxlength="160" value="${esc(gr[i] || '')}" placeholder="${i ? 'Otra (opcional)' : 'Un café calentito, un mensaje, descansar…'}" style="margin:0">`).join('')}</div>`)); }
  if (isOn('best')) cards.push(card('best', ds, `<input class="f" data-in="best" maxlength="200" value="${esc(D('best').t || '')}" placeholder="Aunque sea pequeño: una conversación, una canción, un rato tranquilo…" style="margin-top:10px">`));
  if (isOn('kindness')) cards.push(card('kindness', ds, `<input class="f" data-in="kind" maxlength="200" value="${esc(D('kindness').t || '')}" placeholder="Algo amable que hiciste o que te hicieron" style="margin-top:10px">`));
  const tx = D('text').t || '';
  return `${dayHead(n, true)}
  ${isOn('text') ? `<div class="prompt row sb" style="flex-wrap:nowrap"><span>✍️ ${esc(prompt)}</span><button class="lnk small" data-act="newPrompt" style="flex:none">Otra</button></div>` : ''}
  ${twoCols(cards)}
  ${isOn('text') ? `<section class="card" style="margin-top:14px"><div class="row sb"><h2><span class="e">📖</span>Querido diario…</h2><div class="row" style="gap:6px">${why('text')}${shareBtn('text', ds)}</div></div>${whyBox('text')}
    <textarea class="f journal" data-in="text" rows="8" maxlength="20000" placeholder="Escribe lo que quieras. No hace falta que sea bonito ni ordenado." style="margin-top:10px">${esc(tx)}</textarea>
    <div class="row sb"><span class="saved" data-saved="text"></span><span class="small mute b">${tx ? plural(tx.trim().split(/\s+/).length, 'palabra', 'palabras') : ''}</span></div>
    ${isOn('photos') ? `<div class="row sb" style="margin-top:12px"><h2><span class="e">📷</span>Fotos del día</h2>${shareBtn('photos', ds)}</div>
    <div class="photos">${photosOf(uid, ds).map((p) => `<div class="ph">${urls[p.path] ? `<img src="${esc(urls[p.path])}" alt="Foto del diario" data-zoom="${esc(urls[p.path])}" loading="lazy">` : ''}<button data-act="photoDel" data-id="${esc(p.id)}" aria-label="Borrar foto">×</button></div>`).join('')}<label class="add" aria-label="Añadir foto">＋<input type="file" accept="image/*" multiple data-in="photo" hidden></label></div>` : ''}
  </section>` : ''}
  <p class="small mute b" style="text-align:center;margin:18px 0 0">Nada es obligatorio: apunta solo lo que te apetezca. <a href="#ajustes" style="color:var(--pinkInk)">Elegir qué apuntar</a></p>`;
}

function customCard(c, ds, n) {
  const k = 'c_' + c.id, d = dataOf(me.id, ds, k);
  let body;
  if (c.type === 'check') body = `<div class="chips" style="margin-top:10px"><button class="chip" data-act="cDone" data-k="${k}" data-v="1" aria-pressed="${d.done === true}">✓ Hecho</button><button class="chip" data-act="cDone" data-k="${k}" data-v="0" aria-pressed="${d.done === false}">Hoy no</button></div>`;
  else body = stepper(k, 'n', d.n, c.unit || '', 1, c.type === 'count' ? null : null, 1e6, c.type === 'number');
  if (c.target && c.type !== 'check') { const v = d.n || 0, pct = Math.min(100, v / c.target * 100); body += `<div class="prog${v >= c.target ? ' ok' : ''}"><span style="width:${Math.round(pct)}%"></span></div><div class="goalmeta"><span>🎯 Al menos ${fmt1(c.target)}${c.unit ? ' ' + esc(c.unit) : ''} al día</span><span>${v >= c.target ? '¡Conseguido!' : ''}</span></div>`; }
  return card(k, ds, body, '', esc(c.name));
}
const customVal = (c, uid, ds) => { const d = dataOf(uid, ds, 'c_' + c.id); return c.type === 'check' ? (d.done === true ? 1 : d.done === false ? 0 : null) : (d.n == null || d.n === '' ? null : Number(d.n)); };

/* ---------------- diario del otro (solo lectura) ---------------- */
function vDayRead(uid, n) {
  const ds = dayStr(n), name = nameOf(uid), D = (k) => entry(uid, ds, k), cards = [];
  const mood = moodsOf(uid, ds);
  if (mood.length) cards.push(`<section class="card"><h2>💗 Ánimo</h2><div class="mchips">${mood.map((x) => `<span class="mchip"><i>${moodInfo(x.mood)?.[1] || '•'}</i>${hhmm(x.at)} · ${esc(moodLabel(x.mood, uid))}</span>`).join('')}</div>${(D('emotions')?.data.list || []).length ? `<div class="emos">${D('emotions').data.list.map((x) => `<span class="tagline">${esc(x)}</span>`).join('')}</div>` : ''}</section>`);
  else if ((D('emotions')?.data.list || []).length) cards.push(`<section class="card"><h2>🏷️ Emociones</h2><div class="emos">${D('emotions').data.list.map((x) => `<span class="tagline">${esc(x)}</span>`).join('')}</div></section>`);
  const gy = D('gym'); if (gy && gy.data.done != null) cards.push(`<section class="card"><h2>🏋️ Gimnasio</h2><p class="b" style="margin:8px 0 0;font-size:18px;color:var(--pinkInk)">${gy.data.done ? '💪 Ha ido' : 'Día de descanso'}</p>${(gy.data.type || []).length ? `<div class="emos">${gy.data.type.map((x) => `<span class="tagline">${esc(x)}</span>`).join('')}</div>` : ''}</section>`);
  for (const mk of ['sleep', 'move', 'bike', 'outdoor', 'mind', 'screen', 'water', 'food', 'caffeine']) {
    const M = METRICS[mk], e = D(M.kind); if (!e) continue; const v = metricVal(uid, ds, mk); if (v == null) continue;
    cards.push(`<section class="card"><h2>${TR[M.kind][1]} ${TR[M.kind][2]}</h2><p class="b" style="margin:8px 0 0;font-size:20px;color:var(--pinkInk)">${esc(fmtVal(mk, v))}</p>${mk === 'sleep' && e.data.q ? `<p style="margin:4px 0 0">${'🌙'.repeat(e.data.q)}</p>` : ''}</section>`);
  }
  const bo = D('body'); if (bo && (bo.data.energy || bo.data.stress)) cards.push(`<section class="card"><h2>⚡ Energía y estrés</h2><p style="margin:8px 0 0">Energía ${'⚡'.repeat(bo.data.energy || 0)}<br>Estrés ${'🌀'.repeat(bo.data.stress || 0)}</p></section>`);
  const so = D('social'); if (so && so.data.lvl != null) cards.push(`<section class="card"><h2>🤝 Conexión</h2><p class="b" style="margin:8px 0 0">${esc(SOCIAL[so.data.lvl])}${so.data.who ? ' · ' + esc(so.data.who) : ''}</p></section>`);
  const w = D('weather'); if (w && (w.data.w || w.data.temp != null)) { const wi = WEATHER.find((x) => x[0] === w.data.w); cards.push(`<section class="card"><h2>🌤️ El tiempo</h2><p class="tagline" style="margin:10px 0 0">${wi ? wi[1] + ' ' + wi[2] : ''}${w.data.temp != null && w.data.temp !== '' ? ' · ' + esc(w.data.temp) + ' °C' : ''}</p></section>`); }
  const sc = D('selfcare'); if (sc && (sc.data.list || []).length) cards.push(`<section class="card"><h2>🛁 Se ha cuidado</h2><div class="emos">${sc.data.list.map((x) => `<span class="tagline">${esc(x)}</span>`).join('')}</div></section>`);
  const hs = habitsOf(uid).filter((h) => (h.days || []).includes(isoDow(n))); if (hs.length) cards.push(`<section class="card"><h2>✅ Hábitos</h2><div class="habits">${hs.map((h) => { const on = checked(h.id, ds); return `<div class="hab${on ? ' on' : ''}" style="--hc:${esc(h.color || '#f4a6c0')}"><span class="ck">${on ? '✓' : ''}</span><span class="em">${esc(h.emoji || '•')}</span>${esc(h.name)}</div>`; }).join('')}</div></section>`);
  const go = D('goals'); if (go && (go.data.items || []).some((x) => x && x.t)) cards.push(`<section class="card"><h2>🎯 Tres cosas para hoy</h2><div class="list3">${go.data.items.filter((x) => x && x.t).map((x) => `<div class="b">${x.done ? '✅' : '⬜'} ${esc(x.t)}</div>`).join('')}</div></section>`);
  const gr = D('gratitude'); if (gr && (gr.data.items || []).some(Boolean)) cards.push(`<section class="card"><h2>🙏 Gratitud</h2><div class="list3">${gr.data.items.filter(Boolean).map((x) => `<div class="b">· ${esc(x)}</div>`).join('')}</div></section>`);
  for (const c of customsOf(uid)) { const v = customVal(c, uid, ds); if (v == null || !D('c_' + c.id)) continue; cards.push(`<section class="card"><h2>${esc(c.emoji || '⭐')} ${esc(c.name)}</h2><p class="b" style="margin:8px 0 0;font-size:18px;color:var(--pinkInk)">${c.type === 'check' ? (v ? '✓ Hecho' : 'Hoy no') : `${fmt1(v)}${c.unit ? ' ' + esc(c.unit) : ''}`}</p></section>`); }
  for (const [k, label] of [['best', '✨ Un momento para guardar'], ['kindness', '💝 Un gesto amable']]) { const e = D(k); if (e && e.data.t) cards.push(`<section class="card"><h2>${label}</h2><p class="hand" style="font-size:26px;margin:6px 0 0;color:var(--pinkInk)">${esc(e.data.t)}</p></section>`); }
  const big = [], tx = D('text'), ph = photosOf(uid, ds);
  if (tx && tx.data.t) big.push(`<section class="card" style="margin-top:14px"><h2>📖 Querido diario…</h2><p style="white-space:pre-wrap;line-height:1.6;margin:10px 0 0">${esc(tx.data.t)}</p></section>`);
  if (ph.length) big.push(`<section class="card" style="margin-top:14px"><h2>📷 Fotos</h2><div class="photos">${ph.map((p) => `<div class="ph">${urls[p.path] ? `<img src="${esc(urls[p.path])}" alt="Foto de ${esc(name)}" data-zoom="${esc(urls[p.path])}" loading="lazy">` : ''}</div>`).join('')}</div></section>`);
  return `${dayHead(n, false)}${cards.length || big.length ? `<div class="grid two">${cards.join('')}</div>${big.join('')}` : `<div class="card empty">${esc(name)} no ha compartido nada de este día.</div>`}`;
}

/* ---------------- Mes y año ---------------- */
const dominantMood = (uid, ds) => { const l = moodsOf(uid, ds); if (!l.length) return null; const c = {}; for (const x of l) c[x.mood] = (c[x.mood] || 0) + 1; const m = Math.max(...Object.values(c)); return l.slice().reverse().find((x) => c[x.mood] === m).mood; };
function donut(parts, center) {
  const tot = parts.reduce((s, p) => s + p[1], 0); if (!tot) return '';
  let a = 0; const R = 42, C = 2 * Math.PI * R;
  return `<svg viewBox="0 0 110 110" width="112" height="112" role="img" aria-label="Reparto">${parts.map(([, v, col]) => { const len = v / tot * C, s = `<circle cx="55" cy="55" r="${R}" fill="none" stroke="${col}" stroke-width="16" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-a}" transform="rotate(-90 55 55)"/>`; a += len; return s; }).join('')}<text x="55" y="61" text-anchor="middle" font-size="17" font-weight="900" fill="currentColor">${center ?? tot}</text></svg>`;
}
const ring = (pct) => donut([['a', Math.max(0.0001, pct), 'var(--pink)'], ['b', Math.max(0.0001, 100 - pct), 'var(--soft)']], Math.round(pct) + '%');
function monthRange(off) { const t = dDate(today()), first = new Date(t.getFullYear(), t.getMonth() + off, 1, 12); const a = dn(first), b = dn(new Date(first.getFullYear(), first.getMonth() + 1, 1, 12)) - 1; return { first, a, b, days: b - a + 1 }; }
// Cafeína: cada barra es el total equivalente en cafés; abajo las tazas y encima, en otro color, lo que suman las demás bebidas
function cafBars(uid, ds, days, max, goal) {
  const rows = Array.from({ length: days }, (_, i) => { const d = dataOf(uid, ds(i), 'caffeine'); if (d.n == null && !d.ex) return null; const cups = d.n || 0, tot = Math.round((cafMg(d) / CAF_MG) * 2) / 2; return { cups, tot }; });
  const m = Math.max(max || 0, ...rows.filter(Boolean).map((r) => r.tot), goal || 0) || 1, OTHER = '#9b7fd4';
  return `<div class="bars">${goal ? `<i class="gl" style="bottom:${goal / m * 100}%"></i>` : ''}${rows.map((r, i) => { if (!r || !r.tot) return `<span class="z" style="height:2%"></span>`; const pc = Math.min(100, (r.cups / r.tot) * 100); return `<span style="height:${Math.max(3, r.tot / m * 100)}%;background:linear-gradient(to top,var(--peach) ${pc}%,${OTHER} ${pc}%)" title="${i + 1}: ${fmt1(r.tot)} cafés en total (${r.cups} tazas)"></span>`; }).join('')}</div><div class="axis"><span>1</span><span>${Math.ceil(days / 2)}</span><span>${days}</span></div>
    <div class="row small b" style="gap:14px;margin-top:6px"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--peach);margin-right:4px"></i>Tazas de café</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${OTHER};margin-right:4px"></i>Otras bebidas (en cafés)</span></div>`;
}
function barsChart(vals, max, color, goal, labels) {
  const m = Math.max(max || 0, ...vals.filter((v) => v != null), goal || 0) || 1;
  return `<div class="bars">${goal ? `<i class="gl" style="bottom:${goal / m * 100}%"></i>` : ''}${vals.map((v, i) => `<span class="${v ? '' : 'z'}" style="height:${v ? Math.max(3, v / m * 100) : 2}%;background:${v ? color : ''}" title="${labels ? labels[i] : i + 1}: ${v == null ? '—' : fmt1(v)}"></span>`).join('')}</div><div class="axis"><span>1</span><span>${Math.ceil(vals.length / 2)}</span><span>${vals.length}</span></div>`;
}
function vStats(uid) {
  const isMe = uid === me.id, mode = isMe ? ui.mode : ui.pmode2 || 'mes';
  const seg = `<div class="seg"><button data-act="smode" data-v="mes" data-u="${isMe ? 'me' : 'p'}" aria-pressed="${mode === 'mes'}">Mes</button><button data-act="smode" data-v="ano" data-u="${isMe ? 'me' : 'p'}" aria-pressed="${mode === 'ano'}">Año</button></div>`;
  return seg + (mode === 'mes' ? vMonth(uid) : vYear(uid));
}
const shownFor = (uid, k) => uid === me.id ? isOn(k) : S.journal_entries.some((e) => e.user_id === uid && e.kind === k);
function vMonth(uid) {
  const isMe = uid === me.id, off = isMe ? ui.month : ui.pmonth, { first, a, b, days } = monthRange(off);
  const lead = (first.getDay() + 6) % 7, ds = (i) => dayStr(a + i);
  const head = `<div class="dayhead"><div><div class="d">${cap(MES[first.getMonth()])}</div><div class="sub">${first.getFullYear()}${isMe ? '' : ' · ' + esc(nameOf(uid))}</div></div><div class="nav2"><button class="btn2 sq" data-act="${isMe ? 'monPrev' : 'pmonPrev'}" aria-label="Mes anterior">‹</button><button class="btn2 sq" data-act="${isMe ? 'monNext' : 'pmonNext'}" aria-label="Mes siguiente" ${off >= 0 ? 'disabled' : ''}>›</button></div></div>`;
  const cards = [];
  // Objetivos
  const tg = isMe ? targetsOf(uid) : [];
  if (tg.length) cards.push(`<section class="card"><div class="row sb"><h2>🎯 Objetivos</h2>${isMe ? '<button class="lnk small" data-act="targets">Editar</button>' : ''}</div>${tg.map((t) => {
    let ok = 0, tot = 0, sq = '';
    if (t.period === 'semana') { for (let w = monday(a); w <= b; w += 7) { if (w > today()) { sq += '<i class="fut" title="Semana por venir"></i>'; continue; } const st = targetState(uid, t, Math.min(w + 6, today())); tot++; if (st.ok) ok++; sq += `<i class="${st.ok ? 'ok' : 'no'}" title="Semana del ${dDate(w).getDate()}: ${fmtVal(t.metric, st.val)}"></i>`; } }
    else for (let i = 0; i < days; i++) { if (a + i > today()) { sq += '<i class="fut"></i>'; continue; } const st = targetState(uid, t, a + i); if (st.val == null) { sq += `<i title="${i + 1}: sin dato"></i>`; continue; } tot++; if (st.ok) ok++; sq += `<i class="${st.ok ? 'ok' : 'no'}" title="${i + 1}: ${fmtVal(t.metric, st.val)}"></i>`; }
    return `<div class="tgt"><div class="ring">${ring(tot ? ok / tot * 100 : 0)}<div style="flex:1;min-width:0"><b>${esc(targetName(t))}</b><div class="small mute b">${t.period === 'semana' ? plural(ok, 'semana conseguida', 'semanas conseguidas') : plural(ok, 'día conseguido', 'días conseguidos')} de ${tot}</div><div class="fill">${sq}</div></div></div></div>`;
  }).join('')}</section>`);
  // Ánimo
  const mc = {}; for (const x of S.moods) if (x.user_id === uid && strDn(x.day) >= a && strDn(x.day) <= b) mc[x.mood] = (mc[x.mood] || 0) + 1;
  const cal = `<div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="h">${d}</div>`).join('')}${'<div></div>'.repeat(lead)}${Array.from({ length: days }, (_, i) => { const m = dominantMood(uid, ds(i)), info = m && moodInfo(m); return `<button class="c${info ? ' has' : ''}${a + i === today() ? ' today' : ''}" style="${info ? 'background:' + info[3] : ''}" data-act="goDay" data-v="${a + i}" data-u="${isMe ? 'me' : 'p'}" aria-label="Día ${i + 1}">${info ? `<i>${info[1]}</i>` : i + 1}</button>`; }).join('')}</div>`;
  cards.push(`<section class="card"><h2>💗 Ánimo</h2><div style="margin-top:10px">${cal}</div>${Object.keys(mc).length ? `<div class="donut" style="margin-top:12px">${donut(MOODS.filter((m) => mc[m[0]]).map((m) => [m[0], mc[m[0]], m[3]]))}<div class="legend">${MOODS.filter((m) => mc[m[0]]).map((m) => `<div><i style="background:${m[3]}"></i>${m[1]} ${esc(moodLabel(m[0], uid))} · ${mc[m[0]]}</div>`).join('')}</div></div>` : ''}</section>`);
  // Emociones
  const ec = {}; for (const e of S.journal_entries) if (e.user_id === uid && e.kind === 'emotions' && strDn(e.day) >= a && strDn(e.day) <= b) for (const x of e.data.list || []) ec[x] = (ec[x] || 0) + 1;
  const et = Object.entries(ec).sort((x, y) => y[1] - x[1]).slice(0, 8);
  if (et.length) cards.push(`<section class="card"><h2>🏷️ Emociones del mes</h2>${et.map(([k, v]) => `<div class="hbar"><span>${esc(k)}</span><span class="t"><span style="width:${v / et[0][1] * 100}%"></span></span><span>${v}</span></div>`).join('')}</section>`);
  // Medidas
  for (const mk of Object.keys(METRICS)) {
    const M = METRICS[mk]; if (mk === 'social' || !shownFor(uid, M.kind)) continue;
    const vals = Array.from({ length: days }, (_, i) => metricVal(uid, ds(i), mk)), got = vals.filter((v) => v != null); if (!got.length) continue;
    const avg = got.reduce((s, v) => s + v, 0) / got.length, sum = got.reduce((s, v) => s + v, 0), t = isMe && targetsOf(uid).find((x) => x.metric === mk && x.period === 'dia');
    cards.push(`<section class="card"><h2>${mk === 'stress' ? '🌀' : TR[M.kind][1]} ${M.short}</h2><div class="stats">${M.agg === 'sum' ? '' : `<div class="stat"><div class="n">${esc(fmtVal(mk, avg))}</div><div class="l">de media</div></div>`}${M.agg === 'sum' ? `<div class="stat"><div class="n">${fmt1(sum)}</div><div class="l">${M.unit} en total</div></div><div class="stat"><div class="n">${fmt1(sum / Math.max(1, Math.min(days, today() - a + 1)) * 7)}</div><div class="l">${M.unit} por semana</div></div>` : `<div class="stat"><div class="n">${esc(fmtVal(mk, M.op === '<=' ? Math.min(...got) : Math.max(...got)))}</div><div class="l">${M.op === '<=' ? 'el día más bajo' : 'el mejor día'}</div></div>`}<div class="stat"><div class="n">${got.length}</div><div class="l">días apuntados</div></div></div>${mk === 'caffeine' ? cafBars(uid, ds, days, M.max, t ? t.value : null) : barsChart(vals, M.max, M.color, t ? t.value : null)}</section>`);
  }
  // Apartados propios
  for (const c of customsOf(uid)) {
    const vals = Array.from({ length: days }, (_, i) => customVal(c, uid, ds(i))), got = vals.filter((v) => v != null); if (!got.length) continue;
    if (c.type === 'check') { const ok = got.filter(Boolean).length; cards.push(`<section class="card"><h2>${esc(c.emoji || '⭐')} ${esc(c.name)}</h2><div class="tgt"><div class="ring">${ring(ok / got.length * 100)}<div style="flex:1;min-width:0"><b>${plural(ok, 'día hecho', 'días hechos')}</b><div class="small mute b">de ${plural(got.length, 'día apuntado', 'días apuntados')}</div><div class="fill">${vals.map((v, i) => `<i class="${a + i > today() ? 'fut' : v === 1 ? 'ok' : v === 0 ? 'no' : ''}" title="${i + 1}"></i>`).join('')}</div></div></div></div></section>`); }
    else { const sum = got.reduce((x, y) => x + y, 0); cards.push(`<section class="card"><h2>${esc(c.emoji || '⭐')} ${esc(c.name)}</h2><div class="stats"><div class="stat"><div class="n">${fmt1(sum / got.length)}</div><div class="l">${esc(c.unit || '')} de media</div></div><div class="stat"><div class="n">${fmt1(sum)}</div><div class="l">${esc(c.unit || '')} en total</div></div><div class="stat"><div class="n">${got.length}</div><div class="l">días apuntados</div></div></div>${barsChart(vals, c.target || 0, 'var(--pink)', c.target || null)}</section>`); }
  }
  // Conexión, tiempo
  if (shownFor(uid, 'social')) { const sc = [0, 0, 0, 0]; for (let i = 0; i < days; i++) { const v = metricVal(uid, ds(i), 'social'); if (v != null) sc[v]++; } if (sc.some(Boolean)) cards.push(`<section class="card"><h2>🤝 Conexión</h2><div class="donut" style="margin-top:8px">${donut(SOCIAL.map((l, i) => [l, sc[i], ['#e9dfe3', '#fbcfb5', '#f4a6c0', '#c9577f'][i]]).filter((x) => x[1]))}<div class="legend">${SOCIAL.map((l, i) => sc[i] ? `<div><i style="background:${['#e9dfe3', '#fbcfb5', '#f4a6c0', '#c9577f'][i]}"></i>${l} · ${sc[i]}</div>` : '').join('')}</div></div></section>`); }
  const wc = {}; for (let i = 0; i < days; i++) { const w = dataOf(uid, ds(i), 'weather').w; if (w) wc[w] = (wc[w] || 0) + 1; }
  if (Object.keys(wc).length) cards.push(`<section class="card"><h2>🌤️ El tiempo</h2><div class="chips" style="margin-top:10px">${WEATHER.filter((w) => wc[w[0]]).map((w) => `<span class="tagline">${w[1]} ${plural(wc[w[0]], 'día', 'días')}</span>`).join('')}</div></section>`);
  // Hábitos
  const hs = habitsOf(uid);
  if (hs.length) {
    const dayPct = Array.from({ length: days }, (_, i) => { const due = hs.filter((h) => (h.days || []).includes(isoDow(a + i))); return due.length && a + i <= today() ? due.filter((h) => checked(h.id, ds(i))).length / due.length * 100 : null; });
    cards.push(`<section class="card"><h2>✅ Hábitos</h2><p class="small mute b" style="margin:4px 0 0">% de hábitos hechos cada día</p>${barsChart(dayPct, 100, 'var(--pink)')}
      <div class="hgrid" style="margin-top:12px"><table><tbody>${hs.map((h) => { let due = 0, done = 0; const cells = Array.from({ length: days }, (_, i) => { const d = (h.days || []).includes(isoDow(a + i)), on = checked(h.id, ds(i)); if (d && a + i <= today()) { due++; if (on) done++; } return `<td class="${on ? 'on' : ''}" style="--hc:${esc(h.color || '#f4a6c0')};${d ? '' : 'opacity:.35'}" title="${i + 1}"></td>`; }).join(''); return `<tr><th>${esc(h.emoji || '')} ${esc(h.name)}</th>${cells}<td class="pct">${due ? Math.round(done / due * 100) + '%' : '—'}</td></tr>`; }).join('')}</tbody></table></div></section>`);
  }
  // Escritura
  const inM = (e) => e.user_id === uid && strDn(e.day) >= a && strDn(e.day) <= b;
  const texts = S.journal_entries.filter((e) => inM(e) && e.kind === 'text' && e.data.t), bests = S.journal_entries.filter((e) => inM(e) && e.kind === 'best' && e.data.t).sort((x, y) => x.day.localeCompare(y.day));
  const grat = S.journal_entries.filter((e) => inM(e) && e.kind === 'gratitude').reduce((s, e) => s + (e.data.items || []).filter(Boolean).length, 0);
  if (texts.length || bests.length || grat) cards.push(`<section class="card"><h2>📖 Escritura</h2><div class="stats"><div class="stat"><div class="n">${texts.length}</div><div class="l">días escritos</div></div><div class="stat"><div class="n">${texts.reduce((s, e) => s + e.data.t.trim().split(/\s+/).length, 0)}</div><div class="l">palabras</div></div><div class="stat"><div class="n">${grat}</div><div class="l">cosas agradecidas</div></div></div>${bests.length ? `<h3 style="font-size:15px;margin:14px 0 6px">✨ Momentos para guardar</h3><div class="list3">${bests.map((e) => `<button class="hab" style="min-height:40px" data-act="goDay" data-v="${strDn(e.day)}" data-u="${isMe ? 'me' : 'p'}"><span class="small mute b" style="min-width:42px">${dDate(strDn(e.day)).getDate()} ${MES[dDate(strDn(e.day)).getMonth()].slice(0, 3)}</span>${esc(e.data.t)}</button>`).join('')}</div>` : ''}</section>`);
  return `${head}<div class="grid two">${cards.join('')}</div>`;
}
function vYear(uid) {
  const isMe = uid === me.id, y = dDate(today()).getFullYear() + (isMe ? ui.year : (ui.pyear || 0));
  const head = `<div class="dayhead"><div><div class="d">${y}</div><div class="sub">El año${isMe ? '' : ' de ' + esc(nameOf(uid))}</div></div><div class="nav2"><button class="btn2 sq" data-act="yPrev" data-u="${isMe ? 'me' : 'p'}" aria-label="Año anterior">‹</button><button class="btn2 sq" data-act="yNext" data-u="${isMe ? 'me' : 'p'}" aria-label="Año siguiente" ${y >= dDate(today()).getFullYear() ? 'disabled' : ''}>›</button></div></div>`;
  const months = Array.from({ length: 12 }, (_, m) => { const a = dn(new Date(y, m, 1, 12)), b = dn(new Date(y, m + 1, 1, 12)) - 1; return { a, b: Math.min(b, today()) }; });
  const ylab = `<div class="ylab">${MES.map((m) => `<span>${m[0].toUpperCase()}</span>`).join('')}</div>`;
  const ybars = (vals, color, max) => { const mx = Math.max(max || 0, ...vals.filter((v) => v != null)) || 1; return `<div class="ybars">${vals.map((v, i) => `<span class="${v ? '' : 'z'}" style="height:${v ? Math.max(3, v / mx * 100) : 2}%;background:${v ? color : ''}" title="${MES[i]}: ${v == null ? '—' : fmt1(v)}"></span>`).join('')}</div>${ylab}`; };
  const cards = [];
  // Año en píxeles
  const rows = MES.map((m, mi) => { const nd = new Date(y, mi + 1, 0).getDate(); return `<div class="m">${m.slice(0, 3)}</div>${Array.from({ length: 31 }, (_, d) => { if (d >= nd) return '<div style="visibility:hidden"></div>'; const k = dn(new Date(y, mi, d + 1, 12)), md = dominantMood(uid, dayStr(k)), info = md && moodInfo(md); return `<div style="${info ? 'background:' + info[3] : ''}" title="${d + 1} ${m}${info ? ': ' + esc(moodLabel(md, uid)) : ''}"></div>`; }).join('')}`; }).join('');
  cards.push(`<section class="card"><h2>🟪 El año en píxeles</h2><p class="small mute b" style="margin:4px 0 10px">Cada cuadradito es un día, del color del ánimo que más se repitió.</p><div class="pixels">${rows}</div><div class="legend" style="grid-template-columns:repeat(3,1fr);margin-top:10px">${MOODS.map((m) => `<div><i style="background:${m[3]}"></i>${esc(moodLabel(m[0], uid))}</div>`).join('')}</div></section>`);
  const yc = {}; for (const x of S.moods) if (x.user_id === uid && x.day.startsWith(String(y))) yc[x.mood] = (yc[x.mood] || 0) + 1;
  if (Object.keys(yc).length) cards.push(`<section class="card"><h2>💗 Ánimo del año</h2><div class="donut" style="margin-top:8px">${donut(MOODS.filter((m) => yc[m[0]]).map((m) => [m[0], yc[m[0]], m[3]]))}<div class="legend">${MOODS.filter((m) => yc[m[0]]).map((m) => `<div><i style="background:${m[3]}"></i>${m[1]} ${esc(moodLabel(m[0], uid))} · ${yc[m[0]]}</div>`).join('')}</div></div></section>`);
  // Objetivos por mes
  const tg = isMe ? targetsOf(uid) : [];
  if (tg.length) cards.push(`<section class="card"><div class="row sb"><h2>🎯 Objetivos por mes</h2>${isMe ? '<button class="lnk small" data-act="targets">Editar</button>' : ''}</div>${tg.map((t) => { const vals = months.map(({ a, b }) => { let ok = 0, tot = 0; if (a > today()) return null; if (t.period === 'semana') { for (let w = monday(a); w <= b; w += 7) { const st = targetState(uid, t, Math.min(w + 6, today())); tot++; if (st.ok) ok++; } } else for (let d = a; d <= b; d++) { const st = targetState(uid, t, d); if (st.val == null) continue; tot++; if (st.ok) ok++; } return tot ? ok / tot * 100 : null; }); return `<div class="tgt"><b class="small">${esc(targetName(t))}</b>${ybars(vals, 'var(--pink)', 100)}</div>`; }).join('')}</section>`);
  // Medidas por mes
  for (const mk of Object.keys(METRICS)) {
    const M = METRICS[mk]; if (!shownFor(uid, M.kind)) continue;
    const vals = months.map(({ a, b }) => { const got = []; for (let d = a; d <= b; d++) { const v = metricVal(uid, dayStr(d), mk); if (v != null) got.push(v); } return got.length ? got.reduce((s, v) => s + v, 0) / (M.agg === 'sum' ? 1 : got.length) : null; });
    if (!vals.some((v) => v != null)) continue;
    cards.push(`<section class="card"><h2>${mk === 'stress' ? '🌀' : TR[M.kind][1]} ${M.short}</h2><p class="small mute b" style="margin:4px 0 0">${M.agg === 'sum' ? `Total de cada mes (${M.unit})` : 'Media diaria de cada mes'}</p>${ybars(vals, M.color, M.agg === 'sum' ? 0 : M.max)}</section>`);
  }
  // Apartados propios por mes
  for (const c of customsOf(uid)) {
    const vals = months.map(({ a, b }) => { const got = []; for (let d = a; d <= b; d++) { const v = customVal(c, uid, dayStr(d)); if (v != null) got.push(v); } return got.length ? got.reduce((x, y) => x + y, 0) / got.length * (c.type === 'check' ? 100 : 1) : null; });
    if (!vals.some((v) => v != null)) continue;
    cards.push(`<section class="card"><h2>${esc(c.emoji || '⭐')} ${esc(c.name)}</h2><p class="small mute b" style="margin:4px 0 0">${c.type === 'check' ? '% de días hechos cada mes' : 'Media diaria de cada mes'}</p>${ybars(vals, 'var(--pink)', c.type === 'check' ? 100 : 0)}</section>`);
  }
  // Hábitos por mes
  const hs = habitsOf(uid);
  if (hs.length) cards.push(`<section class="card"><h2>✅ Hábitos por mes</h2>${hs.map((h) => { const sq = months.map(({ a, b }, i) => { if (a > today()) return '<i class="fut"></i>'; let due = 0, done = 0; for (let d = a; d <= b; d++) { if (!(h.days || []).includes(isoDow(d))) continue; due++; if (checked(h.id, dayStr(d))) done++; } const p = due ? done / due : 0; return `<i style="background:${esc(h.color || '#f4a6c0')};opacity:${due ? 0.15 + p * 0.85 : 0.08}" title="${MES[i]}: ${due ? Math.round(p * 100) + '%' : '—'}"></i>`; }).join(''); return `<div class="row" style="flex-wrap:nowrap;margin-top:8px"><span class="small b" style="width:120px;flex:none">${esc(h.emoji || '')} ${esc(h.name)}</span><div class="fill" style="grid-template-columns:repeat(12,1fr);flex:1;margin:0">${sq}</div></div>`; }).join('')}${ylab.replace('class="ylab"', 'class="ylab" style="margin-left:128px"')}</section>`);
  // Escritura por mes
  const wv = months.map(({ a, b }) => S.journal_entries.filter((e) => e.user_id === uid && e.kind === 'text' && e.data.t && strDn(e.day) >= a && strDn(e.day) <= b).length || null);
  if (wv.some(Boolean)) cards.push(`<section class="card"><h2>📖 Días escritos por mes</h2>${ybars(wv, 'var(--lilac)')}</section>`);
  return `${head}<div class="grid two">${cards.join('')}</div>`;
}

/* ---------------- pareja ---------------- */
function vOtro() {
  if (!partner) return '<div class="card empty">Cuando tu pareja entre en Dúo, aquí verás lo que comparta de su diario.</div>';
  const seg = `<div class="seg"><button data-act="pmode" data-v="dia" aria-pressed="${ui.pmode === 'dia'}">Día</button><button data-act="pmode" data-v="mes" aria-pressed="${ui.pmode === 'mes'}">Mes</button><button data-act="pmode" data-v="ano" aria-pressed="${ui.pmode === 'ano'}">Año</button><button data-act="pmode" data-v="cmp" aria-pressed="${ui.pmode === 'cmp'}">⚖️ Comparar</button></div>`;
  return seg + (ui.pmode === 'dia' ? vDayRead(partner.id, today() + ui.pday) : ui.pmode === 'mes' ? vMonth(partner.id) : ui.pmode === 'cmp' ? vCompare() : vYear(partner.id));
}
const colorOfM = (uid) => (S.members.find((m) => m.id === uid) || {}).color || '#c9577f';
function vCompare() {
  const off = ui.cmonth || 0, { first, a, b } = monthRange(off), ids = [me.id, partner.id], names = ['Tú', partner.name];
  const offOf = (uid) => (Array.isArray(settingsOf(uid).cmp_off) ? settingsOf(uid).cmp_off : []), myOff = offOf(me.id);
  const skip = [...new Set([...myOff, ...offOf(partner.id)])];
  const rows = compareRange({ entries: S.journal_entries, ids, from: a, to: Math.min(b, today()), moods: S.moods, skip });
  const shown = rows.filter((r) => r.both), wins = [0, 0]; for (const r of shown) if (r.win != null) wins[r.win]++;
  const head = `<div class="dayhead"><div><div class="d">${cap(MES[first.getMonth()])}</div><div class="sub">${first.getFullYear()} · tú y ${esc(partner.name)}</div></div><div class="nav2"><button class="btn2 sq" data-act="cmpCfg" aria-label="Qué comparar" title="Qué comparar">⚙️</button><button class="btn2 sq" data-act="cmpPrev" aria-label="Mes anterior">‹</button><button class="btn2 sq" data-act="cmpNext" aria-label="Mes siguiente" ${off >= 0 ? 'disabled' : ''}>›</button></div></div>`;
  const ps = settingsOf(partner.id).share || {}, ms = mySettings()?.share || {};
  const theyHide = [...new Set(CMP.filter((c) => isOn(c[1]) && !ps[c[1]]).map((c) => TR[c[1]] ? TR[c[1]][2] : c[2]))];
  const iHide = [...new Set(CMP.filter((c) => isOn(c[1]) && !ms[c[1]]).map((c) => TR[c[1]] ? TR[c[1]][2] : c[2]))];
  const card = (r) => { const mx = Math.max(...r.vals.map((v) => v || 0)) || 1; return `<section class="card"><div class="row sb"><h2>${r.emoji} ${esc(r.label)}</h2><span class="small mute b">${r.key === 'mood' ? 'en el mes' : r.agg === 'sum' ? 'total del mes' : 'media diaria'}</span></div>
    ${ids.map((uid, i) => `<div class="cbar"><span class="nm">${esc(names[i])}</span><span class="t"><span style="width:${Math.round((r.vals[i] || 0) / mx * 100)}%;background:${esc(colorOfM(uid))}"></span></span><b>${esc(fmtCmp(r.key, r.vals[i]))}${r.win === i ? ' 👑' : ''}</b></div>`).join('')}
    <p class="small mute" style="margin:6px 0 0">${r.win == null ? 'Empate' : `Gana ${r.win === 0 ? 'tú' : esc(partner.name)}`} · ${r.better === 'hi' ? 'cuanto más, mejor' : 'cuanto menos, mejor'}</p></section>`; };
  const cfg = ui.cmpCfg ? `<section class="card" style="margin-bottom:14px"><h2>⚙️ Qué comparar</h2><p class="small mute" style="margin:4px 0 6px">Lo que quites no sale ni aquí ni en el resumen del mes de Dúo.${offOf(partner.id).length ? ` ${esc(partner.name)} ha quitado: ${esc(CMP_ALL.filter((c) => offOf(partner.id).includes(c[0])).map((c) => c[2].toLowerCase()).join(', '))}.` : ''}</p>
    ${CMP_ALL.map(([k, e, l]) => `<label class="switch"><span>${e} ${esc(l)}</span><input type="checkbox" data-cmp="${k}" ${myOff.includes(k) ? '' : 'checked'}></label>`).join('')}</section>` : '';
  return `${head}${cfg}
    ${shown.length ? `<section class="card" style="margin-bottom:14px;text-align:center"><p class="b" style="margin:0;font-size:18px">Tú ${wins[0]} · ${wins[1]} ${esc(partner.name)}</p><p class="small mute b" style="margin:4px 0 0">${wins[0] === wins[1] ? 'Vais empate' : `Este mes va ganando ${wins[0] > wins[1] ? 'tú' : esc(partner.name)}`}</p></section>` : ''}
    ${shown.length ? `<div class="grid two">${shown.map(card).join('')}</div>` : '<div class="card empty">Aún no hay nada que comparar este mes.</div>'}
    ${theyHide.length ? `<p class="small mute b" style="margin:16px 0 0">${esc(partner.name)} no comparte: ${esc(theyHide.join(', ').toLowerCase())}. Si quiere, lo puede activar en sus Ajustes › «Qué ve…».</p>` : ''}
    ${iHide.length ? `<p class="small mute b" style="margin:8px 0 0">Para que ${esc(partner.name)} vea la comparativa contigo, tendrías que compartir: ${esc(iHide.join(', ').toLowerCase())} (<a href="#ajustes" style="color:var(--pinkInk)">Ajustes</a>).</p>` : ''}`;
}

/* ---------------- ajustes ---------------- */
function vSettings() {
  const s = mySettings() || { share: {}, reminder_hour: 22 }, th = localStorage.getItem('petalo.theme') || 'light', bg = localStorage.getItem('petalo.bg') || 'nube';
  const tg = targetsOf(me.id);
  return `<div class="dayhead"><div><div class="d">Ajustes</div><div class="sub">${esc(me.name)}</div></div></div>
  <div class="grid two">
    <section class="card"><h2>📝 Qué quiero apuntar</h2><p class="small mute" style="margin:4px 0 6px">Activa solo lo que te sirva. Pulsa la «i» de cada apartado para ver por qué se recomienda.</p>
      ${trackersFor(me.id).filter(([k]) => !hiddenList().includes(k)).map(([k, e, l]) => `<label class="switch"><span>${e} ${esc(l)}${customOf(k) ? ' <button class="lnk small" data-act="cEdit" data-id="' + esc(customOf(k).id) + '">editar</button>' : ''}</span><input type="checkbox" data-enable="${k}" ${isOn(k) ? 'checked' : ''}></label>`).join('')}
      <button class="btn2" data-act="cNew" data-u="${esc(me.id)}" style="margin-top:10px">＋ Crear un apartado</button>${isAdmin() ? ' <a class="btn2" href="#panel" style="display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:999px;text-decoration:none;margin-top:10px">🛠️ Panel de control</a>' : ''}
    </section>
    <div class="grid" style="align-content:start">
      <section class="card"><div class="row sb"><h2>🎯 Mis objetivos</h2><button class="btn2" data-act="targetNew">＋ Añadir</button></div>
        ${tg.length ? tg.map((t) => `<div class="switch"><span>${esc(targetName(t))}</span><span class="row" style="gap:4px"><button class="btn2 sq" data-act="targetEdit" data-id="${esc(t.id)}" aria-label="Editar">✎</button></span></div>`).join('') : '<p class="small mute">Aún no tienes objetivos.</p>'}
        <p class="small mute" style="margin:8px 0 0">Mejor pocos y realistas. Se ven en Hoy con su barrita y en Mes y año.</p></section>
      <section class="card"><h2>👁 Qué ve ${esc(partner ? partner.name : 'tu pareja')}</h2><p class="small mute" style="margin:4px 0 6px">Lo apagado solo lo ves tú. El ánimo es el de Dúo y lo veis los dos. El texto y las fotos también se cambian día a día.</p>
        ${trackersFor(me.id).filter(([k]) => isOn(k)).map(([k, e, l]) => `<label class="switch"><span>${e} ${esc(l)}${['text', 'photos'].includes(k) ? ' <span class="small mute">(por defecto)</span>' : ''}</span><input type="checkbox" data-share="${k}" ${s.share && s.share[k] ? 'checked' : ''}></label>`).join('')}
      </section>
      <section class="card"><h2>🖼️ Fondo</h2><div class="bgs">${BGS.map(([k, l, css]) => `<button data-act="bg" data-v="${k}" aria-pressed="${bg === k}" style="background:${css}">${esc(l)}</button>`).join('')}<label class="bgs-ph" style="display:contents"><button type="button" data-act="bgPhoto" aria-pressed="${bg === 'foto'}" style="${bg === 'foto' && localStorage.getItem('petalo.bgimg') ? `background:url('${localStorage.getItem('petalo.bgimg')}') center/cover` : 'background:var(--soft2)'}">📷 Foto</button></label></div>
        ${bg === 'foto' ? `<label class="f-l" for="bgop">Intensidad de la foto</label><input id="bgop" type="range" min="15" max="100" value="${Math.round((Number(localStorage.getItem('petalo.bgop')) || 0.45) * 100)}" style="width:100%;accent-color:var(--pinkInk)">` : ''}
        <input type="file" accept="image/*" id="bgFile" hidden>
        <p class="small mute" style="margin:8px 0 0">El fondo se guarda solo en este dispositivo.</p>
        <h2 style="margin-top:16px">🎨 Aspecto</h2><div class="opts" style="margin-top:8px">${[['light', 'Claro'], ['auto', 'Como el móvil'], ['dark', 'Oscuro']].map(([k, l]) => `<button data-act="theme" data-v="${k}" aria-pressed="${th === k}">${l}</button>`).join('')}</div></section>
      <section class="card"><h2>📲 Pasos automáticos (iPhone)</h2>${shortcutBox()}</section>
      <section class="card"><h2>🎬 Guardar vídeos desde TikTok</h2>${videoShortcutBox()}</section>
      <section class="card"><h2>🔔 Recordatorio</h2><p class="small mute" style="margin:4px 0 8px">Un aviso para escribir, solo si ese día aún no has apuntado nada.</p>
        <select class="f" id="remH"><option value="">Sin recordatorio</option>${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${s.reminder_hour === h ? 'selected' : ''}>A las ${h}:00</option>`).join('')}</select>
        <div id="pushBox" style="margin-top:10px"></div>
        <h2 style="margin-top:16px">🌤️ El tiempo</h2><p class="small mute" style="margin:4px 0 8px">«Rellenar» usa ${s.lat ? 'tu ubicación guardada' : 'Burgos'}.</p><button class="btn2" data-act="setLoc">📍 Usar mi ubicación</button>
        <h2 style="margin-top:16px">✅ Hábitos</h2><button class="btn2" style="margin-top:8px" data-act="habits">Editar mis hábitos</button>
        <div class="row sb" style="margin-top:20px"><span class="small mute b">Pétalo ${VERSION}</span><button class="lnk" data-act="logout">Cerrar sesión</button></div></section>
    </div>
  </div>`;
}
const IMPORT_FN = 'https://ttpaqtziykqzsqtaquzo.supabase.co/functions/v1/petalo-import';
const importUrl = () => `${IMPORT_FN}?t=${ui.token ? ui.token.token : ''}&steps=`;
function shortcutBox() {
  if (ui.token === undefined) { ui.token = null; api.myToken().then((t) => { ui.token = t; if (view === 'ajustes' && !typing()) render(); }).catch(() => {}); }
  const t = ui.token;
  if (!t) return `<p class="small mute" style="margin:4px 0 10px">Con la app <b>Atajos</b> del iPhone, Pétalo puede apuntar solo los pasos de la app Salud cada noche. Se prepara una vez y luego va solo. (En Android no se puede.)</p><button class="btn2" data-act="newToken">Empezar</button>`;
  return `<p class="small mute" style="margin:4px 0 8px">${t.last_used ? `✓ Funciona. Último envío: ${new Date(t.last_used).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` : 'Aún no ha llegado nada del atajo.'}</p>
    <label class="f-l" for="impUrl">Tu enlace personal (no lo compartas)</label>
    <div class="row" style="flex-wrap:nowrap"><input class="f" id="impUrl" readonly value="${esc(importUrl())}" style="font-size:12px"><button class="btn2" data-act="copyUrl">Copiar</button></div>
    <ol class="small steps" style="margin:12px 0 0;padding-left:20px;line-height:1.55">
      <li>Copia el enlace de arriba.</li>
      <li>Abre <b>Atajos</b> › pestaña <b>Automatización</b> › <b>+</b> › <b>Hora del día</b>. Pon <b>23:30</b>, <b>Diariamente</b> y <b>Ejecutar de inmediato</b>. Pulsa <b>Siguiente</b> › <b>Nuevo atajo en blanco</b>.</li>
      <li>Añade la acción <b>Buscar muestras de Salud</b>: tipo <b>Pasos</b>, fecha de inicio <b>es hoy</b>.</li>
      <li>Añade <b>Calcular estadísticas</b> › <b>Suma</b> de las muestras.</li>
      <li>Añade <b>Obtener contenido de la URL</b>: pega el enlace y, justo al final (después de <b>steps=</b>), mete la variable <b>Estadísticas</b>.</li>
      <li>La primera vez te pedirá permiso para leer Salud y conectarse: dale a <b>Permitir siempre</b>. Puedes probarlo con ▶︎.</li>
    </ol>
    <button class="lnk small" data-act="newToken" style="margin-top:10px">Crear un enlace nuevo</button>`;
}
const SAVE_FN = 'https://ttpaqtziykqzsqtaquzo.supabase.co/functions/v1/petalo-save';
function videoShortcutBox() {
  if (!isIOS) return '<p class="small mute" style="margin:4px 0 0">En Android: instala Pétalo (menú del navegador › Añadir a pantalla de inicio) y en TikTok pulsa Compartir › Más › Pétalo. También puedes copiar el enlace y pegarlo en Vídeos.</p>';
  if (ui.token === undefined) shortcutBox();
  const t = ui.token;
  if (!t) return `<p class="small mute" style="margin:4px 0 10px">Con un atajo, en TikTok pulsas Compartir y lo mandas a Pétalo sin copiar nada. Se prepara una vez.</p><button class="btn2" data-act="newToken">Empezar</button>`;
  return `<p class="small mute" style="margin:4px 0 8px">Al compartir desde TikTok te sale la lista de tus carpetas y lo guarda directamente en la que elijas. Solo se guarda el enlace y la carátula; no se descarga nada al móvil.</p>
    <label class="f-l" for="svList">Enlace 1 · lista de carpetas</label>
    <div class="row" style="flex-wrap:nowrap"><input class="f" id="svList" readonly value="${esc(`${SAVE_FN}?t=${t.token}&list=1`)}" style="font-size:12px"><button class="btn2" data-act="copyField" data-v="svList">Copiar</button></div>
    <label class="f-l" for="svUrl">Enlace 2 · guardar</label>
    <div class="row" style="flex-wrap:nowrap"><input class="f" id="svUrl" readonly value="${esc(SAVE_FN)}" style="font-size:12px"><button class="btn2" data-act="copyField" data-v="svUrl">Copiar</button></div>
    <label class="f-l" for="svTok">Tu código (no lo compartas)</label>
    <div class="row" style="flex-wrap:nowrap"><input class="f" id="svTok" readonly value="${esc(t.token)}" style="font-size:12px"><button class="btn2" data-act="copyField" data-v="svTok">Copiar</button></div>
    <ol class="small steps" style="margin:12px 0 0;padding-left:20px;line-height:1.55">
      <li>Abre <b>Atajos</b> › <b>+</b> (atajo nuevo) y llámalo <b>Guardar en Pétalo</b>.</li>
      <li>Pulsa la <b>ⓘ</b> y activa <b>Mostrar en la hoja de compartir</b>. Arriba, que reciba <b>URL</b> y <b>Texto</b>.</li>
      <li>Añade <b>Obtener contenido de la URL</b> y pega el <b>enlace 1</b>.</li>
      <li>Añade <b>Dividir texto</b> (el contenido de la URL) por <b>Saltos de línea</b>.</li>
      <li>Añade <b>Elegir de la lista</b> (el texto dividido).</li>
      <li>Añade otro <b>Obtener contenido de la URL</b>: pega el <b>enlace 2</b>, pon el método en <b>POST</b>, cuerpo <b>JSON</b> y añade tres campos de texto: <b>t</b> = tu código · <b>f</b> = variable <b>Elemento elegido</b> · <b>url</b> = variable <b>Entrada del atajo</b>.</li>
      <li>Añade <b>Mostrar notificación</b> con el <b>Contenido de la URL</b> (te dirá en qué carpeta se ha guardado).</li>
      <li>En TikTok: <b>Compartir</b> › <b>Más</b> › <b>Guardar en Pétalo</b> › eliges la carpeta. Listo.</li>
    </ol>
    <p class="small mute" style="margin:8px 0 0">Si creas o cambias de nombre una carpeta, aparece sola en la lista; no hay que tocar el atajo.</p>`;
}
function targetForm(t) {
  const isNew = !t; t = t || { id: rnd(), metric: 'sleep', op: '>=', value: 7, period: 'dia' };
  let mk = t.metric, op = t.op, period = t.period;
  const draw = () => {
    openModal(`<form id="fT"><h2>${isNew ? 'Nuevo objetivo' : 'Editar objetivo'}</h2>
      <label class="f-l" for="tM">Qué quieres medir</label><select class="f" id="tM">${Object.entries(METRICS).map(([k, M]) => `<option value="${k}" ${k === mk ? 'selected' : ''}>${esc(M.label)}</option>`).join('')}</select>
      <label class="f-l">Cómo</label><div class="opts">${[['>=', 'Al menos'], ['<=', 'Como mucho']].map(([k, l]) => `<button type="button" data-op="${k}" aria-pressed="${op === k}">${l}</button>`).join('')}</div>
      <label class="f-l" for="tV">Cantidad${METRICS[mk].unit ? ' (' + METRICS[mk].unit + ')' : ''}</label><input class="f" id="tV" type="number" inputmode="decimal" step="${mk === 'sleep' || mk === 'screen' ? 0.5 : mk === 'move' ? 500 : 1}" min="0" value="${esc(t.metric === mk ? t.value : METRICS[mk].def)}">
      ${mk === 'social' ? '<p class="small mute" style="margin:4px 0 0">0 nada · 1 un poco · 2 bastante · 3 mucho</p>' : ''}
      <label class="f-l">Cada</label><div class="opts">${[['dia', 'Día'], ['semana', 'Semana']].map(([k, l]) => `<button type="button" data-pe="${k}" aria-pressed="${period === k}">${l}</button>`).join('')}</div>
      <p class="small mute" style="margin:10px 0 0">Sugerido: ${esc(targetName({ metric: mk, op: METRICS[mk].op, value: METRICS[mk].def, period: METRICS[mk].period }))}.</p>
      <div class="foot">${isNew ? '' : '<button type="button" class="danger" id="tDel">Borrar</button>'}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`, (m) => {
      $('#tM').onchange = (e) => { mk = e.target.value; op = METRICS[mk].op; period = METRICS[mk].period; t = { ...t, metric: mk, value: METRICS[mk].def }; draw(); };
      m.querySelectorAll('[data-op]').forEach((b) => { b.onclick = () => { op = b.dataset.op; m.querySelectorAll('[data-op]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
      m.querySelectorAll('[data-pe]').forEach((b) => { b.onclick = () => { period = b.dataset.pe; m.querySelectorAll('[data-pe]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
      const list = () => targetsOf(me.id).map((x) => ({ ...x }));
      const del = $('#tDel'); if (del) del.onclick = async () => { await saveSettings({ targets: list().filter((x) => x.id !== t.id) }); closeModal(); render(); };
      $('#fT').onsubmit = async (e) => {
        e.preventDefault(); const v = Number($('#tV').value); if (!(v >= 0)) return toast('Pon una cantidad');
        const nt = { id: t.id, metric: mk, op, value: v, period }, l = list(), i = l.findIndex((x) => x.id === t.id);
        if (i >= 0) l[i] = nt; else l.push(nt);
        await saveSettings({ targets: l, ...(Array.isArray(mySettings().enabled) ? {} : { enabled: enabledList() }) });
        if (!isOn(METRICS[mk].kind)) await saveSettings({ enabled: [...enabledList(), METRICS[mk].kind] });
        closeModal(); render(); toast('Objetivo guardado');
      };
    });
  };
  draw();
}

/* ---------------- interacción ---------------- */
/* ---------------- vídeos guardados ---------------- */
const FCOLORS = ['#f9c8d6', '#fde2c8', '#fff1b8', '#d4f0dc', '#cfe6fb', '#e3d7fb', '#f6d0ee', '#ffffff'];
const PROV = { tiktok: ['🎵', 'TikTok'], youtube: ['▶️', 'YouTube'], instagram: ['📸', 'Instagram'], web: ['🔗', 'el enlace'] };
const inkOn = (hex) => { const n = parseInt(String(hex || '#ffffff').slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#4a2a36' : '#fff'; };
const foldersOf = (uid) => S.journal_folders.filter((f) => f.user_id === uid).sort((a, b) => a.sort - b.sort || (a.created_at || '').localeCompare(b.created_at || ''));
const savesIn = (fid, uid = me.id) => S.journal_saves.filter((v) => v.user_id === uid && (v.folder_id || null) === fid).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
const folderTile = (f, uid) => { const n = savesIn(f.id, uid).length; return `<button class="folder" data-act="fOpen" data-id="${esc(f.id)}" style="--fc:${esc(f.color || '#f9c8d6')};color:${inkOn(f.color)}"><span class="em" aria-hidden="true">${esc(f.emoji || '📁')}</span><span>${f.name ? `<b>${esc(f.name)}</b>` : ''}<small>${plural(n, 'vídeo', 'vídeos')}${f.shared && uid === me.id ? ' · 👁' : ''}</small></span></button>`; };
const vidTile = (v) => { const u = v.thumb_path && urls[v.thumb_path], pv = PROV[v.provider] || PROV.web; return `<button class="vid" data-act="vOpen" data-id="${esc(v.id)}"><span class="th" style="${u ? `background-image:url('${esc(u)}')` : ''}">${u ? '' : pv[0]}</span><span class="t">${esc(v.title || v.author || pv[1])}</span></button>`; };
function vVideos() {
  const f = ui.folder && S.journal_folders.find((x) => x.id === ui.folder);
  if (ui.folder && f) {
    const mine = f.user_id === me.id, list = savesIn(f.id, f.user_id);
    return `<div class="dayhead"><div><div class="d">${esc(f.emoji || '📁')} ${esc(f.name || '')}</div><div class="sub">${mine ? (f.shared ? `👁 La ve ${esc(partner ? partner.name : 'tu pareja')}` : '🔒 Solo la ves tú') : 'Carpeta de ' + esc(nameOf(f.user_id))}</div></div><div class="nav2"><button class="btn2" data-act="fBack">‹ Carpetas</button>${mine ? `<button class="btn2 sq" data-act="fEdit" data-id="${esc(f.id)}" aria-label="Editar carpeta">✎</button>` : ''}</div></div>
      ${mine ? `<button class="btn btn-wide" data-act="vAdd" data-f="${esc(f.id)}" style="margin-bottom:14px">＋ Pegar enlace de un vídeo</button>` : ''}
      ${list.length ? `<div class="vids">${list.map(vidTile).join('')}</div>` : `<div class="card empty">${mine ? 'Aún no hay vídeos. Copia el enlace en TikTok (Compartir › Copiar enlace) y pégalo aquí.' : 'Vacía.'}</div>`}`;
  }
  const inbox = savesIn(null), other = partner ? foldersOf(partner.id).filter((x) => x.shared) : [];
  return `<div class="dayhead"><div><div class="d">Vídeos guardados</div><div class="sub">Tus carpetas son privadas: tú decides cuál se ve</div></div><div class="nav2"><button class="btn2" data-act="fNew">＋ Carpeta</button></div></div>
    <button class="btn btn-wide" data-act="vAdd" style="margin-bottom:14px">＋ Pegar enlace de un vídeo</button>
    ${inbox.length ? `<section class="card" style="margin-bottom:14px"><h2>📥 Por ordenar</h2><p class="small mute" style="margin:4px 0 10px">Lo que llega desde TikTok. Ábrelo para moverlo a una carpeta.</p><div class="vids">${inbox.map(vidTile).join('')}</div></section>` : ''}
    <div class="folders">${foldersOf(me.id).map((x) => folderTile(x, me.id)).join('')}<button class="folder add" data-act="fNew"><span class="em">＋</span><span><b>Nueva carpeta</b></span></button></div>
    ${other.length ? `<h2 style="margin:22px 0 10px">💞 Lo que comparte ${esc(partner.name)}</h2><div class="folders">${other.map((x) => folderTile(x, partner.id)).join('')}</div>` : ''}
    <p class="small mute b" style="text-align:center;margin:18px 0 0">${isIOS ? 'Para mandarlos directamente desde TikTok, prepara el atajo en <a href="#ajustes" style="color:var(--pinkInk)">Ajustes</a>.' : 'En Android, con Pétalo instalado, puedes compartir desde TikTok › Más › Pétalo.'}</p>`;
}
function folderForm(f, uid) {
  uid = f ? f.user_id : (uid || me.id); const mine = uid === me.id;
  let color = f?.color || FCOLORS[foldersOf(uid).length % FCOLORS.length];
  openModal(`<form id="fF"><h2>${f ? 'Editar carpeta' : mine ? 'Nueva carpeta' : 'Nueva carpeta para ' + esc(nameOf(uid))}</h2>
    <div class="row" style="flex-wrap:nowrap"><input class="f" id="fE" maxlength="8" value="${esc(f?.emoji || '📁')}" style="width:70px;text-align:center;font-size:26px" aria-label="Emoji"><input class="f" id="fN" maxlength="40" value="${esc(f?.name || '')}" placeholder="Nombre (opcional)"></div>
    <p class="small mute" style="margin:4px 0 0">Si no pones nombre, solo se ve el emoji.</p>
    <label class="f-l">Color</label><div class="opts" id="fC">${FCOLORS.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === color}" style="width:44px;padding:0;background:${c}" aria-label="Color"></button>`).join('')}<label class="small b" style="display:inline-flex;align-items:center;gap:6px">Otro<input type="color" id="fCx" value="${esc(color)}" style="width:44px;height:44px;padding:0;border:0;background:none"></label></div>
    ${mine ? `<label class="switch" style="margin-top:12px"><span>👁 Que la vea ${esc(partner ? partner.name : 'tu pareja')}</span><input type="checkbox" id="fS" ${f?.shared ? 'checked' : ''}></label>` : `<p class="small mute" style="margin:10px 0 0">Será privada de ${esc(nameOf(uid))}: tú solo verás que la tiene, no lo que guarde. Si quiere, la puede compartir.</p>`}
    <div class="foot">${f && mine ? '<button type="button" class="danger" id="fDel">Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`, (m) => {
    const pick = (c) => { color = c; m.querySelectorAll('#fC [data-c]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.c === c))); };
    m.querySelectorAll('#fC [data-c]').forEach((b) => { b.onclick = () => pick(b.dataset.c); });
    $('#fCx').oninput = (e) => pick(e.target.value);
    const del = $('#fDel'); if (del) del.onclick = async () => { if (!confirm('¿Borrar la carpeta? Los vídeos que tenga pasan a «Por ordenar».')) return; try { await api.remove('journal_folders', { id: f.id }); S.journal_folders = S.journal_folders.filter((x) => x.id !== f.id); S.journal_saves.forEach((v) => { if (v.folder_id === f.id) v.folder_id = null; }); ui.folder = null; closeModal(); render(); } catch (err) { toast(err.message); } };
    $('#fF').onsubmit = async (e) => {
      e.preventDefault();
      const o = { name: $('#fN').value.trim().slice(0, 40) || null, emoji: $('#fE').value.trim().slice(0, 8) || '📁', color };
      if (mine) o.shared = $('#fS').checked;
      try {
        if (f) { await api.update('journal_folders', { id: f.id }, o); Object.assign(f, o); }
        else S.journal_folders.push(await api.insert('journal_folders', { ...o, user_id: uid, sort: foldersOf(uid).length }));
        closeModal(); render();
      } catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}
function addVideo(fid, pre) {
  openModal(`<form id="fV"><h2>Guardar un vídeo</h2>
    <label class="f-l" for="vU">Enlace</label><div class="row" style="flex-wrap:nowrap"><input class="f" id="vU" inputmode="url" value="${esc(pre || '')}" placeholder="https://vm.tiktok.com/…" required>${navigator.clipboard && navigator.clipboard.readText ? '<button type="button" class="btn2" id="vPaste">📋 Pegar</button>' : ''}</div>
    <label class="f-l" for="vF">Carpeta</label><select class="f" id="vF"><option value="">📥 Por ordenar</option>${foldersOf(me.id).map((f) => `<option value="${esc(f.id)}" ${f.id === fid ? 'selected' : ''}>${esc(f.emoji || '📁')} ${esc(f.name || '')}</option>`).join('')}</select>
    <div class="foot"><button type="button" class="btn2" data-close>Cancelar</button><button class="btn" id="vOk">Guardar</button></div></form>`, () => {
    const p = $('#vPaste'); if (p) p.onclick = async () => { try { $('#vU').value = await navigator.clipboard.readText(); } catch { toast('Mantén pulsado el campo y elige «Pegar»'); } };
    $('#fV').onsubmit = async (e) => {
      e.preventDefault(); const b = $('#vOk'); b.disabled = true; b.textContent = 'Guardando…';
      try { const row = await api.saveLink($('#vU').value.trim(), $('#vF').value || null); S.journal_saves.unshift(row); await loadUrls(); closeModal(); render(); toast('Guardado'); }
      catch (err) { b.disabled = false; b.textContent = 'Guardar'; toast('No se ha podido guardar: ' + err.message); }
    };
  });
}
function openVideo(v) {
  const mine = v.user_id === me.id, pv = PROV[v.provider] || PROV.web;
  const player = v.provider === 'tiktok' && v.video_id ? `<iframe class="embed" src="https://www.tiktok.com/player/v1/${esc(v.video_id)}?description=1&music_info=1" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>`
    : v.provider === 'youtube' && v.video_id ? `<iframe class="embed yt" src="https://www.youtube-nocookie.com/embed/${esc(v.video_id)}" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>`
    : v.thumb_path && urls[v.thumb_path] ? `<img class="embed" src="${esc(urls[v.thumb_path])}" alt="" style="object-fit:cover">` : '';
  openModal(`<h2 style="margin-bottom:4px">${esc(v.title || 'Vídeo')}</h2>${v.author ? `<p class="small mute b" style="margin:0 0 10px">${esc(v.author)}</p>` : ''}
    ${player}
    <a class="btn btn-wide" href="${esc(v.url)}" target="_blank" rel="noopener" style="display:flex;justify-content:center;align-items:center;gap:6px;text-decoration:none;margin-top:12px;min-height:48px;border-radius:999px;font-weight:900">${pv[0]} Abrir en ${pv[1]}</a>
    ${mine ? `<label class="f-l" for="vMv">Carpeta</label><select class="f" id="vMv"><option value="">📥 Por ordenar</option>${foldersOf(me.id).map((f) => `<option value="${esc(f.id)}" ${f.id === v.folder_id ? 'selected' : ''}>${esc(f.emoji || '📁')} ${esc(f.name || '')}</option>`).join('')}</select>` : ''}
    <div class="foot">${mine ? '<button type="button" class="danger" id="vDel">Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cerrar</button></div>`, () => {
    const mv = $('#vMv'); if (mv) mv.onchange = async () => { const folder_id = mv.value || null; try { await api.update('journal_saves', { id: v.id }, { folder_id }); v.folder_id = folder_id; toast('Movido'); render(); } catch (err) { toast(err.message); } };
    const del = $('#vDel'); if (del) del.onclick = async () => { if (!confirm('¿Borrar este vídeo de Pétalo?')) return; try { await api.remove('journal_saves', { id: v.id }); if (v.thumb_path) api.removeFile(v.thumb_path).catch(() => {}); S.journal_saves = S.journal_saves.filter((x) => x.id !== v.id); closeModal(); render(); } catch (err) { toast(err.message); } };
  });
}
// Android: compartir desde TikTok › Pétalo
function sharedIn() {
  const q = new URLSearchParams(location.search); if (!q.has('compartir')) return;
  const link = ((q.get('url') || '') + ' ' + (q.get('text') || '') + ' ' + (q.get('title') || '')).match(/https?:\/\/\S+/);
  q.delete('compartir'); q.delete('url'); q.delete('text'); q.delete('title');
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + '#videos');
  view = 'videos'; render(); addVideo(null, link ? link[0] : '');
}

/* ---------------- panel de control ---------------- */
function vPanel() {
  const people = [partner, me].filter(Boolean);
  return `<div class="dayhead"><div><div class="d">Panel de control</div><div class="sub">Qué le sale a cada uno en Pétalo</div></div></div>
  <p class="small mute b" style="margin:0 0 12px">Aquí eliges qué apartados le salen a cada uno y creas apartados nuevos. Lo que cada uno apunta y lo que comparte lo decide esa persona: desde aquí no se ve ni se cambia.</p>
  <div class="grid two">${people.map((m) => `<section class="card"><div class="row sb"><h2>${m.id === me.id ? 'Tú' : esc(m.name)}</h2><button class="btn2" data-act="cNew" data-u="${esc(m.id)}">＋ Añadir apartado</button></div>
    ${trackersFor(m.id).map(([k, e, l]) => { const c = customOf(k), sh = !!(settingsOf(m.id).share || {})[k]; return `<label class="switch"><span>${e} ${esc(l)}${c ? ` <button class="lnk small" data-act="cEdit" data-id="${esc(c.id)}">editar</button>` : ''}${m.id !== me.id && isOnFor(m.id, k) ? ` <span class="small mute">${sh ? '👁 lo comparte' : '🔒 solo lo ve ' + (fem(m.id) ? 'ella' : 'él')}</span>` : ''}</span><input type="checkbox" data-pen="${k}" data-u="${esc(m.id)}" ${isOnFor(m.id, k) ? 'checked' : ''}></label>`; }).join('')}
    <h3 style="font-size:15px;margin:16px 0 8px">🎬 Carpetas de vídeos</h3>
    <div class="list3">${foldersOf(m.id).map((f) => `<div class="row sb" style="flex-wrap:nowrap"><span class="b"><span class="fdot" style="background:${esc(f.color || '#f9c8d6')}"></span>${esc(f.emoji || '📁')} ${esc(f.name || '')}</span><span class="row" style="gap:6px"><span class="small mute">${f.shared ? '👁 compartida' : '🔒 privada'}</span><button class="btn2 sq" data-act="fEdit" data-id="${esc(f.id)}" aria-label="Editar">✎</button></span></div>`).join('') || '<p class="small mute" style="margin:0">Sin carpetas.</p>'}</div>
    <button class="btn2" data-act="fNew" data-u="${esc(m.id)}" style="margin-top:10px">＋ Carpeta para ${m.id === me.id ? 'ti' : esc(m.name)}</button>
  </section>`).join('')}</div>`;
}
async function setEnabledFor(uid, k, on) {
  const s = settingsOf(uid), list = new Set(enabledFor(uid)), hid = new Set(hiddenFor(uid));
  if (on) { list.add(k); hid.delete(k); } else list.delete(k);
  const enabled = trackersFor(uid).map((t) => t[0]).filter((x) => list.has(x)), hidden = [...hid];
  try {
    await api.rpc('journal_admin_settings', { p_user: uid, p_enabled: enabled, p_hidden: hidden });
    let row = S.journal_settings.find((x) => x.user_id === uid); if (!row) S.journal_settings.push(row = { user_id: uid, share: {} });
    Object.assign(row, { enabled, hidden });
  } catch (err) { toast('No se ha podido cambiar: ' + err.message); }
  render();
}
function customForm(c, uid) {
  uid = c ? c.user_id : uid; const who = uid === me.id ? 'ti' : nameOf(uid);
  let type = c?.type || 'check';
  openModal(`<form id="fC"><h2>${c ? 'Editar apartado' : 'Nuevo apartado para ' + esc(who)}</h2>
    <div class="row" style="flex-wrap:nowrap"><input class="f" id="cE" maxlength="4" value="${esc(c?.emoji || '⭐')}" style="width:64px;text-align:center;font-size:22px" aria-label="Emoji"><input class="f" id="cN" maxlength="40" required value="${esc(c?.name || '')}" placeholder="Nombre (p. ej. Peinarse, Leer, Guitarra)"></div>
    <label class="f-l">Cómo se apunta</label><div class="opts" id="cT">${CTYPES.map(([k, l]) => `<button type="button" data-t="${k}" aria-pressed="${type === k}">${l}</button>`).join('')}</div>
    <p class="small mute" id="cTd" style="margin:6px 0 0">${CTYPES.find((t) => t[0] === type)[2]}</p>
    <div id="cNum" ${type === 'check' ? 'hidden' : ''}><label class="f-l" for="cU">Unidad (opcional)</label><input class="f" id="cU" maxlength="16" value="${esc(c?.unit || '')}" placeholder="km, páginas, vasos…">
    <label class="f-l" for="cG">Objetivo diario (opcional)</label><input class="f" id="cG" type="number" inputmode="decimal" min="0" step="any" value="${c?.target ?? ''}"></div>
    <label class="f-l" for="cW">Nota o motivo (opcional)</label><input class="f" id="cW" maxlength="300" value="${esc(c?.why || '')}" placeholder="Sale al pulsar la «i»">
    ${!c && uid !== me.id ? `<p class="small mute" style="margin:10px 0 0">Le saldrá a ${esc(who)} en Hoy. Si quiere que lo veas, lo puede compartir desde sus Ajustes.</p>` : ''}
    <div class="foot">${c ? '<button type="button" class="danger" id="cDel">Borrar</button>' : ''}<button type="button" class="btn2" data-close>Cancelar</button><button class="btn">Guardar</button></div></form>`, (m) => {
    m.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { type = b.dataset.t; m.querySelectorAll('[data-t]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('#cTd').textContent = CTYPES.find((t) => t[0] === type)[2]; $('#cNum').hidden = type === 'check'; }; });
    const del = $('#cDel'); if (del) del.onclick = async () => { if (!confirm(`¿Borrar «${c.name}»? Lo apuntado se queda guardado pero deja de salir.`)) return; try { await api.remove('journal_custom', { id: c.id }); S.journal_custom = S.journal_custom.filter((x) => x.id !== c.id); await setEnabledFor(uid, 'c_' + c.id, false); closeModal(); } catch (err) { toast(err.message); } };
    $('#fC').onsubmit = async (e) => {
      e.preventDefault(); const name = $('#cN').value.trim(); if (!name) return;
      const o = { name: name.slice(0, 40), emoji: $('#cE').value.trim().slice(0, 4) || '⭐', type, unit: type === 'check' ? null : $('#cU').value.trim().slice(0, 16) || null, target: type === 'check' || $('#cG').value === '' ? null : Number($('#cG').value), why: $('#cW').value.trim().slice(0, 300) || null };
      try {
        if (c) { await api.update('journal_custom', { id: c.id }, o); Object.assign(c, o); closeModal(); render(); }
        else { const row = await api.insert('journal_custom', { ...o, user_id: uid, sort: customsOf(uid).length }); S.journal_custom.push(row); closeModal(); await setEnabledFor(uid, 'c_' + row.id, true); toast(`«${row.name}» añadido`); }
      } catch (err) { toast('No se ha podido guardar: ' + err.message); }
    };
  });
}

function bindView() {
  document.querySelectorAll('[data-cmp]').forEach((c) => { c.onchange = async () => { const l = new Set(Array.isArray(mySettings().cmp_off) ? mySettings().cmp_off : []); if (c.checked) l.delete(c.dataset.cmp); else l.add(c.dataset.cmp); await saveSettings({ cmp_off: [...l] }); render(); }; });
  if (view === 'panel') document.querySelectorAll('[data-pen]').forEach((c) => { c.onchange = () => setEnabledFor(c.dataset.u, c.dataset.pen, c.checked); });
  if (view === 'ajustes') {
    document.querySelectorAll('[data-share]').forEach((c) => { c.onchange = () => setShare(c.dataset.share, c.checked); });
    document.querySelectorAll('[data-enable]').forEach((c) => { c.onchange = async () => { const l = new Set(enabledList()); if (c.checked) l.add(c.dataset.enable); else l.delete(c.dataset.enable); await saveSettings({ enabled: trackersFor(me.id).map((t) => t[0]).filter((k) => l.has(k)), ...(Array.isArray(mySettings().targets) && mySettings().targets.length ? {} : { targets: targetsOf(me.id) }) }); render(); }; });
    $('#remH').onchange = async (e) => { const v = e.target.value === '' ? null : Number(e.target.value); await saveSettings({ reminder_hour: v }); toast(v == null ? 'Sin recordatorio' : `Te lo recordaré a las ${v}:00`); };
    const op = $('#bgop'); if (op) op.oninput = () => { localStorage.setItem('petalo.bgop', String(op.value / 100)); applyBg(); };
    $('#bgFile').onchange = (e) => setBgPhoto(e.target.files[0]);
    pushBox();
  }
}
async function setShare(kind, on) {
  try {
    await api.rpc('journal_set_share', { p_kind: kind, p_on: on });
    const s = mySettings(); s.share = { ...s.share, [kind]: on };
    if (kind === 'habits') S.habits.filter((h) => h.user_id === me.id).forEach((h) => { h.shared = on; });
    else if (!['text', 'photos'].includes(kind)) S.journal_entries.filter((e) => e.user_id === me.id && e.kind === kind).forEach((e) => { e.shared = on; });
    toast(on ? `${partner ? partner.name : 'Tu pareja'} ya puede ver: ${TR[kind][2].toLowerCase()}` : `${TR[kind][2]}: ahora solo lo ves tú`);
    render();
  } catch (err) { toast('No se ha podido cambiar: ' + err.message); render(); }
}
async function shareDay(kind, ds) {
  const on = !dayShared(kind, ds);
  try {
    if (kind === 'text') { const cur = entry(me.id, ds, 'text'); saveEntry('text', ds, cur ? cur.data : { t: '' }, { shared: on, now: true }); }
    else { if (!photosOf(me.id, ds).length) return setShare('photos', on); for (const p of photosOf(me.id, ds)) { await api.update('journal_photos', { id: p.id }, { shared: on }); p.shared = on; } }
    toast(on ? `${partner.name} puede ver ${kind === 'text' ? 'lo que escribiste este día' : 'las fotos de este día'}` : 'Ahora solo lo ves tú');
    render();
  } catch (err) { toast(err.message); }
}
const curDs = () => dayStr(today() + ui.day);
const ACTIONS = {
  dayPrev: () => { ui.day--; render(); }, dayNext: () => { ui.day = Math.min(0, ui.day + 1); render(); }, dayToday: () => { ui.day = 0; render(); },
  pdayPrev: () => { ui.pday--; render(); }, pdayNext: () => { ui.pday = Math.min(0, ui.pday + 1); render(); }, pdayToday: () => { ui.pday = 0; render(); },
  monPrev: () => { ui.month--; render(); }, monNext: () => { ui.month = Math.min(0, ui.month + 1); render(); },
  pmonPrev: () => { ui.pmonth--; render(); }, pmonNext: () => { ui.pmonth = Math.min(0, ui.pmonth + 1); render(); },
  yPrev: (el) => { if (el.dataset.u === 'me') ui.year--; else ui.pyear = (ui.pyear || 0) - 1; render(); },
  yNext: (el) => { if (el.dataset.u === 'me') ui.year = Math.min(0, ui.year + 1); else ui.pyear = Math.min(0, (ui.pyear || 0) + 1); render(); },
  smode: (el) => { ui.mode = el.dataset.v; render(); },
  pmode: (el) => { ui.pmode = el.dataset.v; render(); },
  goDay: (el) => { const off = Number(el.dataset.v) - today(); if (el.dataset.u === 'me') { ui.day = off; location.hash = '#hoy'; route(); } else { ui.pday = off; ui.pmode = 'dia'; render(); window.scrollTo(0, 0); } },
  why: (el) => { ui.why[el.dataset.k] = !ui.why[el.dataset.k]; render(); },
  newPrompt: () => { ui.prompt++; render(); },
  share: (el) => { const k = el.dataset.k; if (['text', 'photos'].includes(k)) shareDay(k, el.dataset.d); else setShare(k, !shareOf(k)); },
  mood: async (el) => {
    const n = today() + ui.day, ds = dayStr(n), last = moodsOf(me.id, ds).slice(-1)[0]; if (last && last.mood === el.dataset.v) return;
    try {
      if (n === today()) S.moods.unshift(await api.insert('moods', { user_id: me.id, day: ds, mood: el.dataset.v }));
      else if (last) { await api.update('moods', { id: last.id }, { mood: el.dataset.v }); last.mood = el.dataset.v; }
      else { const d = dDate(n); d.setHours(21, 0, 0, 0); S.moods.unshift(await api.insert('moods', { user_id: me.id, day: ds, mood: el.dataset.v, at: d.toISOString() })); }
      render();
    } catch (err) { toast(err.message); }
  },
  moodDel: async (el) => {
    const m = S.moods.find((x) => x.id === el.dataset.id); if (!m || !confirm(`¿Borrar el ánimo de las ${hhmm(m.at)}? También se quita de Dúo.`)) return;
    try { await api.remove('moods', { id: m.id }); S.moods = S.moods.filter((x) => x.id !== m.id); render(); } catch (err) { toast(err.message); }
  },
  newToken: async () => {
    if (ui.token && !confirm('Si creas un código nuevo, el atajo que ya tengas dejará de funcionar hasta que pongas el nuevo. ¿Seguir?')) return;
    try { ui.token = { token: await api.rpc('journal_new_token', {}), last_used: null }; render(); } catch (err) { toast('No se ha podido crear: ' + err.message); }
  },
  copyField: async (el) => { const i = $('#' + el.dataset.v); try { await navigator.clipboard.writeText(i.value); toast('Copiado'); } catch { i.select(); document.execCommand('copy'); toast('Copiado'); } },
  copySave: async () => { const i = $('#svUrl'); try { await navigator.clipboard.writeText(i.value); toast('Enlace copiado'); } catch { i.select(); document.execCommand('copy'); toast('Enlace copiado'); } },
  copyUrl: async () => { try { await navigator.clipboard.writeText(importUrl()); toast('Enlace copiado'); } catch { const i = $('#impUrl'); if (i) { i.select(); document.execCommand('copy'); toast('Enlace copiado'); } } },
  emo: (el) => { const ds = curDs(), l = new Set(dataOf(me.id, ds, 'emotions').list || []); if (l.has(el.dataset.v)) l.delete(el.dataset.v); else l.add(el.dataset.v); saveEntry('emotions', ds, { list: [...l] }); el.setAttribute('aria-pressed', String(l.has(el.dataset.v))); },
  multi: (el) => { const ds = curDs(), k = el.dataset.k, f = el.dataset.f || 'list', d = { ...dataOf(me.id, ds, k) }, l = new Set(d[f] || []); if (l.has(el.dataset.v)) l.delete(el.dataset.v); else l.add(el.dataset.v); d[f] = [...l]; saveEntry(k, ds, d); el.setAttribute('aria-pressed', String(l.has(el.dataset.v))); },
  pick: (el) => { const ds = curDs(), k = el.dataset.k, f = el.dataset.f, d = { ...dataOf(me.id, ds, k) }; d[f] = d[f] === el.dataset.v ? null : el.dataset.v; saveEntry(k, ds, d); render(); },
  lvl: (el) => { const ds = curDs(), k = el.dataset.k, f = el.dataset.f, d = { ...dataOf(me.id, ds, k) }, v = Number(el.dataset.v); d[f] = d[f] === v ? null : v; saveEntry(k, ds, d); render(); },
  step: (el) => { const ds = curDs(), k = el.dataset.k, f = el.dataset.f, d = { ...dataOf(me.id, ds, k) }, max = Number(el.dataset.max || 9999); d[f] = Math.max(0, Math.min(max, Math.round(((d[f] || 0) + Number(el.dataset.v)) * 10) / 10)); saveEntry(k, ds, d); render(); },
  cafEx: (el) => { const ds = curDs(), d = { ...dataOf(me.id, ds, 'caffeine') }, ex = { ...(d.ex || {}) }; ex[el.dataset.k] = Math.max(0, (ex[el.dataset.k] || 0) + Number(el.dataset.d)); d.ex = ex; saveEntry('caffeine', ds, d); render(); },
  count: (el) => { const ds = curDs(), k = el.dataset.k, d = { ...dataOf(me.id, ds, k) }, v = Number(el.dataset.v); d.n = (d.n || 0) === v ? v - 1 : v; saveEntry(k, ds, d); render(); },
  fOpen: (el) => { ui.folder = el.dataset.id; render(); window.scrollTo(0, 0); },
  fBack: () => { ui.folder = null; render(); },
  fNew: (el) => folderForm(null, el.dataset.u || me.id),
  fEdit: (el) => { const f = S.journal_folders.find((x) => x.id === el.dataset.id); if (f) folderForm(f); },
  vAdd: (el) => addVideo(el.dataset.f || null),
  vOpen: (el) => { const v = S.journal_saves.find((x) => x.id === el.dataset.id); if (v) openVideo(v); },
  cmpCfg: () => { ui.cmpCfg = !ui.cmpCfg; render(); },
  cmpPrev: () => { ui.cmonth = (ui.cmonth || 0) - 1; render(); },
  cmpNext: () => { ui.cmonth = Math.min(0, (ui.cmonth || 0) + 1); render(); },
  cDone: (el) => { const ds = curDs(), k = el.dataset.k, d = { ...dataOf(me.id, ds, k) }, v = el.dataset.v === '1'; d.done = d.done === v ? null : v; saveEntry(k, ds, d); render(); },
  cNew: (el) => customForm(null, el.dataset.u),
  cEdit: (el) => { const c = S.journal_custom.find((x) => x.id === el.dataset.id); if (c) customForm(c); },
  gymDone: (el) => { const ds = curDs(), d = { ...dataOf(me.id, ds, 'gym') }, v = el.dataset.v === '1'; d.done = d.done === v ? null : v; saveEntry('gym', ds, d); render(); },
  sleepQ: (el) => { const ds = curDs(); saveEntry('sleep', ds, { ...dataOf(me.id, ds, 'sleep'), q: Number(el.dataset.v) }); render(); },
  autoWeather: () => autoWeather(),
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
  targets: () => { location.hash = '#ajustes'; },
  targetNew: () => targetForm(null),
  targetEdit: (el) => targetForm(targetsOf(me.id).find((t) => t.id === el.dataset.id)),
  photoDel: async (el) => { const p = S.journal_photos.find((x) => x.id === el.dataset.id); if (!p || !confirm('¿Borrar esta foto del diario?')) return; try { await api.remove('journal_photos', { id: p.id }); api.removeFile(p.path).catch(() => {}); S.journal_photos = S.journal_photos.filter((x) => x.id !== p.id); render(); } catch (err) { toast(err.message); } },
  setLoc: () => { if (!navigator.geolocation) return toast('Este dispositivo no da la ubicación'); navigator.geolocation.getCurrentPosition(async (pos) => { await saveSettings({ lat: +pos.coords.latitude.toFixed(3), lng: +pos.coords.longitude.toFixed(3) }); toast('Ubicación guardada para el tiempo'); render(); }, () => toast('No se ha podido saber dónde estás')); },
  theme: (el) => { localStorage.setItem('petalo.theme', el.dataset.v); applyTheme(); render(); },
  bg: (el) => { localStorage.setItem('petalo.bg', el.dataset.v); applyBg(); render(); },
  bgPhoto: () => { if (localStorage.getItem('petalo.bgimg') && localStorage.getItem('petalo.bg') !== 'foto') { localStorage.setItem('petalo.bg', 'foto'); applyBg(); render(); return; } $('#bgFile').click(); },
  logout: async () => { await api.signOut(); location.reload(); },
  pushOn: () => enablePush(), pushOff: () => disablePush(),
};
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
  if (k === 'num') { const d = { ...dataOf(me.id, ds, el.dataset.k) }; d[el.dataset.f] = el.value === '' ? null : Math.max(0, Number(el.value)); return saveEntry(el.dataset.k, ds, d); }
  if (k === 'best') return saveEntry('best', ds, { t: el.value.slice(0, 200) });
  if (k === 'kind') return saveEntry('kindness', ds, { t: el.value.slice(0, 200) });
  if (k === 'socialWho') return saveEntry('social', ds, { ...dataOf(me.id, ds, 'social'), who: el.value.slice(0, 80) });
  if (k === 'cafLast') return saveEntry('caffeine', ds, { ...dataOf(me.id, ds, 'caffeine'), last: el.value });
  if (k === 'temp') { const d = { ...dataOf(me.id, ds, 'weather') }; d.temp = el.value === '' ? null : Number(el.value); return saveEntry('weather', ds, d); }
  if (k === 'sleepFrom' || k === 'sleepTo') { const d = { ...dataOf(me.id, ds, 'sleep'), [k === 'sleepFrom' ? 'from' : 'to']: el.value }; saveEntry('sleep', ds, d); const h = sleepHours(d), x = $('#sleepH'); if (x) x.textContent = h ? `Has dormido ${fmtH(h)}` : ''; return; }
  if (k === 'goal') { const items = [...(dataOf(me.id, ds, 'goals').items || [])], i = Number(el.dataset.i); items[i] = { ...(items[i] || { done: false }), t: el.value.slice(0, 120) }; return saveEntry('goals', ds, { items }); }
  if (k === 'grat') { const items = [...(dataOf(me.id, ds, 'gratitude').items || [])], i = Number(el.dataset.i); items[i] = el.value.slice(0, 160); return saveEntry('gratitude', ds, { items }); }
});

/* ---------------- fondo ---------------- */
function applyBg() {
  const k = localStorage.getItem('petalo.bg') || 'nube', b = document.body; if (!b) return;
  if (k === 'foto' && localStorage.getItem('petalo.bgimg')) { b.classList.add('has-bg'); b.style.setProperty('--bgimg', `url('${localStorage.getItem('petalo.bgimg')}')`); b.style.setProperty('--bgop', localStorage.getItem('petalo.bgop') || '0.45'); return; }
  const p = BGS.find((x) => x[0] === k) || BGS[0];
  b.classList.add('has-bg'); b.style.setProperty('--bgimg', p[2]); b.style.setProperty('--bgop', '1');
}
async function setBgPhoto(file) {
  if (!file) return;
  try {
    const blob = await compress(file, 1400, 0.78);
    const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
    localStorage.setItem('petalo.bgimg', url); localStorage.setItem('petalo.bg', 'foto'); if (!localStorage.getItem('petalo.bgop')) localStorage.setItem('petalo.bgop', '0.45');
    applyBg(); render(); toast('Fondo cambiado');
  } catch { toast('No se ha podido usar esa foto (prueba con otra más pequeña)'); }
}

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
function applyTheme() { const t = localStorage.getItem('petalo.theme') || 'light'; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }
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
