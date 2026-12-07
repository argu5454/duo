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

const SIZES = [['normal', 'Normal'], ['grande', 'Grande'], ['libre', 'Libre']];
const MUSCLES = ['Pecho', 'Espalda', 'Tríceps', 'Bíceps', 'Cuádriceps', 'Femoral', 'Gemelos', 'Abductores', 'Aductores', 'Hombro', 'Cinta', 'Abdominales'];
const MOVES = [['krav', '🥋', 'Krav Magá'], ['andar', '🚶', 'Paseo']];
const TABS = [['hoy', '👟', 'Hoy'], ['progreso', '📈', 'Progreso'], ['ajustes', '⚙️', 'Ajustes']];

let sb, user, view = 'hoy';
const S = { set: null, foods: [], log: [], weights: [], sizes: [], moves: [], gym: [] };

/* ---------------- datos ---------------- */
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
async function loadAll() {
  const since = ds(today() - 120);
  const [set, foods, log, weights, sizes, moves, gym] = await Promise.all([
    sb.from('activo_settings').select('*').maybeSingle(),
    sb.from('activo_foods').select('*'),
    sb.from('activo_log').select('*').gte('day', since).order('at'),
    sb.from('activo_weights').select('*').order('at'),
    sb.from('activo_daysize').select('*').gte('day', since),
    sb.from('activo_moves').select('*').gte('day', since),
    sb.from('journal_entries').select('*').eq('kind', 'gym').eq('user_id', user.id).gte('day', since),
  ]);
  Object.assign(S, { set: ok(set), foods: ok(foods) || [], log: ok(log) || [], weights: ok(weights) || [], sizes: ok(sizes) || [], moves: ok(moves) || [], gym: ok(gym) || [] });
}
async function run(fn, msg) { try { await fn(); await loadAll(); render(); if (msg) toast(msg); } catch (e) { toast('No se ha podido guardar: ' + e.message); } }
const protOn = (n) => sum(S.log.filter((p) => p.day === ds(n)).map((p) => +p.prot));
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
const appSw = (c) => `<nav class="appsw ${c}" aria-label="Cambiar de app"><a href="../"><span aria-hidden="true">💞</span> Dúo</a><a href="../diario/"><span aria-hidden="true">🌸</span> Pétalo</a><a href="./" aria-current="page"><span aria-hidden="true">👟</span> Activo</a><a href="../fuerza/"><span aria-hidden="true">🏋️</span> Fuerza</a></nav>`;
function render() {
  const nav = TABS.map(([k, e, l]) => `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}><span aria-hidden="true">${e}</span>${l}</a>`).join('');
  $('#tabs').innerHTML = nav; $('#tabs').style.gridTemplateColumns = `repeat(${TABS.length},1fr)`; $('#sideLinks').innerHTML = nav; $('#sideSw').innerHTML = appSw('d');
  $('#view').innerHTML = appSw('m') + ({ hoy: vHoy, progreso: vProgreso, ajustes: vAjustes }[view] || vHoy)();
}

/* ---------------- Gemini ---------------- */
const GEMINI = `Eres mi nutricionista. Te voy a mandar una foto y/o una descripción de lo que he comido.

1. Identifica cada alimento o plato por separado (por ejemplo: macarrones, pan, yogur).
2. Estima la cantidad de cada cosa en gramos (o ml si es bebida). Usa como referencia el plato, los cubiertos o la mano que salgan en la foto. Si yo te digo la cantidad, usa la mía.
3. Calcula para cada cosa: kcal, proteínas, hidratos, azúcares, grasas, saturadas, fibra y sal. Usa valores de tablas españolas (BEDCA) o los de la etiqueta si te la paso. Si es de una cadena (Burger King, McDonald's, Telepizza…), usa sus valores oficiales.
4. Contesta con una tabla corta y el total. Si algo no está claro, dilo y pregúntame.
5. Al final pon SIEMPRE este bloque, con este formato exacto:

\`\`\`json
{"activo":[{"nombre":"Macarrones con tomate","cantidad":350,"unidad":"g","kcal":560,"proteinas":24,"hidratos":75,"azucares":9,"grasas":17,"saturadas":5,"fibra":5,"sal":1.8}]}
\`\`\`

Un objeto por cada alimento. Los números son del total de esa cantidad (no por 100 g) y con punto para los decimales.`;
function parseGemini(txt) {
  const m = txt.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)];
  const j = JSON.parse(m[1].trim()); const arr = Array.isArray(j) ? j : j.activo || [];
  return arr.map((x) => ({ name: String(x.nombre || x.name || 'Comida').slice(0, 80), qty: +x.cantidad || +x.gramos || 100, base: x.unidad === 'ml' ? 'ml' : 'g', kcal: +x.kcal || 0, prot: +x.proteinas || +x.proteina || 0, carbs: +x.hidratos || 0, sugar: x.azucares != null ? +x.azucares : null, fat: +x.grasas || 0, satfat: x.saturadas != null ? +x.saturadas : null, fiber: x.fibra != null ? +x.fibra : null, salt: x.sal != null ? +x.sal : null }));
}
function geminiSheet() {
  modal(`<h2>✨ Pegar de Gemini</h2><p class="small mute">Pega aquí la respuesta de Gemini (con el bloque del final).</p>
    <textarea class="f" id="gt" rows="7" placeholder='{"activo":[…]}'></textarea>
    <div class="foot"><button class="btn2" id="cp">Copiar instrucciones</button><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Leer</button></div>`, (m) => {
    m.querySelector('#cx').onclick = closeModal;
    m.querySelector('#cp').onclick = async () => { try { await navigator.clipboard.writeText(GEMINI); toast('Instrucciones copiadas: pégalas en Gemini'); } catch { toast('No se ha podido copiar'); } };
    m.querySelector('#ok').onclick = () => { let items; try { items = parseGemini(m.querySelector('#gt').value); } catch { return toast('No encuentro el bloque de datos. Pega la respuesta entera.'); } if (!items.length) return toast('No hay alimentos en el bloque'); geminiReview(items); };
  });
}
function geminiReview(items) {
  modal(`<h2>✨ Esto ha calculado Gemini</h2><ul class="lst">${items.map((x, i) => `<li><input type="checkbox" data-gi="${i}" checked aria-label="Apuntar ${esc(x.name)}"><span style="flex:1"><b>${esc(x.name)}</b> <span class="small mute">· ${f1(x.qty)} ${x.base}</span><br><span class="small mute">${Math.round(x.kcal)} kcal · hidratos ${f1(x.carbs)} g · grasas ${f1(x.fat)} g</span></span><b>${f1(x.prot)} g</b></li>`).join('')}</ul>
    <p class="b" style="margin:6px 0 0">Total: ${f1(sum(items.map((x) => x.prot)))} g de proteína · ${Math.round(sum(items.map((x) => x.kcal)))} kcal</p>
    <label class="row small b" style="margin-top:10px"><input type="checkbox" id="sv"> Guardar también como platos en mi base de datos</label>
    <div class="foot"><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Apuntar lo marcado</button></div>`, (m) => {
    m.querySelector('#cx').onclick = closeModal;
    m.querySelector('#ok').onclick = () => {
      const pick = items.filter((_, i) => m.querySelector(`[data-gi="${i}"]`).checked), save = m.querySelector('#sv').checked; if (!pick.length) return toast('No has marcado nada');
      closeModal();
      run(async () => {
        for (const x of pick) {
          let food_id = null;
          if (save) { const k = 100 / (x.qty || 100), r1 = (v) => (v == null ? null : Math.round(v * k * 10) / 10); const d = ok(await sb.from('activo_foods').insert({ name: x.name, emoji: '🍽️', kind: 'plato', base: x.base, kcal: r1(x.kcal), prot: r1(x.prot), carbs: r1(x.carbs), sugar: r1(x.sugar), fat: r1(x.fat), satfat: r1(x.satfat), fiber: r1(x.fiber), salt: r1(x.salt), portions: [{ n: 'Como la foto', a: x.qty }] }).select().single()); food_id = d.id; }
          ok(await sb.from('activo_log').insert({ day: ds(vday ?? today()), food_id, name: x.name, qty: x.qty, base: x.base, portion: `${f1(x.qty)} ${x.base} · Gemini`, kcal: x.kcal, prot: x.prot, carbs: x.carbs, fat: x.fat }));
        }
      }, `+${f1(sum(pick.map((x) => x.prot)))} g de proteína 💪`);
    };
  });
}

/* ---------------- Hoy ---------------- */
const NUT = [['kcal', 'Energía', 'kcal'], ['fat', 'Grasas', 'g'], ['satfat', '  de las cuales saturadas', 'g'], ['carbs', 'Hidratos de carbono', 'g'], ['sugar', '  de los cuales azúcares', 'g'], ['fiber', 'Fibra', 'g'], ['prot', 'Proteínas', 'g'], ['salt', 'Sal', 'g']];
const calc = (f, qty) => { const k = qty / 100; return { kcal: Math.round(+f.kcal * k), prot: Math.round(+f.prot * k * 10) / 10, carbs: Math.round(+f.carbs * k * 10) / 10, fat: Math.round(+f.fat * k * 10) / 10 }; };
const dayTot = (n) => { const r = S.log.filter((x) => x.day === ds(n)); return { kcal: sum(r.map((x) => +x.kcal)), prot: sum(r.map((x) => +x.prot)), carbs: sum(r.map((x) => +x.carbs)), fat: sum(r.map((x) => +x.fat)) }; };
let q = '', tab = 'recientes', vday = null; // vday: día que se está viendo (null = hoy)
function recents() { const seen = new Set(), out = []; for (const l of [...S.log].sort((a, b) => b.at.localeCompare(a.at))) { const f = S.foods.find((x) => x.id === l.food_id); if (f && !seen.has(f.id)) { seen.add(f.id); out.push(f); } if (out.length >= 12) break; } return out; }
function foodList() {
  const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let list = q ? S.foods.filter((f) => norm(f.name + ' ' + (f.brand || '')).includes(norm(q))) : tab === 'recientes' ? recents() : S.foods.filter((f) => f.kind === tab);
  if (!q && tab === 'recientes' && !list.length) list = [...S.foods].sort((a, b) => b.uses - a.uses).slice(0, 12);
  if (!q && tab === 'recientes' && !list.length) return '<p class="mute small">Tu base de datos está vacía. Añade productos con el código de barras, la foto de la etiqueta o a mano.</p>';
  list = q ? list.sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name)) : tab === 'recientes' ? list : list.sort((a, b) => a.name.localeCompare(b.name));
  if (!q && (tab === 'alimento' || tab === 'plato') && !list.length) return `<p class="mute small">Aún no tienes ${tab === 'plato' ? 'platos' : 'alimentos'}. Añádelos con «A mano» o guardando lo que te calcule Gemini.</p>`;
  if (!q && tab === 'producto' && !list.length) return '<p class="mute small">Aquí salen los productos que añadas con el código de barras o con la foto de la etiqueta.</p>';
  return list.length ? `<ul class="lst">${list.map((f) => `<li><button class="row" data-act="log" data-id="${f.id}" style="flex:1;background:none;justify-content:flex-start;text-align:left;min-height:44px;padding:0;color:var(--ink)"><span style="font-size:20px">${esc(f.emoji)}</span><span style="flex:1"><b>${esc(f.name)}</b>${f.brand ? ` <span class="small mute">${esc(f.brand)}</span>` : ''}<br><span class="small mute">por 100 ${f.base}: ${f1(+f.prot)} g prot · ${Math.round(+f.kcal)} kcal</span></span></button><button class="x" data-act="foodDel" data-id="${f.id}" aria-label="Borrar ${esc(f.name)}" style="width:40px;min-height:40px;font-size:16px">🗑️</button></li>`).join('')}</ul>` : `<p class="mute small">Nada con «${esc(q)}». Añádelo con los botones de abajo.</p>`;
}
function vHoy() {
  const t = today(), vd = vday ?? t, tg = S.set.protein, tot = dayTot(vd), rows = S.log.filter((p) => p.day === ds(vd)).sort((a, b) => a.at.localeCompare(b.at));
  const dayName = vd === t ? 'hoy' : vd === t - 1 ? 'ayer' : new Date(vd * DAY).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const size = S.sizes.find((x) => x.day === ds(t))?.size;
  const h = new Date().getHours(), left = Math.round(tg - tot.prot), sugg = left > 25 && (h >= 18 || h < 4) ? suggest(left) : '';
  const ws = [...S.weights].sort((a, b) => b.at.localeCompare(a.at)), last = ws[0];
  const wkAvg = avg(ws.filter((w) => dn(w.at) >= monday(t)).map((w) => +w.kg));
  const gy = gymOn(t), types = gy?.data?.done ? gy.data.type || [] : [];
  const mv = S.moves.filter((m) => m.day === ds(t));
  return `<h1 class="t">Hola, Guille</h1><p class="mute b small" style="margin:0 0 14px">Objetivo: ${tg} g de proteína · unas ${S.set.kcal} kcal</p>
  <div class="grid">
  <section class="card"><div class="row sb" style="margin-bottom:6px"><button class="btn2" data-act="dprev" aria-label="Día anterior" style="min-height:36px;padding:0 12px">‹</button><b class="small">${vd === t ? 'Hoy' : esc(dayName.charAt(0).toUpperCase() + dayName.slice(1))}</b><button class="btn2" data-act="dnext" aria-label="Día siguiente" style="min-height:36px;padding:0 12px" ${vd >= t ? 'disabled' : ''}>›</button></div>
    <div class="row sb"><h2>🥩 Proteína de ${dayName}</h2><span class="big">${Math.round(tot.prot)}<span class="small mute"> / ${tg} g</span></span></div>
    <div class="bar"><i style="width:${Math.min(100, (tot.prot / tg) * 100)}%"></i></div>
    <div class="row sb small b" style="margin-top:8px"><span>🔥 ${Math.round(tot.kcal)} / ${S.set.kcal} kcal</span><span class="mute">Hidratos ${Math.round(tot.carbs)} g · Grasas ${Math.round(tot.fat)} g</span></div>
    ${sugg ? `<p class="small b" style="margin:8px 0 0">💡 Te faltan ${left} g: ${esc(sugg)}</p>` : ''}
    ${rows.length ? `<ul class="lst">${rows.map((p) => `<li><button data-act="entry" data-id="${p.id}" class="row" style="flex:1;background:none;justify-content:flex-start;text-align:left;min-height:44px;padding:0;color:var(--ink);gap:8px"><span class="small mute" style="width:42px">${hhmm(p.at)}</span><span style="flex:1">${esc(p.name)} <span class="small mute">· ${esc(p.portion || f1(+p.qty) + ' ' + p.base)}</span></span><span class="small" style="text-align:right"><b>${f1(+p.prot)} g</b><br><span class="mute">${Math.round(+p.kcal)} kcal</span></span></button><button class="x" data-act="delLog" data-id="${p.id}" aria-label="Borrar" style="width:40px;min-height:40px;font-size:16px">🗑️</button></li>`).join('')}</ul><p class="small mute" style="margin:4px 0 0">Toca un apunte para cambiar la cantidad o repetirlo; 🗑️ para borrarlo.</p>` : `<p class="small mute" style="margin:10px 0 0">No hay nada apuntado ${vd === t ? 'hoy' : 'ese día'}.</p>`}
    <div class="small b mute" style="margin-top:12px">¿Cómo ha sido el día de comida? (opcional)</div><div class="chips">${SIZES.map(([k, l]) => `<button class="chip" data-act="size" data-k="${k}" aria-pressed="${size === k}">${l}</button>`).join('')}</div></section>
  <section class="card"><h2>🍽️ Apuntar</h2><input class="f" id="fq" type="search" placeholder="Buscar: leche, colacao, lentejas…" value="${esc(q)}" style="margin:0 0 8px" autocomplete="off">
    ${q ? '' : `<div class="seg">${[['recientes', 'Recientes'], ['producto', 'Mis productos'], ['alimento', 'Alimentos'], ['plato', 'Platos']].map(([k, l]) => `<button data-act="tab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>`}
    <div id="flist">${foodList()}</div>
    <div class="chips" style="margin-top:10px"><button class="chip" data-act="scan">▦ Código de barras</button><button class="chip" data-act="ocr">📸 Foto de la etiqueta</button><button class="chip" data-act="foodNew">✏️ A mano</button><button class="chip" data-act="gemini">✨ Pegar de Gemini</button><button class="chip" data-act="quick">⚡ Solo proteína</button></div>
    <input type="file" id="camScan" accept="image/*" capture="environment" hidden><input type="file" id="camOcr" accept="image/*" capture="environment" hidden></section>
  <section class="card"><div class="row sb"><h2>⚖️ Peso</h2><button class="btn2" data-act="weight">Apuntar</button></div>
    ${last ? `<p style="margin:6px 0 0"><span class="big">${f1(+last.kg)} kg</span> <span class="small mute">el ${fdate(last.at)} a las ${hhmm(last.at)}</span></p>` : '<p class="mute">Aún no hay datos.</p>'}
    ${wkAvg ? `<p class="small b">Media de esta semana: ${f1(wkAvg)} kg</p>` : ''}<p class="small mute" style="margin:0">Pésate lunes, miércoles y viernes al llegar al gym, antes de entrenar. La fecha y la hora se guardan solas.</p></section>
  <section class="card"><h2>🏋️ Gimnasio de hoy</h2><div class="chips">${MUSCLES.map((x) => `<button class="chip" data-act="muscle" data-v="${x}" aria-pressed="${types.includes(x)}">${x}</button>`).join('')}</div>
    <p class="small mute" style="margin:8px 0 0">Es lo mismo que en Pétalo: lo marcas aquí o allí. Los km de bici siguen en Pétalo.</p>
    <div class="small b mute" style="margin-top:12px">Además</div><div class="chips">${MOVES.map(([k, e, l]) => `<button class="chip" data-act="move" data-k="${k}" aria-pressed="${mv.some((m) => m.kind === k)}">${e} ${l}</button>`).join('')}</div></section>
  </div>`;
}
function suggest(left) {
  const opts = S.foods.map((f) => { const p = (f.portions || [])[0]; return p ? { f, p, g: (+f.prot * p.a) / 100 } : null; }).filter((x) => x && x.g >= 10 && +x.f.prot >= 10).sort((a, b) => b.f.uses - a.f.uses || b.g - a.g);
  const pick = []; let r = left;
  for (const o of opts) { if (r <= 5 || pick.length >= 2) break; if (o.g <= r + 8) { pick.push(o); r -= o.g; } }
  return pick.length ? pick.map((o) => `${o.p.n.toLowerCase()} de ${o.f.name.toLowerCase()} (${Math.round(o.g)} g)`).join(' + ') : 'un batido o una lata de atún';
}
async function saveLog(f, qty, portion) {
  const c = calc(f, qty);
  await run(async () => {
    ok(await sb.from('activo_log').insert({ day: ds(today()), food_id: f.id, name: f.name, qty, base: f.base, portion, ...c }));
    ok(await sb.from('activo_foods').update({ uses: (f.uses || 0) + 1 }).eq('id', f.id));
  }, `+${f1(c.prot)} g de proteína 💪`);
}
function logSheet(f, preset) {
  const ps = f.portions || [];
  let por = preset ? null : ps[0] || null, mult = 1, qty = preset ? +preset.qty : por ? por.a : 100;
  const label = () => (por ? `${mult === 1 ? '' : f1(mult) + ' × '}${por.n.toLowerCase()} (${f1(qty)} ${f.base})` : `${f1(qty)} ${f.base}`);
  const upd = (m) => { const c = calc(f, qty); m.querySelector('#res').innerHTML = `<span class="big">${f1(c.prot)} g</span> <span class="b">de proteína</span><div class="small mute">${c.kcal} kcal · hidratos ${f1(c.carbs)} g · grasas ${f1(c.fat)} g</div>`; m.querySelector('#qq').value = f1(qty).replace('.', ','); m.querySelectorAll('#ps button').forEach((x) => x.setAttribute('aria-pressed', por && x.dataset.i == ps.indexOf(por))); m.querySelectorAll('#mu button').forEach((x) => x.setAttribute('aria-pressed', por && +x.dataset.v === mult)); };
  modal(`<h2>${esc(f.emoji)} ${esc(f.name)}</h2>${f.brand ? `<p class="small mute" style="margin-top:-6px">${esc(f.brand)}</p>` : ''}
    ${ps.length ? `<div class="small b mute">Ración</div><div class="chips" id="ps">${ps.map((p, i) => `<button class="chip" data-i="${i}">${esc(p.n)} · ${f1(p.a)} ${f.base}</button>`).join('')}</div>
    <div class="small b mute" style="margin-top:8px">¿Cuántas?</div><div class="chips" id="mu">${[0.5, 1, 1.5, 2, 3].map((v) => `<button class="chip" data-v="${v}">${f1(v)}</button>`).join('')}</div>` : ''}
    <label class="f-l">O la cantidad exacta (${f.base})</label><input class="f" id="qq" inputmode="decimal">
    <div id="res" style="margin-top:10px"></div>
    <div class="foot"><button class="btn2" id="ed">Editar</button><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Apuntar</button></div>`, (m) => {
    upd(m);
    m.querySelectorAll('#ps button').forEach((x) => (x.onclick = () => { por = ps[+x.dataset.i]; qty = por.a * mult; upd(m); }));
    m.querySelectorAll('#mu button').forEach((x) => (x.onclick = () => { if (!por) por = ps[0]; mult = +x.dataset.v; qty = por.a * mult; upd(m); }));
    m.querySelector('#qq').oninput = (e) => { const v = num(e.target.value); if (v > 0) { qty = v; por = null; mult = 1; const c = calc(f, qty); m.querySelector('#res').innerHTML = `<span class="big">${f1(c.prot)} g</span> <span class="b">de proteína</span><div class="small mute">${c.kcal} kcal · hidratos ${f1(c.carbs)} g · grasas ${f1(c.fat)} g</div>`; m.querySelectorAll('#ps button,#mu button').forEach((x) => x.setAttribute('aria-pressed', false)); } };
    m.querySelector('#cx').onclick = closeModal; m.querySelector('#ed').onclick = () => foodSheet(f);
    m.querySelector('#ok').onclick = () => { closeModal(); saveLog(f, qty, label()); };
  });
}
function foodSheet(f, pre = {}) {
  const e = { name: '', brand: '', emoji: '🍽️', kind: 'alimento', base: 'g', portions: [], ...(f || {}), ...pre };
  let portions = (e.portions || []).map((p) => ({ ...p }));
  const prow = () => portions.map((p, i) => `<div class="row" style="gap:6px;margin-bottom:6px"><input class="f" data-pn="${i}" value="${esc(p.n)}" placeholder="Taza" style="flex:2;margin:0"><input class="f" data-pa="${i}" value="${p.a}" inputmode="decimal" placeholder="250" style="flex:1;margin:0"><button class="x" data-pdel="${i}" aria-label="Quitar">✕</button></div>`).join('');
  modal(`<h2>${f ? '✏️ Editar' : '➕ Nuevo alimento o plato'}</h2>${pre._note ? `<p class="small alert" style="margin:0 0 8px">${esc(pre._note)}</p>` : ''}
    <label class="f-l">Nombre</label><input class="f" id="nm" value="${esc(e.name)}" placeholder="Leche semidesnatada">
    <div class="row" style="gap:8px"><div style="flex:2"><label class="f-l">Marca (opcional)</label><input class="f" id="br" value="${esc(e.brand || '')}"></div><div style="flex:1"><label class="f-l">Emoji</label><input class="f" id="em" value="${esc(e.emoji)}"></div></div>
    <div class="seg" id="kd" style="margin-top:10px">${[['producto', 'Producto'], ['alimento', 'Alimento'], ['plato', 'Plato']].map(([k, l]) => `<button data-k="${k}" aria-pressed="${e.kind === k}">${l}</button>`).join('')}</div>
    <div class="seg" id="bs">${[['g', 'Sólido (por 100 g)'], ['ml', 'Líquido (por 100 ml)']].map(([k, l]) => `<button data-k="${k}" aria-pressed="${e.base === k}">${l}</button>`).join('')}</div>
    <div class="small b mute" style="margin-top:6px">Información nutricional por 100</div>
    ${NUT.map(([k, l, u]) => `<div class="row" style="gap:8px;margin:4px 0"><label for="n_${k}" class="small" style="flex:1;${l.startsWith('  ') ? 'padding-left:14px' : 'font-weight:800'}">${l.trim()}</label><input class="f" id="n_${k}" inputmode="decimal" value="${e[k] ?? ''}" style="width:96px;margin:0"><span class="small mute" style="width:30px">${u}</span></div>`).join('')}
    <div class="small b mute" style="margin-top:10px">Raciones (nombre y cantidad)</div><div id="pr">${prow()}</div><button class="btn2" id="padd">➕ Añadir ración</button>
    <div class="foot">${f ? '<button class="danger" id="del">Borrar</button>' : ''}<button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Guardar</button></div>`, (m) => {
    let kind = e.kind, base = e.base;
    const sync = () => { m.querySelectorAll('[data-pn]').forEach((x) => (portions[+x.dataset.pn].n = x.value)); m.querySelectorAll('[data-pa]').forEach((x) => (portions[+x.dataset.pa].a = num(x.value))); };
    const bindP = () => m.querySelectorAll('[data-pdel]').forEach((x) => (x.onclick = () => { sync(); portions.splice(+x.dataset.pdel, 1); m.querySelector('#pr').innerHTML = prow(); bindP(); }));
    bindP();
    m.querySelector('#padd').onclick = () => { sync(); portions.push({ n: '', a: '' }); m.querySelector('#pr').innerHTML = prow(); bindP(); };
    m.querySelectorAll('#kd button').forEach((x) => (x.onclick = () => { kind = x.dataset.k; m.querySelectorAll('#kd button').forEach((y) => y.setAttribute('aria-pressed', y === x)); }));
    m.querySelectorAll('#bs button').forEach((x) => (x.onclick = () => { base = x.dataset.k; m.querySelectorAll('#bs button').forEach((y) => y.setAttribute('aria-pressed', y === x)); }));
    m.querySelector('#cx').onclick = closeModal;
    if (f) m.querySelector('#del').onclick = () => { if (!confirm(`¿Borrar «${f.name}» de tu base de datos? Lo que ya apuntaste se queda.`)) return; closeModal(); run(() => sb.from('activo_foods').delete().eq('id', f.id).then(ok), 'Borrado'); };
    m.querySelector('#ok').onclick = () => {
      sync();
      const name = m.querySelector('#nm').value.trim(); if (!name) return toast('Ponle nombre');
      const row = { name, brand: m.querySelector('#br').value.trim() || null, emoji: m.querySelector('#em').value || '🍽️', kind, base, portions: portions.filter((p) => p.n && p.a > 0), barcode: e.barcode || null };
      for (const [k] of NUT) { const v = num(m.querySelector('#n_' + k).value); row[k] = v ?? (['kcal', 'prot', 'carbs', 'fat'].includes(k) ? 0 : null); }
      closeModal();
      if (!f && kind === 'producto') { tab = 'producto'; q = ''; }
      run(async () => { if (f && f.id) ok(await sb.from('activo_foods').update(row).eq('id', f.id)); else ok(await sb.from('activo_foods').insert(row)); }, f ? 'Guardado' : kind === 'producto' ? 'Añadido a Mis productos 📦 (no se ha apuntado como comido)' : 'Añadido a tu base de datos');
    };
  });
}

function entrySheet(l) {
  const f = S.foods.find((y) => y.id === l.food_id); let qty = +l.qty;
  const show = (m) => { const c = f ? calc(f, qty) : { prot: +l.prot, kcal: +l.kcal, carbs: +l.carbs, fat: +l.fat }; m.querySelector('#res').innerHTML = `<span class="big">${f1(c.prot)} g</span> <span class="b">de proteína</span><div class="small mute">${Math.round(c.kcal)} kcal · hidratos ${f1(c.carbs)} g · grasas ${f1(c.fat)} g</div>`; };
  modal(`<h2>${esc(l.name)}</h2><p class="small mute" style="margin-top:-6px">Apuntado el ${fdate(l.at)} a las ${hhmm(l.at)} · ${esc(l.portion || '')}</p>
    ${f ? `<label class="f-l">Cantidad (${f.base})</label><input class="f" id="qq" inputmode="decimal" value="${f1(qty).replace('.', ',')}">` : ''}
    <div id="res" style="margin-top:10px"></div>
    <div class="foot"><button class="danger" id="del">🗑️ Borrar</button>${f ? '<button class="btn2" id="rep">↻ Repetir ahora</button><button class="btn" id="ok">Guardar</button>' : '<button class="btn2" id="cx">Cerrar</button>'}</div>`, (m) => {
    show(m);
    if (f) m.querySelector('#qq').oninput = (e) => { const v = num(e.target.value); if (v > 0) { qty = v; show(m); } };
    m.querySelector('#del').onclick = () => { if (!confirm(`¿Borrar «${l.name}» de lo que has comido?`)) return; closeModal(); run(() => sb.from('activo_log').delete().eq('id', l.id).then(ok), 'Borrado'); };
    if (!f) { m.querySelector('#cx').onclick = closeModal; return; }
    m.querySelector('#rep').onclick = () => { closeModal(); logSheet(f, { qty }); };
    m.querySelector('#ok').onclick = () => { const c = calc(f, qty); closeModal(); run(() => sb.from('activo_log').update({ qty, portion: `${f1(qty)} ${f.base}`, ...c }).eq('id', l.id).then(ok), 'Cambiado'); };
  });
}

/* ---- leer etiquetas: código de barras (Open Food Facts) o foto (OCR) ---- */
const loadOcr = () => window.Tesseract ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
const eanOk = (c) => { if (!/^\d{8}$|^\d{12,13}$/.test(c)) return false; const d = c.padStart(13, '0').split('').map(Number); const s = d.slice(0, 12).reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0); return (10 - (s % 10)) % 10 === d[12]; };
function findEan(text) {
  const lines = text.split('\n').map((l) => l.replace(/\D/g, '')).filter(Boolean), all = [...lines, lines.join('')];
  for (const l of all) for (const n of [13, 12, 8]) for (let i = 0; i + n <= l.length; i++) { const c = l.slice(i, i + n); if (eanOk(c)) return c; }
  return lines.sort((a, b) => b.length - a.length)[0] || '';
}
async function fromBarcode(file) {
  toast('Leyendo los números del código…');
  let code = '';
  if ('BarcodeDetector' in window) { try { const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); const r = await det.detect(await createImageBitmap(file)); code = r[0]?.rawValue || ''; } catch {} }
  if (!code) { try { await loadOcr(); const w = await window.Tesseract.createWorker('eng'); await w.setParameters({ tessedit_char_whitelist: '0123456789 ' }); const { data } = await w.recognize(file); await w.terminate(); code = findEan(data.text || ''); } catch {} }
  modal(`<h2>▦ Código del producto</h2><p class="small mute">${code ? (eanOk(code) ? 'He leído este código. Compruébalo con el del envase.' : 'He leído esto, pero no parece completo. Corrígelo mirando los números de debajo de las barras.') : 'No he podido leerlo. Escribe los números de debajo de las barras.'}</p>
    <input class="f" id="cd" inputmode="numeric" value="${esc(code)}" placeholder="8410000000000" style="font-size:22px;letter-spacing:2px">
    <div class="foot"><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Buscar</button></div>`, (m) => {
    m.querySelector('#cx').onclick = closeModal;
    m.querySelector('#ok').onclick = () => { const c = m.querySelector('#cd').value.replace(/\D/g, ''); if (c.length < 8) return toast('Faltan números'); closeModal(); lookup(c); };
  });
}
async function lookup(code) {
  const mine = S.foods.find((x) => x.barcode === code); if (mine) { toast('Ya lo tienes en Mis productos'); tab = 'producto'; q = ''; return render(); }
  toast('Buscando el producto…');
  try {
    const j = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_es,brands,nutriments,quantity,serving_size,serving_quantity`).then((r) => r.json());
    if (j.status !== 1 || !j.product) throw new Error('no está');
    const p = j.product, n = p.nutriments || {}, g = (k) => (n[k + '_100g'] != null ? Math.round(+n[k + '_100g'] * 10) / 10 : null);
    const liquid = /\b(ml|cl|l)\b/i.test(p.quantity || '') ;
    const pre = { kind: 'producto', name: p.product_name_es || p.product_name || 'Producto', brand: (p.brands || '').split(',')[0] || null, barcode: code, base: liquid ? 'ml' : 'g', kcal: g('energy-kcal'), prot: g('proteins'), carbs: g('carbohydrates'), sugar: g('sugars'), fat: g('fat'), satfat: g('saturated-fat'), fiber: g('fiber'), salt: g('salt'), portions: p.serving_quantity ? [{ n: 'Ración', a: +p.serving_quantity }] : [], _note: 'Datos de Open Food Facts. Revísalos con la etiqueta antes de guardar.' };
    foodSheet(null, pre);
  } catch { foodSheet(null, { kind: 'producto', barcode: code, _note: 'No he encontrado este código en Open Food Facts. Prueba con «Foto de la etiqueta» o rellénalo a mano.' }); }
}
async function fromLabel(file) {
  toast('Leyendo la etiqueta… (tarda unos segundos)');
  try {
    if (!window.Tesseract) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    const { data } = await window.Tesseract.recognize(file, 'spa');
    const pre = { kind: 'producto', ...parseLabel(data.text || '') };
    const found = Object.keys(pre).filter((k) => pre[k] != null).length;
    pre._note = found ? `He leído ${found} de 8 valores. Revisa que coincidan con la etiqueta y completa lo que falte.` : 'No he podido leer los valores. Rellénalos a mano (prueba otra foto más cerca y recta).';
    foodSheet(null, pre);
  } catch { foodSheet(null, { kind: 'producto', _note: 'No se ha podido leer la foto. Rellénalo a mano.' }); }
}
function parseLabel(text) {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const val = (l) => { const m = l.replace(/(\d),(\d)/g, '$1.$2').match(/(\d+(?:\.\d+)?)\s*(?:g|kcal)?/); return m ? +m[1] : null; };
  const out = {}, rules = [['satfat', /saturad/], ['sugar', /azucar/], ['fat', /grasa|lipid/], ['carbs', /hidratos|carbohidr/], ['fiber', /fibra/], ['prot', /protein/], ['salt', /\bsal\b|sodio/]];
  for (const l of lines) {
    if (/kcal/.test(l) && out.kcal == null) { const m = l.replace(/(\d),(\d)/g, '$1.$2').match(/(\d+(?:\.\d+)?)\s*kcal/); if (m) out.kcal = +m[1]; continue; }
    for (const [k, re] of rules) if (re.test(l) && out[k] == null) { const v = val(l.replace(/^[^\d]*/, '')); if (v != null) out[k] = v; break; }
  }
  if (/ml\b|100\s?ml/.test(text.toLowerCase())) out.base = 'ml';
  return out;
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
    const days = [...new Set(S.log.filter((x) => dsN(x.day) >= m && dsN(x.day) < m + 7).map((x) => x.day))].map((d) => protOn(dsN(d)));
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
  <section class="card"><h2>🗂️ Tu base de datos (${S.foods.length})</h2><p class="small mute">Toca uno para editar su etiqueta o sus raciones.</p><ul class="lst">${[...S.foods].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)).map((f) => `<li><button data-act="foodEdit" data-id="${f.id}" style="flex:1;background:none;justify-content:flex-start;text-align:left;min-height:40px;padding:0;color:var(--ink)">${esc(f.emoji)} ${esc(f.name)}${f.kind === 'plato' ? ' <span class="small mute">· plato</span>' : ''}</button><span class="small mute">${f1(+f.prot)} g/100 ${f.base}</span><button class="x" data-act="foodDel" data-id="${f.id}" aria-label="Borrar ${esc(f.name)}" style="width:40px;min-height:40px;font-size:16px">🗑️</button></li>`).join('')}</ul><button class="btn2" data-act="foodNew" style="margin-top:8px">➕ Nuevo alimento o plato</button></section>
  <section class="card"><h2>✨ Gemini</h2><p class="small mute">Copia estas instrucciones y pégalas en Gemini (mejor como un Gem, para no repetirlas). Después le mandas la foto o la descripción y pegas su respuesta con «✨ Pegar de Gemini».</p><button class="btn2" data-act="gemCopy">Copiar instrucciones</button></section>
  <section class="card"><h2>👤 Cuenta</h2><p class="small mute">Solo tú puedes ver estos datos: el servidor no deja leerlos a ninguna otra cuenta.</p><button class="btn2" data-act="logout">Cerrar sesión</button></section></div>`;
}

/* ---------------- eventos ---------------- */
function onClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, id = b.dataset.id;
  if (a === 'log') return logSheet(S.foods.find((y) => y.id === id));
  if (a === 'relog') { const l = S.log.find((y) => y.id === id), f = S.foods.find((y) => y.id === l?.food_id); if (f) return logSheet(f, l); return toast('Ese alimento ya no está en tu base de datos'); }
  if (a === 'delLog') { const l = S.log.find((y) => y.id === id); if (!l || !confirm(`¿Borrar «${l.name}» de lo que has comido?`)) return; return run(() => sb.from('activo_log').delete().eq('id', id).then(ok), 'Borrado'); }
  if (a === 'entry') return entrySheet(S.log.find((y) => y.id === id));
  if (a === 'dprev') { vday = (vday ?? today()) - 1; return render(); }
  if (a === 'dnext') { vday = Math.min(today(), (vday ?? today()) + 1); if (vday === today()) vday = null; return render(); }
  if (a === 'tab') { tab = b.dataset.k; return render(); }
  if (a === 'foodNew') return foodSheet();
  if (a === 'gemini') return geminiSheet();
  if (a === 'gemCopy') return navigator.clipboard.writeText(GEMINI).then(() => toast('Instrucciones copiadas: pégalas en Gemini'), () => toast('No se ha podido copiar'));
  if (a === 'foodDel') { const f = S.foods.find((y) => y.id === id); if (!f || !confirm(`¿Borrar «${f.name}» de tu base de datos? Lo que ya apuntaste se queda.`)) return; return run(() => sb.from('activo_foods').delete().eq('id', id).then(ok), 'Borrado'); }
  if (a === 'foodEdit') return foodSheet(S.foods.find((y) => y.id === id));
  if (a === 'scan') return $('#camScan').click();
  if (a === 'ocr') return $('#camOcr').click();
  if (a === 'quick') return modal(`<h2>⚡ Solo proteína</h2><p class="small mute">Para algo que no está en tu base de datos y no quieres guardar.</p><label class="f-l">Qué es</label><input class="f" id="lb" placeholder="Menú de la cafetería"><label class="f-l">Proteína aproximada (g)</label><input class="f" id="g" inputmode="decimal"><label class="f-l">Calorías aproximadas (opcional)</label><input class="f" id="k" inputmode="numeric"><div class="foot"><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Apuntar</button></div>`, (m) => { m.querySelector('#cx').onclick = closeModal; m.querySelector('#ok').onclick = () => { const g = num(m.querySelector('#g').value); if (!(g >= 0)) return toast('Escribe los gramos'); const lb = m.querySelector('#lb').value.trim() || 'Otro', k = num(m.querySelector('#k').value) || 0; closeModal(); run(() => sb.from('activo_log').insert({ day: ds(today()), name: lb, qty: 1, base: 'g', portion: 'aproximado', prot: g, kcal: k }).then(ok), `+${f1(g)} g 💪`); }; });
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
document.addEventListener('input', (e) => { if (e.target.id === 'fq') { q = e.target.value; $('#flist').innerHTML = foodList(); const sg = e.target.nextElementSibling; if (sg && sg.classList.contains('seg')) sg.hidden = !!q; } });
function onChange(e) {
  const t = e.target;
  if (t.id === 'camScan' && t.files[0]) { const f = t.files[0]; t.value = ''; return fromBarcode(f); }
  if (t.id === 'camOcr' && t.files[0]) { const f = t.files[0]; t.value = ''; return fromLabel(f); }
  if (t.dataset.set) { const v = Math.round(num(t.value)); if (!(v > 0)) return toast('Escribe un número'); run(() => sb.from('activo_settings').update({ [t.dataset.set]: v, updated_at: new Date().toISOString() }).eq('user_id', user.id).then(ok), 'Guardado'); }
}

/* ---------------- utilidades de interfaz ---------------- */
function modal(html, after) { const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.onclick = (e) => { if (e.target === m) closeModal(); }; if (after) after(m); }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
let toastT; function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
