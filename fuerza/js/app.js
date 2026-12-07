// Fuerza · series, repeticiones y kilos. Para los dos: cada uno apunta lo suyo y decide si el otro lo ve.
// El nivel (%) se calcula con el 1RM estimado (fórmula de Epley) frente a los estándares de Strength Level.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../js/config.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5, SHIFT = 4 * 36e5;
const dn = (t) => { const d = new Date(new Date(t).getTime() - SHIFT); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const today = () => dn(Date.now());
const ds = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const dsN = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const dow = (n) => new Date(n * DAY).getUTCDay();
const monday = (n) => n - (dow(n) + 6) % 7;
const monthStart = (n) => { const d = new Date(n * DAY); return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / DAY); };
const hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fdate = (n) => new Date(n * DAY).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('es-ES');
const kgs = (x) => (x >= 10000 ? `${f1(x / 1000)} t` : `${Math.round(x).toLocaleString('es-ES')} kg`);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };

/* ---------------- ejercicios ---------------- */
const MUSCLES = ['Pecho', 'Espalda', 'Tríceps', 'Bíceps', 'Cuádriceps', 'Femoral', 'Gemelos', 'Abductores', 'Aductores', 'Hombro', 'Abdominales'];
// [clave, nombre, músculo, estándar, con peso corporal]
const EX = [
  ['banca', 'Press de banca', 'Pecho', 'bench'], ['inclinado', 'Press inclinado con mancuernas', 'Pecho'], ['pressmaq', 'Press de pecho en máquina', 'Pecho'], ['aperturas', 'Aperturas', 'Pecho'], ['cruces', 'Cruces en polea', 'Pecho'], ['fondos', 'Fondos', 'Pecho', null, true],
  ['dominadas', 'Dominadas', 'Espalda', null, true], ['jalon', 'Jalón al pecho', 'Espalda'], ['remobarra', 'Remo con barra', 'Espalda', 'row'], ['remopolea', 'Remo en polea', 'Espalda'], ['remomanc', 'Remo con mancuerna', 'Espalda'], ['muerto', 'Peso muerto', 'Espalda', 'deadlift'],
  ['frances', 'Press francés', 'Tríceps'], ['extpolea', 'Extensión en polea', 'Tríceps'], ['fondosbanco', 'Fondos en banco', 'Tríceps', null, true],
  ['curlbarra', 'Curl con barra', 'Bíceps', 'curl'], ['curlmanc', 'Curl con mancuernas', 'Bíceps'], ['martillo', 'Curl martillo', 'Bíceps'], ['curlpolea', 'Curl en polea', 'Bíceps'],
  ['sentadilla', 'Sentadilla', 'Cuádriceps', 'squat'], ['prensa', 'Prensa', 'Cuádriceps'], ['extcuad', 'Extensión de cuádriceps', 'Cuádriceps'], ['zancadas', 'Zancadas', 'Cuádriceps'], ['bulgara', 'Sentadilla búlgara', 'Cuádriceps'], ['hack', 'Sentadilla hack', 'Cuádriceps'],
  ['curlfem', 'Curl femoral', 'Femoral'], ['rumano', 'Peso muerto rumano', 'Femoral'], ['hipthrust', 'Hip thrust', 'Femoral'],
  ['gemelospie', 'Gemelos de pie', 'Gemelos'], ['gemelossent', 'Gemelos sentado', 'Gemelos'],
  ['abductores', 'Máquina de abductores', 'Abductores'], ['aductores', 'Máquina de aductores', 'Aductores'],
  ['militar', 'Press militar', 'Hombro', 'ohp'], ['laterales', 'Elevaciones laterales', 'Hombro'], ['pajaros', 'Pájaros', 'Hombro'], ['facepull', 'Face pull', 'Hombro'],
  ['crunchpolea', 'Crunch en polea', 'Abdominales'], ['piernas', 'Elevación de piernas', 'Abdominales', null, true],
];
// 1RM de la comunidad de Strength Level (kg): principiante, novato, intermedio, avanzado, élite = más fuerte que el 5, 20, 50, 80 y 95 % de quienes entrenan
const STD = {
  bench: { h: [49, 70, 96, 127, 160], m: [19, 33, 51, 72, 97] },
  squat: { h: [66, 95, 131, 173, 219], m: [32, 51, 76, 105, 137] },
  deadlift: { h: [80, 113, 154, 202, 253], m: [41, 63, 91, 124, 160] },
  ohp: { h: [29, 44, 62, 84, 107], m: [13, 21, 33, 46, 61] },
  row: { h: [43, 62, 87, 116, 147], m: [18, 30, 44, 62, 82] },
  curl: { h: [19, 30, 45, 62, 82], m: [8, 15, 24, 36, 50] },
};
const LEVELS = ['Principiante', 'Novato', 'Intermedio', 'Avanzado', 'Élite'], PCTS = [5, 20, 50, 80, 95];
const e1rm = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));
function level(std, kg, reps) {
  const st = STD[std]?.[S.set?.sex || 'h']; if (!st || !(kg > 0)) return null;
  const x = e1rm(kg, reps), pts = [[0, 0], ...st.map((v, i) => [v, PCTS[i]])];
  let pct;
  if (x >= st[4]) pct = 95 + 4.9 * (1 - Math.exp(-(x - st[4]) / (st[4] - st[3])));
  else for (let i = 1; i < pts.length; i++) if (x < pts[i][0]) { const [a, pa] = pts[i - 1], [b, pb] = pts[i]; pct = pa + ((x - a) / (b - a)) * (pb - pa); break; }
  const lv = st.reduce((acc, v, i) => (x >= v ? i : acc), -1);
  return { pct: Math.max(1, Math.min(99.9, pct)), lv: lv >= 0 ? LEVELS[lv] : 'Empezando', e1: x };
}

let sb, user, view = 'hoy', muscle = 'Pecho';
const S = { set: null, sets: [], custom: [], members: [], flags: [], gym: [] };
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const exOf = (key) => { const e = EX.find((x) => x[0] === key); if (e) return { key: e[0], name: e[1], muscle: e[2], std: e[3] || null, bw: !!e[4] }; const c = S.custom.find((x) => 'c_' + x.id === key); return c ? { key, name: c.name, muscle: c.muscle, std: null, bw: c.bw } : null; };
const mine = () => S.sets.filter((x) => x.user_id === user.id);
const partner = () => S.members.find((m) => m.id !== user.id) || null;
const flag = (uid) => S.flags.find((f) => f.user_id === uid) || { share: true, share_level: false };

async function loadAll() {
  const since = ds(today() - 400);
  const [set, sets, custom, members, flags, gym] = await Promise.all([
    sb.from('fuerza_settings').select('*').maybeSingle(),
    sb.from('fuerza_sets').select('*').gte('day', since).order('at'),
    sb.from('fuerza_custom').select('*'),
    sb.from('members').select('id,name,color'),
    sb.rpc('fuerza_partner_flags'),
    sb.from('journal_entries').select('*').eq('kind', 'gym').eq('user_id', user.id).gte('day', ds(today() - 3)),
  ]);
  Object.assign(S, { set: ok(set), sets: ok(sets) || [], custom: ok(custom) || [], members: ok(members) || [], flags: ok(flags) || [], gym: ok(gym) || [] });
  if (!S.set) { ok(await sb.from('fuerza_settings').insert({ user_id: user.id })); S.set = { user_id: user.id, sex: 'h', share: true, share_level: false }; }
}
async function run(fn, msg) { try { await fn(); await loadAll(); render(); if (msg) toast(msg); } catch (e) { toast('No se ha podido guardar: ' + e.message); } }

/* ---------------- arranque ---------------- */
boot();
async function boot() {
  try { const { createClient } = await import('../../js/vendor/supabase.js'); sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } }); }
  catch { return gate('<p>No se ha podido cargar. Revisa la conexión.</p>'); }
  const { data } = await sb.auth.getSession(); user = data.session?.user || null;
  if (!user) return login();
  enter();
}
async function enter() {
  try { await loadAll(); } catch (e) { return gate(`<p>No llego a los datos: ${esc(e.message)}</p>`); }
  sb.from('activo_settings').select('user_id').maybeSingle().then(({ data }) => { if (data) { activoOn = true; render(); } });
  $('#gate').innerHTML = ''; $('#app').hidden = false;
  window.addEventListener('hashchange', route);
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && !$('#modal').innerHTML) { try { await loadAll(); render(); } catch {} } });
  route();
}
function gate(html) { $('#app').hidden = true; $('#gate').innerHTML = `<div class="login card">${html}</div>`; }
function login() {
  gate(`<h1 class="t">🏋️ Fuerza</h1><p class="mute">Entra con tu cuenta de Dúo.</p><label class="f-l">Correo</label><input class="f" id="em" type="email" autocomplete="username"><label class="f-l">Contraseña</label><input class="f" id="pw" type="password" autocomplete="current-password"><button class="btn btn-wide" id="go" style="margin-top:12px">Entrar</button>`);
  $('#go').onclick = async () => { try { ok(await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value })); const { data } = await sb.auth.getSession(); user = data.session.user; enter(); } catch (e) { toast('No se ha podido entrar: ' + e.message); } };
}
let activoOn = false;
const TABS = () => [['hoy', '🏋️', 'Hoy'], ['totales', '📊', 'Totales'], ['pareja', '💞', partner()?.name || 'Pareja'], ['ajustes', '⚙️', 'Ajustes']];
const appSw = (c) => `<nav class="appsw ${c}" aria-label="Cambiar de app"><a href="../"><span aria-hidden="true">💞</span> Dúo</a><a href="../diario/"><span aria-hidden="true">🌸</span> Pétalo</a>${activoOn ? '<a href="../activo/"><span aria-hidden="true">👟</span> Activo</a>' : ''}<a href="./" aria-current="page"><span aria-hidden="true">🏋️</span> Fuerza</a></nav>`;
function route() { const h = location.hash.slice(1); view = TABS().some((t) => t[0] === h) ? h : 'hoy'; render(); window.scrollTo(0, 0); }
function render() {
  const nav = TABS().map(([k, e, l]) => `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}><span aria-hidden="true">${e}</span>${esc(l)}</a>`).join('');
  $('#tabs').innerHTML = nav; $('#tabs').style.gridTemplateColumns = `repeat(${TABS().length},1fr)`; $('#sideLinks').innerHTML = nav; $('#sideSw').innerHTML = appSw('d');
  $('#view').innerHTML = appSw('m') + ({ hoy: vHoy, totales: vTotales, pareja: vPareja, ajustes: vAjustes }[view] || vHoy)();
}

/* ---------------- cálculos ---------------- */
const totals = (rows) => { const t = today(); return { day: sum(rows.filter((x) => x.day === ds(t)).map((x) => +x.vol)), week: sum(rows.filter((x) => dsN(x.day) >= monday(t)).map((x) => +x.vol)), month: sum(rows.filter((x) => dsN(x.day) >= monthStart(t)).map((x) => +x.vol)) }; };
const totCard = (rows) => { const t = totals(rows); return `<div class="tot"><div>Hoy<b>${kgs(t.day)}</b></div><div>Semana<b>${kgs(t.week)}</b></div><div>Mes<b>${kgs(t.month)}</b></div></div>`; };
const badge = (l, show = true) => (l && show ? `<button class="lvl" data-act="lvlInfo" data-pct="${Math.round(l.pct)}" data-lv="${esc(l.lv)}">🏅 ${Math.round(l.pct)} % · ${esc(l.lv)}</button>` : '');
function dayBlocks(rows, own, showLvl) {
  const by = {}; rows.forEach((r) => (by[r.ex] = by[r.ex] || []).push(r));
  return Object.entries(by).map(([k, sets]) => {
    const e = exOf(k) || { name: sets[0].name, std: null };
    const best = sets.reduce((b, s) => (!b || e1rm(+s.kg, s.reps) > e1rm(+b.kg, b.reps) ? s : b), null);
    const lvl = own ? (e.std ? level(e.std, +best.kg, best.reps) : null) : best.pct != null ? { pct: +best.pct, lv: LEVELS[PCTS.reduce((a, p, i) => (+best.pct >= p ? i : a), 0)] } : null;
    return `<div style="margin:10px 0 4px" class="row sb"><b>${esc(e.name)}</b>${badge(lvl, showLvl)}</div><ul class="lst">${sets.map((s, i) => `<li><span class="small mute" style="width:56px">Serie ${i + 1}</span><span style="flex:1"><b>${f1(+s.kg)} kg × ${s.reps}</b> <span class="small mute">· ${kgs(+s.vol)}</span></span>${own ? `<button class="x" data-act="delSet" data-id="${s.id}" aria-label="Borrar serie">🗑️</button>` : ''}</li>`).join('')}</ul>${own ? `<button class="btn2" data-act="add" data-k="${k}" style="min-height:38px;margin-top:4px">➕ Otra serie</button>` : ''}`;
  }).join('');
}

/* ---------------- Hoy ---------------- */
function vHoy() {
  const t = today(), rows = mine().filter((x) => x.day === ds(t));
  const list = [...EX.filter((e) => e[2] === muscle).map((e) => exOf(e[0])), ...S.custom.filter((c) => c.muscle === muscle).map((c) => exOf('c_' + c.id))];
  return `<h1 class="t">Fuerza</h1><p class="mute b small" style="margin:0 0 14px">Series, repeticiones y kilos levantados</p>
  <div class="grid">
  <section class="card"><h2>📦 Kilos levantados</h2>${totCard(mine())}</section>
  <section class="card"><h2>🏋️ Entreno de hoy</h2>${rows.length ? dayBlocks(rows, true, true) : '<p class="mute small">Elige un ejercicio abajo para apuntar la primera serie.</p>'}</section>
  <section class="card"><h2>➕ Añadir ejercicio</h2><div class="seg">${MUSCLES.map((m) => `<button data-act="mus" data-k="${m}" aria-pressed="${muscle === m}">${m}</button>`).join('')}</div>
    <div class="exg">${list.map((e) => `<button data-act="add" data-k="${e.key}">${esc(e.name)}${e.std ? ' 🏅' : ''}</button>`).join('')}<button data-act="newEx">✏️ Otro ejercicio</button></div>
    <p class="small mute" style="margin:8px 0 0">🏅 = calcula tu nivel frente a otras personas que entrenan.</p></section>
  </div>`;
}
function setSheet(key) {
  const e = exOf(key); if (!e) return;
  const prev = [...mine()].reverse().find((x) => x.ex === key);
  let kg = prev ? +prev.kg : '', reps = prev ? prev.reps : 10;
  const upd = (m) => { const l = e.std ? level(e.std, kg, reps) : null; m.querySelector('#res').innerHTML = kg > 0 && reps > 0 ? `<b>${kgs(kg * reps)}</b> levantados en esta serie${l ? `<div style="margin-top:6px">${badge(l)} <span class="small mute">1RM estimado: ${f1(l.e1)} kg</span></div>` : ''}` : ''; };
  modal(`<h2>${esc(e.name)}</h2>${prev ? `<p class="small mute" style="margin-top:-6px">Última vez: ${f1(+prev.kg)} kg × ${prev.reps} (${fdate(dsN(prev.day))})</p>` : ''}
    <div class="row" style="gap:10px"><div style="flex:1"><label class="f-l">${e.bw ? 'Lastre (kg, 0 si nada)' : 'Peso (kg)'}</label><input class="f" id="kg" inputmode="decimal" value="${kg === '' ? '' : f1(kg).replace('.', ',')}"></div><div style="flex:1"><label class="f-l">Repeticiones</label><input class="f" id="rp" inputmode="numeric" value="${reps}"></div></div>
    <div class="chips" style="margin-top:6px">${[-5, -2.5, 2.5, 5].map((d) => `<button class="chip" data-d="${d}">${d > 0 ? '+' : ''}${f1(d)} kg</button>`).join('')}</div>
    <div id="res" style="margin-top:10px"></div>
    <div class="foot"><button class="btn2" id="cx">Cerrar</button><button class="btn" id="ok">Apuntar serie</button></div>`, (m) => {
    upd(m);
    m.querySelector('#kg').oninput = (ev) => { kg = num(ev.target.value) ?? 0; upd(m); };
    m.querySelector('#rp').oninput = (ev) => { reps = Math.round(num(ev.target.value) || 0); upd(m); };
    m.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { kg = Math.max(0, (+kg || 0) + +b.dataset.d); m.querySelector('#kg').value = f1(kg).replace('.', ','); upd(m); }));
    m.querySelector('#cx').onclick = closeModal;
    m.querySelector('#ok').onclick = async () => {
      if (!(reps >= 1 && reps <= 200)) return toast('Repeticiones entre 1 y 200'); if (!(kg >= 0) || (!e.bw && !(kg > 0))) return toast('Escribe el peso');
      const l = e.std ? level(e.std, kg, reps) : null, d = ds(today());
      closeModal();
      await run(async () => {
        ok(await sb.from('fuerza_sets').insert({ day: d, ex: key, name: e.name, muscle: e.muscle, kg, reps, vol: kg * reps, pct: l ? Math.round(l.pct * 10) / 10 : null }));
        const g = S.gym.find((x) => x.day === d), cur = g?.data?.done ? g.data.type || [] : [];
        if (!cur.includes(e.muscle)) ok(await sb.from('journal_entries').upsert({ user_id: user.id, day: d, kind: 'gym', data: { ...(g?.data || {}), done: true, type: [...cur, e.muscle] }, shared: g?.shared ?? false, updated_at: new Date().toISOString() }));
      }, `Serie apuntada: ${f1(kg)} × ${reps} 💪`);
    };
  });
}

/* ---------------- Totales ---------------- */
function vTotales() {
  const rows = mine(), t = today(), weeks = [];
  for (let i = 7; i >= 0; i--) { const m = monday(t) - i * 7; weeks.push({ m, v: sum(rows.filter((x) => dsN(x.day) >= m && dsN(x.day) < m + 7).map((x) => +x.vol)) }); }
  const mx = Math.max(1, ...weeks.map((w) => w.v));
  const wk = rows.filter((x) => dsN(x.day) >= monday(t)), mo = rows.filter((x) => dsN(x.day) >= monthStart(t));
  const byM = (r) => MUSCLES.map((m) => [m, sum(r.filter((x) => x.muscle === m).map((x) => +x.vol)), r.filter((x) => x.muscle === m).length]).filter((x) => x[2]);
  const recs = {}; rows.forEach((s) => { const r = recs[s.ex] || (recs[s.ex] = { best: s, max: s }); if (e1rm(+s.kg, s.reps) > e1rm(+r.best.kg, r.best.reps)) r.best = s; if (+s.kg > +r.max.kg) r.max = s; });
  return `<h1 class="t">Totales</h1><div class="grid">
  <section class="card"><h2>📦 Kilos levantados</h2>${totCard(rows)}<p class="small mute" style="margin:8px 0 0">Suma de peso × repeticiones de todas las series.</p></section>
  <section class="card"><h2>📅 Últimas 8 semanas</h2><div class="bars">${weeks.map((w) => `<div><span class="b" style="color:var(--ink)">${w.v ? f1(w.v / 1000) + 't' : ''}</span><i style="height:${(w.v / mx) * 90}%"></i>${fdate(w.m)}</div>`).join('')}</div></section>
  <section class="card"><h2>💪 Por músculo</h2><div class="small b mute">Esta semana</div>${byM(wk).map(([m, v, n]) => `<div class="row sb small"><span>${m} <span class="mute">· ${n} series</span></span><b>${kgs(v)}</b></div>`).join('') || '<p class="mute small">Nada aún.</p>'}
    <div class="small b mute" style="margin-top:10px">Este mes</div>${byM(mo).map(([m, v, n]) => `<div class="row sb small"><span>${m} <span class="mute">· ${n} series</span></span><b>${kgs(v)}</b></div>`).join('') || '<p class="mute small">Nada aún.</p>'}</section>
  <section class="card"><h2>🏆 Tus récords</h2>${Object.entries(recs).map(([k, r]) => { const e = exOf(k) || { name: r.best.name }; const l = e.std ? level(e.std, +r.best.kg, r.best.reps) : null; return `<div style="padding:6px 0;border-bottom:1px dashed var(--line)"><div class="row sb"><b>${esc(e.name)}</b>${badge(l)}</div><div class="small mute">Máximo: ${f1(+r.max.kg)} kg × ${r.max.reps} · mejor 1RM estimado: ${f1(e1rm(+r.best.kg, r.best.reps))} kg (${f1(+r.best.kg)} × ${r.best.reps})</div></div>`; }).join('') || '<p class="mute small">Cuando apuntes series saldrán aquí.</p>'}</section>
  </div>`;
}

/* ---------------- Pareja ---------------- */
function vPareja() {
  const p = partner(); if (!p) return '<p class="mute">No hay nadie más en Dúo.</p>';
  const f = flag(p.id), rows = S.sets.filter((x) => x.user_id === p.id);
  if (!f.share) return `<h1 class="t">${esc(p.name)}</h1><p class="mute">${esc(p.name)} no comparte sus entrenos ahora mismo.</p>`;
  const days = [...new Set(rows.map((x) => x.day))].sort().reverse().slice(0, 7);
  return `<h1 class="t">${esc(p.name)}</h1><div class="grid">
  <section class="card"><h2>📦 Kilos levantados</h2>${totCard(rows)}</section>
  ${days.map((d) => `<section class="card"><h2>${dsN(d) === today() ? 'Hoy' : fdate(dsN(d))}</h2>${dayBlocks(rows.filter((x) => x.day === d), false, f.share_level)}</section>`).join('') || '<section class="card"><p class="mute">Aún no ha apuntado entrenos.</p></section>'}
  </div>`;
}

/* ---------------- Ajustes ---------------- */
function vAjustes() {
  const p = partner()?.name || 'tu pareja';
  return `<h1 class="t">Ajustes</h1><div class="grid">
  <section class="card"><h2>👀 Qué ve ${esc(p)}</h2>
    <label class="row b" style="margin:6px 0"><input type="checkbox" data-set="share" ${S.set.share ? 'checked' : ''}> Que ${esc(p)} vea mis entrenos y kilos</label>
    <label class="row b" style="margin:6px 0"><input type="checkbox" data-set="share_level" ${S.set.share_level ? 'checked' : ''} ${S.set.share ? '' : 'disabled'}> Que vea también mi nivel (🏅 %)</label></section>
  <section class="card"><h2>🏅 Tu nivel se compara con</h2><div class="seg">${[['h', 'Hombres'], ['m', 'Mujeres']].map(([k, l]) => `<button data-act="sex" data-k="${k}" aria-pressed="${S.set.sex === k}">${l}</button>`).join('')}</div>
    <p class="small mute">El % sale de tu 1RM estimado con la fórmula de Epley (peso × (1 + repeticiones ÷ 30); es fiable hasta unas 10 repeticiones) frente a los estándares de Strength Level, hechos con millones de levantamientos que registra su comunidad. Por eso te compara con gente que entrena, no con toda la población: entre quien no entrena, tu posición sería bastante más alta. Principiante = más fuerte que el 5 %, novato 20 %, intermedio 50 %, avanzado 80 %, élite 95 %. Hay nivel para press de banca, sentadilla, peso muerto, press militar, remo con barra y curl con barra.</p></section>
  <section class="card"><h2>✏️ Tus ejercicios</h2>${S.custom.length ? `<ul class="lst">${S.custom.map((c) => `<li><span style="flex:1">${esc(c.name)} <span class="small mute">· ${esc(c.muscle)}</span></span><button class="x" data-act="delEx" data-id="${c.id}" aria-label="Borrar">🗑️</button></li>`).join('')}</ul>` : '<p class="mute small">Aún no has creado ninguno.</p>'}<button class="btn2" data-act="newEx" style="margin-top:8px">➕ Nuevo ejercicio</button></section>
  <section class="card"><h2>👤 Cuenta</h2><button class="btn2" data-act="logout">Cerrar sesión</button></section></div>`;
}

/* ---------------- eventos ---------------- */
function onClick(ev) {
  const b = ev.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, id = b.dataset.id;
  if (a === 'mus') { muscle = b.dataset.k; return render(); }
  if (a === 'add') return setSheet(b.dataset.k);
  if (a === 'delSet') { if (!confirm('¿Borrar esta serie?')) return; return run(() => sb.from('fuerza_sets').delete().eq('id', id).then(ok), 'Serie borrada'); }
  if (a === 'lvlInfo') return modal(`<h2>🏅 ${b.dataset.pct} % · ${esc(b.dataset.lv)}</h2><p>Con esta serie levantas más que el <b>${b.dataset.pct} %</b> de las personas que entrenan ese ejercicio y registran sus marcas en Strength Level.</p><p class="small mute">Calculado con tu 1RM estimado (fórmula de Epley). Entre la población general, que en su mayoría no entrena, tu posición sería bastante más alta.</p><div class="foot"><button class="btn" data-act="closeM">Vale</button></div>`);
  if (a === 'closeM') return closeModal();
  if (a === 'sex') return run(() => sb.from('fuerza_settings').update({ sex: b.dataset.k, updated_at: new Date().toISOString() }).eq('user_id', user.id).then(ok), 'Guardado');
  if (a === 'newEx') return modal(`<h2>✏️ Nuevo ejercicio</h2><label class="f-l">Nombre</label><input class="f" id="nm" placeholder="Press Arnold"><label class="f-l">Músculo</label><select class="f" id="mu">${MUSCLES.map((m) => `<option ${m === muscle ? 'selected' : ''}>${m}</option>`).join('')}</select><label class="row b small" style="margin-top:8px"><input type="checkbox" id="bw"> Con el peso del cuerpo (se apunta el lastre)</label><div class="foot"><button class="btn2" data-act="closeM">Cancelar</button><button class="btn" id="ok">Crear</button></div>`, (m) => { m.querySelector('#ok').onclick = () => { const name = m.querySelector('#nm').value.trim(); if (!name) return toast('Ponle nombre'); const mu = m.querySelector('#mu').value; closeModal(); muscle = mu; run(() => sb.from('fuerza_custom').insert({ name, muscle: mu, bw: m.querySelector('#bw').checked }).then(ok), 'Ejercicio creado'); }; });
  if (a === 'delEx') { if (!confirm('¿Borrar este ejercicio? Las series que ya apuntaste se quedan.')) return; return run(() => sb.from('fuerza_custom').delete().eq('id', id).then(ok), 'Borrado'); }
  if (a === 'logout') return sb.auth.signOut().then(() => location.reload());
}
function onChange(ev) {
  const t = ev.target;
  if (t.dataset.set) { const patch = { [t.dataset.set]: t.checked, updated_at: new Date().toISOString() }; if (t.dataset.set === 'share' && !t.checked) patch.share_level = false; run(() => sb.from('fuerza_settings').update(patch).eq('user_id', user.id).then(ok), 'Guardado'); }
}

/* ---------------- interfaz ---------------- */
function modal(html, after) { const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.onclick = (e) => { if (e.target === m) closeModal(); }; if (after) after(m); }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
let toastT; function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
