// Activo · la parte de Guille: proteína, peso, entreno. Usa la misma cuenta que Dúo y Pétalo.
// Todas las tablas activo_* solo las puede leer y escribir su dueño (RLS en el servidor).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../js/config.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5, SHIFT = 4 * 36e5; // el día cambia a las 4:00, como en Dúo y Pétalo
const dn = (t) => { const d = new Date(new Date(t).getTime() - SHIFT); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const today = () => dn(Date.now());
const ds = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const dsN = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const dow = (n) => new Date(n * DAY).getUTCDay();
const monday = (n) => n - (dow(n) + 6) % 7;
const hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fdate = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const fdateY = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' });
const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('es-ES');
const sum = (a) => a.reduce((x, y) => x + y, 0);
const avg = (a) => (a.length ? sum(a) / a.length : null);
const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };

const UNITS = { ml: ['ml', [200, 300, 400, 500, 750]], g: ['g', [50, 100, 150, 200, 250]], ud: ['ud.', [1, 2, 3, 4]] };
const protOf = (b, amt) => Math.round(b.unit === 'ud' ? b.per * amt : (b.per * amt) / 100);
const amtTxt = (b, amt) => `${f1(amt)} ${UNITS[b.unit][0]}`;
const SIZES = [['normal', 'Normal'], ['grande', 'Grande'], ['libre', 'Libre']];
const MUSCLES = ['Pecho', 'Espalda', 'Tríceps', 'Bíceps', 'Cuádriceps', 'Femoral', 'Gemelos', 'Abductores', 'Aductores', 'Hombro', 'Cinta', 'Abdominales'];
const MOVES = [['krav', '🥋', 'Krav Magá'], ['andar', '🚶', 'Paseo']];
const TABS = [['hoy', '👟', 'Hoy'], ['progreso', '📈', 'Progreso'], ['ajustes', '⚙️', 'Ajustes']];

let sb, user, view = 'hoy';
const S = { set: null, buttons: [], prot: [], weights: [], sizes: [], moves: [], gym: [] };

/* ---------------- datos ---------------- */
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
async function loadAll() {
  const since = ds(today() - 120);
  const [set, buttons, prot, weights, sizes, moves, gym] = await Promise.all([
    sb.from('activo_settings').select('*').maybeSingle(),
    sb.from('activo_buttons').select('*'),
    sb.from('activo_protein').select('*').gte('day', since).order('at'),
    sb.from('activo_weights').select('*').order('at'),
    sb.from('activo_daysize').select('*').gte('day', since),
    sb.from('activo_moves').select('*').gte('day', since),
    sb.from('journal_entries').select('*').eq('kind', 'gym').eq('user_id', user.id).gte('day', since),
  ]);
  Object.assign(S, { set: ok(set), buttons: ok(buttons) || [], prot: ok(prot) || [], weights: ok(weights) || [], sizes: ok(sizes) || [], moves: ok(moves) || [], gym: ok(gym) || [] });
}
async function run(fn, msg) { try { await fn(); await loadAll(); render(); if (msg) toast(msg); } catch (e) { toast('No se ha podido guardar: ' + e.message); } }
const protOn = (n) => sum(S.prot.filter((p) => p.day === ds(n)).map((p) => p.g));
const gymOn = (n) => S.gym.find((g) => g.day === ds(n));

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
  if (!S.set) return gate('<h1 class="t">👟 Activo</h1><p>Esta parte todavía no está activada para tu cuenta.</p><p><a href="../">Volver a Dúo</a></p>');
  $('#gate').innerHTML = ''; $('#app').hidden = false;
  window.addEventListener('hashchange', route);
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && !$('#modal').innerHTML) { try { await loadAll(); render(); } catch {} } });
  route();
}
function gate(html) { $('#app').hidden = true; $('#gate').innerHTML = `<div class="login card">${html}</div>`; }
function login() {
  gate(`<h1 class="t">👟 Activo</h1><p class="mute">Entra con tu cuenta de Dúo.</p><label class="f-l">Correo</label><input class="f" id="em" type="email" autocomplete="username"><label class="f-l">Contraseña</label><input class="f" id="pw" type="password" autocomplete="current-password"><button class="btn btn-wide" id="go" style="margin-top:12px">Entrar</button>`);
  $('#go').onclick = async () => { try { ok(await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value })); const { data } = await sb.auth.getSession(); user = data.session.user; enter(); } catch (e) { toast('No se ha podido entrar: ' + e.message); } };
}
function route() { const h = location.hash.slice(1); view = TABS.some((t) => t[0] === h) ? h : 'hoy'; render(); window.scrollTo(0, 0); }
const appSw = (c) => `<nav class="appsw ${c}" aria-label="Cambiar de app"><a href="../"><span aria-hidden="true">💞</span> Dúo</a><a href="../diario/"><span aria-hidden="true">🌸</span> Pétalo</a><a href="./" aria-current="page"><span aria-hidden="true">👟</span> Activo</a></nav>`;
function render() {
  const nav = TABS.map(([k, e, l]) => `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}><span aria-hidden="true">${e}</span>${l}</a>`).join('');
  $('#tabs').innerHTML = nav; $('#tabs').style.gridTemplateColumns = `repeat(${TABS.length},1fr)`; $('#sideLinks').innerHTML = nav; $('#sideSw').innerHTML = appSw('d');
  $('#view').innerHTML = appSw('m') + ({ hoy: vHoy, progreso: vProgreso, ajustes: vAjustes }[view] || vHoy)();
}

/* ---------------- Hoy ---------------- */
function vHoy() {
  const t = today(), tg = S.set.protein, got = protOn(t), rows = S.prot.filter((p) => p.day === ds(t));
  const btns = [...S.buttons].sort((a, b) => b.uses - a.uses || a.label.localeCompare(b.label));
  const size = S.sizes.find((x) => x.day === ds(t))?.size;
  const h = new Date().getHours(), left = tg - got, sugg = left > 25 && (h >= 18 || h < 4) ? suggest(left, btns) : '';
  const ws = [...S.weights].sort((a, b) => b.at.localeCompare(a.at)), last = ws[0];
  const wkAvg = avg(ws.filter((w) => dn(w.at) >= monday(t)).map((w) => +w.kg));
  const gy = gymOn(t), types = gy?.data?.done ? gy.data.type || [] : [];
  const mv = S.moves.filter((m) => m.day === ds(t));
  return `<h1 class="t">Hola, Guille</h1><p class="mute b small" style="margin:0 0 14px">Objetivo: ${tg} g de proteína · unas ${S.set.kcal} kcal</p>
  <div class="grid">
  <section class="card"><div class="row sb"><h2>🥩 Proteína de hoy</h2><span class="big">${got}<span class="small mute"> / ${tg} g</span></span></div>
    <div class="bar"><i style="width:${Math.min(100, (got / tg) * 100)}%"></i></div>
    ${sugg ? `<p class="small b" style="margin:8px 0 0">💡 Te faltan ${left} g: ${esc(sugg)}</p>` : ''}
    <div class="quickg" style="margin-top:12px">${btns.map((b) => `<button data-act="prot" data-id="${b.id}">${esc(b.emoji)} ${esc(b.label)}<small>${amtTxt(b, +b.amt)} ≈ ${protOf(b, +b.amt)} g</small></button>`).join('')}<button data-act="protOther">✏️ Otro<small>escribir gramos</small></button><button data-act="btnNew">➕ Nuevo botón<small>para lo que comes a menudo</small></button></div>
    ${rows.length ? `<ul class="lst">${rows.map((p) => `<li><span class="small mute" style="width:42px">${hhmm(p.at)}</span><span style="flex:1">${esc(p.label)}${p.amt ? ` <span class="small mute">· ${esc(p.amt)}</span>` : ''}</span><b>${p.g} g</b><button class="x" data-act="delProt" data-id="${p.id}" aria-label="Quitar">✕</button></li>`).join('')}</ul>` : ''}
    <div class="small b mute" style="margin-top:12px">¿Cómo ha sido el día de comida? (opcional)</div><div class="chips">${SIZES.map(([k, l]) => `<button class="chip" data-act="size" data-k="${k}" aria-pressed="${size === k}">${l}</button>`).join('')}</div></section>
  <section class="card"><div class="row sb"><h2>⚖️ Peso</h2><button class="btn2" data-act="weight">Apuntar</button></div>
    ${last ? `<p style="margin:6px 0 0"><span class="big">${f1(+last.kg)} kg</span> <span class="small mute">el ${fdate(last.at)} a las ${hhmm(last.at)}</span></p>` : '<p class="mute">Aún no hay datos.</p>'}
    ${wkAvg ? `<p class="small b">Media de esta semana: ${f1(wkAvg)} kg</p>` : ''}<p class="small mute" style="margin:0">Pésate lunes, miércoles y viernes al llegar al gym, antes de entrenar. La fecha y la hora se guardan solas.</p></section>
  <section class="card"><h2>🏋️ Gimnasio de hoy</h2><div class="chips">${MUSCLES.map((x) => `<button class="chip" data-act="muscle" data-v="${x}" aria-pressed="${types.includes(x)}">${x}</button>`).join('')}</div>
    <p class="small mute" style="margin:8px 0 0">Es lo mismo que en Pétalo: lo marcas aquí o allí. Los km de bici siguen en Pétalo.</p>
    <div class="small b mute" style="margin-top:12px">Además</div><div class="chips">${MOVES.map(([k, e, l]) => `<button class="chip" data-act="move" data-k="${k}" aria-pressed="${mv.some((m) => m.kind === k)}">${e} ${l}</button>`).join('')}</div></section>
  </div>`;
}
function suggest(left, btns) {
  const pick = []; let r = left;
  for (const b of btns.map((x) => ({ ...x, g: protOf(x, +x.amt) })).sort((a, b) => b.g - a.g)) { if (r <= 5) break; if (b.g >= 10 && b.g <= r + 8) { pick.push(b); r -= b.g; } }
  return pick.length ? pick.map((b) => b.label.toLowerCase()).join(' + ') : 'un batido o una lata de atún';
}
const addProt = (g, label, amt) => run(() => sb.from('activo_protein').insert({ day: ds(today()), g, label, amt: amt || null }).then(ok), `+${g} g 💪`);

function protSheet(bt) {
  let amt = +bt.amt;
  const upd = (m) => { m.querySelector('#res').textContent = `≈ ${protOf(bt, amt)} g de proteína`; m.querySelectorAll('#am button').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.v === amt)); };
  modal(`<h2>${esc(bt.emoji)} ${esc(bt.label)}</h2><p class="small mute">¿Cuánto? Se recuerda para la próxima vez.</p>
    <div class="chips" id="am">${UNITS[bt.unit][1].map((v) => `<button class="chip" data-v="${v}">${v} ${UNITS[bt.unit][0]}</button>`).join('')}</div>
    <label class="f-l">Cantidad (${UNITS[bt.unit][0]})</label><input class="f" id="q" inputmode="decimal" value="${amt}">
    <p class="big" id="res" style="margin:10px 0 0"></p>
    <div class="foot"><button class="btn2" id="ed">Editar botón</button><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Añadir</button></div>`, (m) => {
    upd(m);
    m.querySelectorAll('#am button').forEach((x) => (x.onclick = () => { amt = +x.dataset.v; m.querySelector('#q').value = amt; upd(m); }));
    m.querySelector('#q').oninput = (e) => { const v = num(e.target.value); if (v > 0) { amt = v; upd(m); } };
    m.querySelector('#cx').onclick = closeModal; m.querySelector('#ed').onclick = () => btnSheet(bt);
    m.querySelector('#ok').onclick = async () => {
      closeModal();
      await run(async () => {
        ok(await sb.from('activo_protein').insert({ day: ds(today()), g: protOf(bt, amt), label: bt.label, amt: amtTxt(bt, amt) }));
        ok(await sb.from('activo_buttons').update({ amt, uses: bt.uses + 1 }).eq('id', bt.id));
      }, `+${protOf(bt, amt)} g 💪`);
    };
  });
}
function btnSheet(bt) {
  const e = bt || { label: '', emoji: '🍽️', unit: 'ud', per: '', amt: 1 };
  modal(`<h2>${bt ? '✏️ Editar botón' : '➕ Nuevo botón'}</h2><label class="f-l">Nombre</label><input class="f" id="lb" value="${esc(e.label)}" placeholder="Menú de la cafetería de la UBU">
    <label class="f-l">Se mide en</label><div class="seg" id="un">${[['ud', 'Unidades o raciones'], ['g', 'Gramos'], ['ml', 'Mililitros']].map(([k, l]) => `<button data-u="${k}" aria-pressed="${e.unit === k}">${l}</button>`).join('')}</div>
    <label class="f-l" id="perL">Proteína por ${e.unit === 'ud' ? 'unidad' : '100 ' + e.unit} (g)</label><input class="f" id="per" inputmode="decimal" value="${e.per}">
    <label class="f-l">Cantidad habitual</label><input class="f" id="amq" inputmode="decimal" value="${e.amt}">
    <label class="f-l">Emoji</label><input class="f" id="em" value="${esc(e.emoji)}">
    <p class="small mute">Truco: mira la etiqueta del envase, en «proteínas por 100 g».</p>
    <div class="foot">${bt ? '<button class="danger" id="del">Borrar</button>' : ''}<button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Guardar</button></div>`, (m) => {
    let unit = e.unit;
    m.querySelectorAll('#un button').forEach((x) => (x.onclick = () => { unit = x.dataset.u; m.querySelectorAll('#un button').forEach((y) => y.setAttribute('aria-pressed', y === x)); m.querySelector('#perL').textContent = `Proteína por ${unit === 'ud' ? 'unidad' : '100 ' + unit} (g)`; }));
    m.querySelector('#cx').onclick = closeModal;
    if (bt) m.querySelector('#del').onclick = () => { closeModal(); run(() => sb.from('activo_buttons').delete().eq('id', bt.id).then(ok), 'Botón borrado'); };
    m.querySelector('#ok').onclick = () => {
      const lb = m.querySelector('#lb').value.trim(), per = num(m.querySelector('#per').value), amt = num(m.querySelector('#amq').value);
      if (!lb || !(per >= 0) || !(amt > 0)) return toast('Rellena nombre, proteína y cantidad');
      const row = { label: lb, emoji: m.querySelector('#em').value || '🍽️', unit, per, amt };
      closeModal();
      run(() => (bt ? sb.from('activo_buttons').update(row).eq('id', bt.id) : sb.from('activo_buttons').insert({ ...row, uses: 99 })).then(ok), 'Guardado');
    };
  });
}
function weightSheet() {
  modal(`<h2>⚖️ Apuntar peso</h2><p class="small mute">Se guarda con la fecha y la hora de ahora.</p>
    <label class="f-l">Peso (kg)</label><input class="f" id="kg" inputmode="decimal" placeholder="83,4">
    <details style="margin-top:10px"><summary class="b">Composición (opcional, la de la báscula del gym)</summary>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px">${[['fat', 'Grasa %'], ['muscle', 'Músculo %'], ['bone', 'Hueso %'], ['water', 'Agua %']].map(([k, l]) => `<div><label class="f-l">${l}</label><input class="f" id="c_${k}" inputmode="decimal"></div>`).join('')}</div></details>
    <div class="foot"><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Guardar</button></div>`, (m) => {
    m.querySelector('#cx').onclick = closeModal;
    m.querySelector('#ok').onclick = () => {
      const kg = num(m.querySelector('#kg').value); if (!kg || kg < 30 || kg > 250) return toast('Escribe el peso en kg');
      const r = { kg }; for (const k of ['fat', 'muscle', 'bone', 'water']) { const v = num(m.querySelector('#c_' + k).value); if (v != null) r[k] = v; }
      closeModal(); run(() => sb.from('activo_weights').insert(r).then(ok), 'Guardado');
    };
  });
}

/* ---------------- Progreso ---------------- */
function vProgreso() {
  const t = today(), ws = [...S.weights].sort((a, b) => a.at.localeCompare(b.at)), weeks = [];
  for (let i = 7; i >= 0; i--) {
    const m = monday(t) - i * 7, v = ws.filter((w) => dn(w.at) >= m && dn(w.at) < m + 7).map((w) => +w.kg);
    const days = [...new Set(S.prot.filter((x) => dsN(x.day) >= m && dsN(x.day) < m + 7).map((x) => x.day))].map((d) => protOn(dsN(d)));
    weeks.push({ m, w: avg(v), p: avg(days) });
  }
  const pts = weeks.filter((x) => x.w), a = pts.at(-1), b = pts.at(-3), stalled = a && b && a.w > b.w - 0.2;
  const comp = [...ws].reverse().find((w) => w.fat != null);
  const sz = S.sizes.filter((x) => dsN(x.day) >= t - 13);
  return `<h1 class="t">Tu progreso</h1>
  <div class="grid">
  ${stalled ? `<div class="alert"><b>📉 Dos semanas sin bajar.</b><div class="small">Quita un extra al día (unas 200 kcal: el pan de la cena, un refresco, un postre) o añade un paseo largo. Mantén la proteína.</div></div>` : pts.length > 2 ? '<div class="alert ok"><b>✅ Vas bien.</b><div class="small">La media semanal va bajando. Sigue igual.</div></div>' : ''}
  <section class="card"><h2>⚖️ Todas tus pesadas</h2>${lineChart(ws.map((w) => ({ x: new Date(w.at).getTime(), y: +w.kg })), (x) => fdateY(x))}</section>
  <section class="card"><h2>📅 Media semanal (8 semanas)</h2>${pts.length ? weeks.map((x) => `<div class="pct"><span class="who small" style="width:60px">${fdate(x.m * DAY)}</span><span style="flex:1" class="b">${x.w ? f1(x.w) + ' kg' : '<span class="mute small">sin pesadas</span>'}</span></div>`).join('') : '<p class="mute">Cuando te peses varias veces por semana saldrá aquí la media.</p>'}
    <p class="small mute" style="margin:0">Objetivo: bajar entre 0,3 y 0,5 kg por semana, manteniendo la fuerza.</p></section>
  <section class="card"><h2>🥩 Proteína media por semana</h2>${weeks.filter((x) => x.p).map((x) => `<div class="pct"><span class="who small" style="width:60px">${fdate(x.m * DAY)}</span><div class="bar"><i style="width:${Math.min(100, (x.p / S.set.protein) * 100)}%"></i></div><b class="small">${Math.round(x.p)} g</b></div>`).join('') || '<p class="mute">Aún no hay datos.</p>'}</section>
  <section class="card"><h2>🧪 Última composición</h2>${comp ? `<p class="small">${fdateY(comp.at)}: grasa ${f1(+comp.fat)} %${comp.muscle != null ? ` · músculo ${f1(+comp.muscle)} %` : ''}${comp.water != null ? ` · agua ${f1(+comp.water)} %` : ''}</p>${lineChart(ws.filter((w) => w.fat != null).map((w) => ({ x: new Date(w.at).getTime(), y: +w.fat })), (x) => fdateY(x), ' %')}<p class="small mute" style="margin:0">Mírala solo como tendencia: la bioimpedancia cambia mucho según lo hidratado que estés.</p>` : '<p class="mute">Cuando apuntes una composición saldrá aquí.</p>'}</section>
  <section class="card"><h2>🍽️ Días grandes o libres (14 días)</h2><p>${sz.filter((x) => x.size === 'grande').length} grandes · ${sz.filter((x) => x.size === 'libre').length} libres</p><p class="small mute" style="margin:0">Uno o dos libres por semana entran en el plan sin problema.</p></section>
  </div>`;
}
function lineChart(p, fx, unit = '') {
  if (p.length < 2) return '<p class="mute small">Hacen falta al menos dos datos.</p>';
  const xs = p.map((d) => d.x), ys = p.map((d) => d.y), x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(...ys) - 0.5, hi = Math.max(...ys) + 0.5;
  const X = (x) => 30 + ((x - x0) / (x1 - x0 || 1)) * 290, Y = (y) => 140 - ((y - lo) / (hi - lo || 1)) * 120;
  const lab = [0, Math.floor(p.length / 2), p.length - 1];
  return `<svg class="chart" viewBox="0 0 340 170" role="img" aria-label="Gráfica">${[lo + 0.5, (lo + hi) / 2, hi - 0.5].map((v) => `<line x1="30" x2="320" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".08"/><text x="26" y="${Y(v) + 3}" font-size="9" text-anchor="end" fill="currentColor" opacity=".55">${f1(v)}</text>`).join('')}
    <polyline points="${p.map((d) => `${X(d.x)},${Y(d.y)}`).join(' ')}" fill="none" stroke="#2c4a7a" stroke-width="2.5" stroke-linejoin="round"/>${p.map((d) => `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="3" fill="#2c4a7a"><title>${fx(d.x)}: ${f1(d.y)}${unit}</title></circle>`).join('')}
    ${lab.map((i) => `<text x="${X(p[i].x)}" y="162" font-size="9" text-anchor="middle" fill="currentColor" opacity=".55">${fx(p[i].x)}</text>`).join('')}
    <text x="${X(p.at(-1).x)}" y="${Y(p.at(-1).y) - 8}" font-size="10" font-weight="800" text-anchor="end" fill="currentColor">${f1(p.at(-1).y)}${unit}</text></svg>`;
}

/* ---------------- Ajustes ---------------- */
function vAjustes() {
  return `<h1 class="t">Ajustes</h1><div class="grid">
  <section class="card"><h2>🎯 Tus objetivos</h2><label class="f-l">Proteína al día (g)</label><input class="f" type="number" data-set="protein" value="${S.set.protein}"><label class="f-l">Energía aproximada (kcal)</label><input class="f" type="number" data-set="kcal" value="${S.set.kcal}">
  <p class="small mute">Calculado con tu masa magra (unos 65 kg) y tu actividad: gasto de unas 2.900 kcal; con 2.500 pierdes grasa sin frenar la fuerza.</p></section>
  <section class="card"><h2>🔘 Tus botones de proteína</h2><ul class="lst">${[...S.buttons].sort((a, b) => a.label.localeCompare(b.label)).map((b) => `<li><span style="flex:1">${esc(b.emoji)} ${esc(b.label)}</span><span class="small mute">${b.unit === 'ud' ? f1(+b.per) + ' g/ud.' : f1(+b.per) + ' g/100 ' + b.unit}</span><button class="x" data-act="btnEdit" data-id="${b.id}" aria-label="Editar">✏️</button></li>`).join('')}</ul><button class="btn2" data-act="btnNew" style="margin-top:8px">➕ Nuevo botón</button></section>
  <section class="card"><h2>👤 Cuenta</h2><p class="small mute">Solo tú puedes ver estos datos: el servidor no deja leerlos a ninguna otra cuenta.</p><button class="btn2" data-act="logout">Cerrar sesión</button></section></div>`;
}

/* ---------------- eventos ---------------- */
function onClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, id = b.dataset.id;
  if (a === 'prot') return protSheet(S.buttons.find((y) => y.id === id));
  if (a === 'btnNew') return btnSheet();
  if (a === 'btnEdit') return btnSheet(S.buttons.find((y) => y.id === id));
  if (a === 'protOther') return modal(`<h2>✏️ Otro</h2><label class="f-l">Qué es</label><input class="f" id="lb" placeholder="Menú de la cafetería"><label class="f-l">Proteína aproximada (g)</label><input class="f" id="g" inputmode="numeric"><div class="foot"><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Añadir</button></div>`, (m) => { m.querySelector('#cx').onclick = closeModal; m.querySelector('#ok').onclick = () => { const g = Math.round(num(m.querySelector('#g').value)); if (!(g > 0)) return toast('Escribe los gramos'); const lb = m.querySelector('#lb').value.trim() || 'Otro'; closeModal(); addProt(g, lb); }; });
  if (a === 'delProt') return run(() => sb.from('activo_protein').delete().eq('id', id).then(ok));
  if (a === 'size') {
    const d = ds(today()), ex = S.sizes.find((x) => x.day === d);
    return run(() => (ex && ex.size === b.dataset.k ? sb.from('activo_daysize').delete().eq('day', d).eq('user_id', user.id) : sb.from('activo_daysize').upsert({ user_id: user.id, day: d, size: b.dataset.k })).then(ok));
  }
  if (a === 'weight') return weightSheet();
  if (a === 'muscle') {
    const d = ds(today()), ex = gymOn(today()), cur = ex?.data?.done ? ex.data.type || [] : [], v = b.dataset.v;
    const type = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    const data = { ...(ex?.data || {}), done: type.length > 0 || !!ex?.data?.min, type };
    return run(() => sb.from('journal_entries').upsert({ user_id: user.id, day: d, kind: 'gym', data, shared: ex?.shared ?? false, updated_at: new Date().toISOString() }).then(ok));
  }
  if (a === 'move') {
    const d = ds(today()), ex = S.moves.find((m) => m.day === d && m.kind === b.dataset.k);
    return run(() => (ex ? sb.from('activo_moves').delete().eq('id', ex.id) : sb.from('activo_moves').insert({ day: d, kind: b.dataset.k })).then(ok));
  }
  if (a === 'logout') return sb.auth.signOut().then(() => location.reload());
}
function onChange(e) {
  const t = e.target;
  if (t.dataset.set) { const v = Math.round(num(t.value)); if (!(v > 0)) return toast('Escribe un número'); run(() => sb.from('activo_settings').update({ [t.dataset.set]: v, updated_at: new Date().toISOString() }).eq('user_id', user.id).then(ok), 'Guardado'); }
}

/* ---------------- utilidades de interfaz ---------------- */
function modal(html, after) { const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.onclick = (e) => { if (e.target === m) closeModal(); }; if (after) after(m); }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
let toastT; function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
