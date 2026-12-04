// Dúo · Juegos: por turnos entre los dos (tres en raya, 4 en raya, puntos y cajas) y minijuegos con récords.
let C; // contexto que pasa app.js
export function initJuegos(ctx) { C = ctx; }

export const KINDS = { ttt: ['Tres en raya', '⭕', 'El clásico: tres en línea'], c4: ['4 en raya', '🔴', 'Deja caer fichas y haz cuatro en línea'], dots: ['Puntos y cajas', '🟦', 'Cierra cuadrados; si cierras uno, repites'] };
export const MINIS = {
  memoria: ['Memoria', '🧠', 'Encuentra todas las parejas lo más rápido posible', 's', 'lo'],
  reflejos: ['Reflejos', '⚡', 'Toca en cuanto se ponga verde (media de 5 intentos)', 'ms', 'lo'],
  corazones: ['Atrapa corazones', '💗', 'Toca todos los corazones que puedas en 20 segundos', 'corazones', 'hi'],
};
const esc = (s) => C.esc(s);
const me = () => C.me(), partner = () => C.partner();
const pnum = (g) => (g.p1 === me().id ? 1 : 2);
const pid = (g, n) => (n === 1 ? g.p1 : g.p2);
const myTurn = (g) => g.status === 'playing' && g.turn === me().id;
export const myTurns = () => (C ? C.S.games.filter((g) => myTurn(g)).length : 0);

/* ---------------- reglas ---------------- */
function newState(kind) {
  if (kind === 'ttt') return { b: Array(9).fill(0) };
  if (kind === 'c4') return { b: Array(42).fill(0) };
  return { h: Array(20).fill(0), v: Array(20).fill(0), o: Array(16).fill(0) };
}
const LINES3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
function moveTtt(st, i, p) {
  if (st.b[i]) return null; const b = st.b.slice(); b[i] = p;
  const line = LINES3.find((l) => l.every((k) => b[k] === p));
  return { st: { b, line: line || null }, done: !!line || b.every(Boolean), winner: line ? p : 0, again: false };
}
function moveC4(st, col, p) {
  let r = 5; while (r >= 0 && st.b[r * 7 + col]) r--; if (r < 0) return null;
  const b = st.b.slice(); b[r * 7 + col] = p;
  const at = (rr, cc) => (rr >= 0 && rr < 6 && cc >= 0 && cc < 7 ? b[rr * 7 + cc] : -1);
  let line = null;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [[r, col]];
    for (const s of [1, -1]) { let k = 1; while (at(r + dr * k * s, col + dc * k * s) === p) { cells.push([r + dr * k * s, col + dc * k * s]); k++; } }
    if (cells.length >= 4) { line = cells.map(([a, c]) => a * 7 + c); break; }
  }
  return { st: { b, line, last: r * 7 + col }, done: !!line || b.every(Boolean), winner: line ? p : 0, again: false };
}
function moveDots(st, type, i, p) {
  if (st[type][i]) return null;
  const h = st.h.slice(), v = st.v.slice(), o = st.o.slice(); (type === 'h' ? h : v)[i] = p;
  let closed = 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const k = r * 4 + c; if (!o[k] && h[r * 4 + c] && h[(r + 1) * 4 + c] && v[r * 5 + c] && v[r * 5 + c + 1]) { o[k] = p; closed++; } }
  const done = o.every(Boolean), s1 = o.filter((x) => x === 1).length, s2 = o.filter((x) => x === 2).length;
  return { st: { h, v, o, last: [type, i] }, done, winner: done ? (s1 > s2 ? 1 : s2 > s1 ? 2 : 0) : 0, again: closed > 0 };
}

async function play(g, res) {
  if (!res) return;
  const p = pnum(g), next = res.done ? null : res.again ? me().id : pid(g, 3 - p);
  const patch = { state: res.st, turn: next, status: res.done ? 'done' : 'playing', winner: res.done && res.winner ? pid(g, res.winner) : null, last_by: me().id, updated_at: new Date().toISOString() };
  const prev = { ...g }; Object.assign(g, patch); C.render();
  try { await C.api.update('games', { id: g.id }, patch); }
  catch (err) { Object.assign(g, prev); C.render(); C.toast('No se ha podido mover: ' + err.message); }
}

/* ---------------- vistas ---------------- */
const pColor = (g, n) => C.colorOf(pid(g, n));
const who = (id) => (id === me().id ? 'Tú' : C.nameOf(id));
function statusLine(g) {
  if (g.status === 'done') return g.winner ? (g.winner === me().id ? '🏆 ¡Has ganado!' : `${esc(C.nameOf(g.winner))} ha ganado`) : '🤝 Empate';
  return myTurn(g) ? '👉 Te toca' : `Le toca a ${esc(C.nameOf(g.turn))}`;
}
function boardTtt(g) {
  const st = g.state, can = myTurn(g);
  return `<div class="ttt">${st.b.map((x, i) => `<button class="${st.line && st.line.includes(i) ? 'win' : ''}" data-act="gMove" data-id="${esc(g.id)}" data-v="${i}" ${!can || x ? 'disabled' : ''} aria-label="Casilla ${i + 1}" style="color:${x ? pColor(g, x) : 'inherit'}">${x === 1 ? '✕' : x === 2 ? '◯' : ''}</button>`).join('')}</div>`;
}
function boardC4(g) {
  const st = g.state, can = myTurn(g);
  return `<div class="c4">${Array.from({ length: 7 }, (_, c) => `<button class="col" data-act="gMove" data-id="${esc(g.id)}" data-v="${c}" ${!can || st.b[c] ? 'disabled' : ''} aria-label="Columna ${c + 1}">${Array.from({ length: 6 }, (_, r) => { const k = r * 7 + c, x = st.b[k]; return `<i class="${st.line && st.line.includes(k) ? 'win' : ''}${st.last === k ? ' last' : ''}" style="${x ? 'background:' + pColor(g, x) : ''}"></i>`; }).join('')}</button>`).join('')}</div>`;
}
function boardDots(g) {
  const st = g.state, can = myTurn(g), P = (i) => 10 + i * 20;
  let s = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = st.o[r * 4 + c]; if (x) s += `<rect x="${P(c) + 1.5}" y="${P(r) + 1.5}" width="17" height="17" rx="3" fill="${pColor(g, x)}" opacity=".28"/><text x="${P(c) + 10}" y="${P(r) + 13.5}" text-anchor="middle" font-size="9" font-weight="900" fill="${pColor(g, x)}">${esc((C.nameOf(pid(g, x)) || '?')[0])}</text>`; }
  const edge = (type, i, x1, y1, x2, y2) => { const x = st[type][i], last = st.last && st.last[0] === type && st.last[1] === i;
    return `<g ${!x && can ? `data-act="gMove" data-id="${esc(g.id)}" data-v="${type}${i}" class="ed" role="button" tabindex="0" aria-label="Línea"` : ''}><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="9"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${x ? pColor(g, x) : 'var(--line)'}" stroke-width="${x ? (last ? 3.6 : 2.6) : 1.4}" stroke-linecap="round" ${x ? '' : 'stroke-dasharray="2 3"'}/></g>`; };
  for (let r = 0; r <= 4; r++) for (let c = 0; c < 4; c++) s += edge('h', r * 4 + c, P(c), P(r), P(c + 1), P(r));
  for (let r = 0; r < 4; r++) for (let c = 0; c <= 4; c++) s += edge('v', r * 5 + c, P(c), P(r), P(c), P(r + 1));
  for (let r = 0; r <= 4; r++) for (let c = 0; c <= 4; c++) s += `<circle cx="${P(c)}" cy="${P(r)}" r="1.9" fill="var(--ink)"/>`;
  return `<svg class="dots" viewBox="0 0 100 100" role="img" aria-label="Tablero de puntos y cajas">${s}</svg>`;
}
function vGame(g) {
  const [name, ico] = KINDS[g.kind], dotsScore = g.kind === 'dots' ? [1, 2].map((n) => g.state.o.filter((x) => x === n).length) : null;
  const players = [1, 2].map((n) => `<div class="gp${g.status === 'playing' && g.turn === pid(g, n) ? ' on' : ''}" style="--pc:${pColor(g, n)}"><b>${esc(who(pid(g, n)))}</b><span>${g.kind === 'ttt' ? (n === 1 ? '✕' : '◯') : g.kind === 'c4' ? '●' : dotsScore[n - 1] + ' cajas'}</span></div>`).join('<span class="vs">vs</span>');
  const board = g.kind === 'ttt' ? boardTtt(g) : g.kind === 'c4' ? boardC4(g) : boardDots(g);
  return `<div class="dayhead"><div><h1 style="margin:0">${ico} ${name}</h1></div><button class="btn2" data-act="gBack">‹ Juegos</button></div>
    <section class="card game"><div class="gplayers">${players}</div><p class="gstatus">${statusLine(g)}</p>${board}
      <div class="row" style="justify-content:center;margin-top:14px">${g.status === 'done' ? `<button class="btn" data-act="gNew" data-v="${g.kind}">Revancha</button>` : ''}${g.status === 'playing' && myTurn(g) ? '<button class="btn2" data-act="gResign" data-id="' + esc(g.id) + '">Rendirme</button>' : ''}<button class="btn2" data-act="gDel" data-id="${esc(g.id)}">Borrar partida</button></div></section>`;
}
const best = (game, uid) => { const [, , , , dir] = MINIS[game]; const l = C.S.game_scores.filter((s) => s.game === game && s.user_id === uid).map((s) => Number(s.score)); return l.length ? (dir === 'lo' ? Math.min(...l) : Math.max(...l)) : null; };
const fmtScore = (game, v) => (v == null ? '—' : game === 'memoria' ? `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 })} s` : game === 'reflejos' ? `${Math.round(v)} ms` : `${v}`);
export function vJuegos() {
  const ui = C.ui;
  if (ui.game) { const g = C.S.games.find((x) => x.id === ui.game); if (g) return vGame(g); ui.game = null; }
  const P = partner(), games = C.S.games.slice().sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  const active = games.filter((g) => g.status === 'playing').sort((a, b) => Number(myTurn(b)) - Number(myTurn(a)));
  const done = games.filter((g) => g.status === 'done');
  const wins = (uid, kind) => done.filter((g) => g.winner === uid && (!kind || g.kind === kind)).length;
  return `<h1>Juegos</h1>
    <section class="card"><div class="row" style="justify-content:space-between"><h2>Entre los dos</h2>${P ? `<span class="small b mute">Marcador: tú ${wins(me().id)} · ${wins(P.id)} ${esc(P.name)}</span>` : ''}</div>
      ${P ? `<div class="gkinds">${Object.entries(KINDS).map(([k, [n, ic, d]]) => `<button class="gkind" data-act="gNew" data-v="${k}"><span class="ic">${ic}</span><b>${n}</b><small>${d}</small><small class="b">Tú ${wins(me().id, k)} · ${wins(P.id, k)} ${esc(P.name)}</small></button>`).join('')}</div>` : '<p class="mute">Cuando tu pareja entre en Dúo podréis jugar.</p>'}
      ${active.length ? `<h3 style="margin:16px 0 6px;font-size:16px">Partidas en marcha</h3><div class="stack">${active.map((g) => `<button class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-act="gOpen" data-id="${esc(g.id)}"><span style="font-size:24px">${KINDS[g.kind][1]}</span><div class="tx" style="flex:1"><b>${KINDS[g.kind][0]}</b><div class="small b ${myTurn(g) ? '' : 'mute'}" style="${myTurn(g) ? 'color:var(--wine)' : ''}">${myTurn(g) ? '👉 Te toca' : 'Le toca a ' + esc(C.nameOf(g.turn))}</div></div></button>`).join('')}</div>` : ''}
      ${done.length ? `<details style="margin-top:12px"><summary class="small b mute">Últimas partidas</summary><div class="stack" style="margin-top:8px">${done.slice(0, 10).map((g) => `<button class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-act="gOpen" data-id="${esc(g.id)}"><span style="font-size:20px">${KINDS[g.kind][1]}</span><div class="tx" style="flex:1"><b>${KINDS[g.kind][0]}</b><div class="small mute b">${g.winner ? 'Ganó ' + esc(who(g.winner)) : 'Empate'}</div></div></button>`).join('')}</div></details>` : ''}
    </section>
    <section class="card" style="margin-top:14px"><h2>Minijuegos</h2><p class="small mute" style="margin:2px 0 10px">Para un rato. Se guarda el récord de cada uno.</p>
      <div class="gkinds">${Object.entries(MINIS).map(([k, [n, ic, d, , dir]]) => { const a = best(k, me().id), b = P ? best(k, P.id) : null, lead = a != null && b != null && a !== b ? ((dir === 'lo' ? a < b : a > b) ? 'tú' : esc(P.name)) : ''; return `<button class="gkind" data-act="gMini" data-v="${k}"><span class="ic">${ic}</span><b>${n}</b><small>${d}</small><small class="b">Tú: ${fmtScore(k, a)}${P ? ` · ${esc(P.name)}: ${fmtScore(k, b)}` : ''}${lead ? ` · 👑 ${lead}` : ''}</small></button>`; }).join('')}</div>
    </section>`;
}

/* ---------------- acciones ---------------- */
export const GAME_ACTIONS = {
  gNew: async (kind) => {
    const P = partner(); if (!P) return;
    const live = C.S.games.find((g) => g.kind === kind && g.status === 'playing');
    if (live) { C.ui.game = live.id; C.render(); return C.toast('Ya tenéis una partida en marcha'); }
    const turn = Math.random() < 0.5 ? me().id : P.id;
    try { const g = await C.api.insert('games', { kind, p1: me().id, p2: P.id, turn, state: newState(kind), status: 'playing', last_by: me().id }); C.S.games.push(g); C.ui.game = g.id; C.render(); C.toast(turn === me().id ? 'Empiezas tú' : `Empieza ${P.name}; le aviso`); }
    catch (err) { C.toast('No se ha podido crear: ' + err.message); }
  },
  gOpen: (id) => { C.ui.game = id; C.render(); window.scrollTo(0, 0); },
  gBack: () => { C.ui.game = null; C.render(); },
  gMove: (id, v) => {
    const g = C.S.games.find((x) => x.id === id); if (!g || !myTurn(g)) return;
    const p = pnum(g);
    if (g.kind === 'ttt') play(g, moveTtt(g.state, Number(v), p));
    else if (g.kind === 'c4') play(g, moveC4(g.state, Number(v), p));
    else play(g, moveDots(g.state, v[0], Number(v.slice(1)), p));
  },
  gResign: async (id) => {
    const g = C.S.games.find((x) => x.id === id); if (!g || !myTurn(g) || !confirm('¿Te rindes?')) return;
    play(g, { st: g.state, done: true, winner: 3 - pnum(g), again: false });
  },
  gDel: async (id) => {
    if (!confirm('¿Borrar esta partida?')) return;
    try { await C.api.remove('games', { id }); C.S.games = C.S.games.filter((g) => g.id !== id); C.ui.game = null; C.render(); } catch (err) { C.toast(err.message); }
  },
  gMini: (k) => (k === 'memoria' ? memoChoice() : openMini(k)),
};

/* ---------------- minijuegos ---------------- */
async function saveScore(game, score) {
  const prev = best(game, me().id), dir = MINIS[game][4], rec = prev == null || (dir === 'lo' ? score < prev : score > prev);
  try { C.S.game_scores.push(await C.api.insert('game_scores', { game, score })); } catch {}
  return rec;
}
function finish(game, score, extra = '') {
  saveScore(game, score).then((rec) => {
    const P = partner(), b = P ? best(game, P.id) : null;
    C.openModal(`<div style="text-align:center"><div style="font-size:54px">${rec ? '🏆' : MINIS[game][1]}</div><h2>${rec ? '¡Nuevo récord!' : '¡Hecho!'}</h2><p class="b" style="font-size:28px;margin:4px 0;color:var(--wine)">${fmtScore(game, score)}</p>${extra}
      ${b != null ? `<p class="small mute b">Récord de ${esc(P.name)}: ${fmtScore(game, b)}</p>` : ''}
      <div class="foot" style="justify-content:center"><button class="btn2" data-close>Salir</button><button class="btn" id="mAgain">Otra vez</button></div></div>`, () => { document.getElementById('mAgain').onclick = () => openMini(game); });
    C.render();
  });
}
let timers = [];
const clearT = () => { timers.forEach((t) => clearTimeout(t) || clearInterval(t)); timers = []; };
/* --- cartas propias de Memoria --- */
const memoPhotos = () => C.S.memo_cards.filter((m) => C.urls[m.path]);
function memoChoice() {
  const n = C.S.memo_cards.length;
  C.openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">🧠 Memoria</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div>
    <p class="small mute b" style="margin:8px 0 12px">¿Con qué cartas jugáis?</p>
    <div class="gkinds"><button class="gkind" id="mcE"><span class="ic">🍓</span><b>Con emojis</b><small>Las de siempre</small></button>
    <button class="gkind" id="mcP"><span class="ic">📸</span><b>Con nuestras fotos</b><small>${n ? `${n} ${n === 1 ? 'foto' : 'fotos'}${n < 8 ? ` · faltan ${8 - n} (se rellenan con emojis)` : ''}` : 'Aún no hay ninguna'}</small></button></div>
    <button class="btn2 btn-wide" id="mcM" style="margin-top:12px">🖼️ Nuestras cartas (añadir o quitar fotos)</button>`, () => {
    document.getElementById('mcE').onclick = () => openMini('memoria', 'emoji');
    document.getElementById('mcP').onclick = () => (n ? openMini('memoria', 'foto') : memoManager());
    document.getElementById('mcM').onclick = () => memoManager();
  });
}
function memoManager() {
  const list = C.S.memo_cards.slice().sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  C.openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">🖼️ Nuestras cartas</h2><button class="btn2 sq" id="mmBack" aria-label="Volver">‹</button></div>
    <p class="small mute b" style="margin:8px 0 10px">Las fotos que pongáis aquí salen en la Memoria de los dos. Se usan 8 por partida (si hay más, se eligen al azar).</p>
    <label class="btn btn-wide" style="display:flex;align-items:center;justify-content:center;cursor:pointer;min-height:48px;border-radius:999px">＋ Añadir fotos de la galería<input type="file" accept="image/*" multiple id="mmIn" hidden></label>
    <p class="small b" id="mmSt" style="margin:8px 0;min-height:18px"></p>
    <div class="memogrid">${list.map((m) => `<div class="mmc">${C.urls[m.path] ? `<img src="${esc(C.urls[m.path])}" alt="">` : ''}<button data-mdel="${esc(m.id)}" aria-label="Quitar">×</button><small>${esc(who(m.added_by))}</small></div>`).join('') || '<p class="small mute">Aún no hay ninguna.</p>'}</div>
    ${list.length ? `<button class="btn2 btn-wide" id="mmPlay" style="margin-top:12px">Jugar con estas fotos</button>` : ''}`, (m) => {
    document.getElementById('mmBack').onclick = () => memoChoice();
    const play = document.getElementById('mmPlay'); if (play) play.onclick = () => openMini('memoria', 'foto');
    m.querySelectorAll('[data-mdel]').forEach((b) => { b.onclick = async () => {
      if (!confirm('¿Quitar esta foto de las cartas?')) return;
      const c = C.S.memo_cards.find((x) => x.id === b.dataset.mdel); if (!c) return;
      try { await C.api.remove('memo_cards', { id: c.id }); C.api.removeFile(c.path).catch(() => {}); C.S.memo_cards = C.S.memo_cards.filter((x) => x.id !== c.id); memoManager(); } catch (err) { C.toast(err.message); }
    }; });
    document.getElementById('mmIn').onchange = async (e) => {
      const files = [...e.target.files].slice(0, 30), st = document.getElementById('mmSt'); let ok = 0;
      for (const [i, f] of files.entries()) {
        st.textContent = `Subiendo ${i + 1} de ${files.length}…`;
        try { const blob = await C.compress(f); const path = await C.api.upload(`moments/memo/${C.rnd()}.jpg`, blob); C.S.memo_cards.push(await C.api.insert('memo_cards', { path, added_by: me().id })); ok++; } catch (err) { C.toast('Una foto no se ha podido subir: ' + err.message); }
      }
      await C.loadUrls(); C.toast(`${ok} ${ok === 1 ? 'foto añadida' : 'fotos añadidas'}`); memoManager();
    };
  });
}

function openMini(game, mode) {
  clearT();
  const [n, ic] = MINIS[game];
  C.openModal(`<div class="minig"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">${ic} ${n}</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div><div id="mBox"></div></div>`, () => {
    const box = document.getElementById('mBox');
    const obs = new MutationObserver(() => { if (!document.body.contains(box)) { clearT(); obs.disconnect(); } }); obs.observe(document.body, { childList: true, subtree: true });
    if (game === 'memoria') memoria(box, mode); else if (game === 'reflejos') reflejos(box); else corazones(box);
  });
}
function memoria(box, mode) {
  let E = ['🍓', '🌸', '🐱', '🎈', '🍕', '⭐', '🌙', '🦋'];
  if (mode === 'foto') { const ph = memoPhotos().sort(() => Math.random() - 0.5).slice(0, 8).map((m) => 'img:' + C.urls[m.path]); E = [...ph, ...E.sort(() => Math.random() - 0.5)].slice(0, 8); }
  const cards = [...E, ...E].sort(() => Math.random() - 0.5);
  const face = (e) => (e.startsWith('img:') ? `<img src="${esc(e.slice(4))}" alt="" draggable="false">` : e);
  let open = [], found = 0, t0 = 0, moves = 0, lock = false;
  box.innerHTML = `<p class="small mute b" id="mInfo" style="margin:8px 0">Toca una carta para empezar</p><div class="memo">${cards.map((e, i) => `<button data-i="${i}" aria-label="Carta"><span class="${e.startsWith('img:') ? 'pic' : ''}">${face(e)}</span></button>`).join('')}</div>`;
  const info = box.querySelector('#mInfo');
  box.querySelector('.memo').onclick = (ev) => {
    const b = ev.target.closest('button'); if (!b || lock || b.classList.contains('up')) return;
    if (!t0) { t0 = performance.now(); timers.push(setInterval(() => { info.textContent = `${((performance.now() - t0) / 1000).toFixed(1)} s · ${moves} jugadas`; }, 100)); }
    b.classList.add('up'); open.push(b);
    if (open.length === 2) {
      moves++; const [a, c] = open; open = [];
      if (cards[a.dataset.i] === cards[c.dataset.i]) { a.classList.add('ok'); c.classList.add('ok'); found++; if (found === 8) { const s = Math.round((performance.now() - t0) / 100) / 10; clearT(); finish('memoria', s, `<p class="small mute b">${moves} jugadas</p>`); } }
      else { lock = true; timers.push(setTimeout(() => { a.classList.remove('up'); c.classList.remove('up'); lock = false; }, 650)); }
    }
  };
}
function reflejos(box) {
  const times = []; let state = 'idle', t0 = 0;
  box.innerHTML = `<button class="react" id="rB"><b>Toca para empezar</b><small>5 intentos</small></button>`;
  const b = box.querySelector('#rB'), set = (cls, big, small) => { b.className = 'react ' + cls; b.innerHTML = `<b>${big}</b><small>${small}</small>`; };
  const wait = () => { state = 'wait'; set('wait', 'Espera…', `Intento ${times.length + 1} de 5`); timers.push(setTimeout(() => { state = 'go'; t0 = performance.now(); set('go', '¡YA!', 'Toca'); }, 1200 + Math.random() * 2500)); };
  b.onpointerdown = () => {
    if (state === 'idle') return wait();
    if (state === 'wait') { clearT(); state = 'early'; set('early', '¡Demasiado pronto!', 'Toca para repetir este intento'); return; }
    if (state === 'early') return wait();
    if (state === 'go') {
      const ms = Math.round(performance.now() - t0); times.push(ms);
      if (times.length >= 5) { state = 'end'; const avg = Math.round(times.reduce((x, y) => x + y, 0) / times.length); finish('reflejos', avg, `<p class="small mute b">${times.join(' · ')} ms</p>`); return; }
      state = 'shown'; set('shown', `${ms} ms`, 'Toca para el siguiente');
      return;
    }
    if (state === 'shown') wait();
  };
}
function corazones(box) {
  let n = 0, left = 20, on = false;
  box.innerHTML = `<p class="small mute b" id="hInfo" style="margin:8px 0">Toca el corazón para empezar</p><div class="hearts" id="hA"><button id="hH" aria-label="Corazón">💗</button></div>`;
  const area = box.querySelector('#hA'), h = box.querySelector('#hH'), info = box.querySelector('#hInfo');
  const jump = () => { h.style.left = (6 + Math.random() * 78) + '%'; h.style.top = (6 + Math.random() * 78) + '%'; h.textContent = ['💗', '💖', '💕', '❤️', '💘'][Math.floor(Math.random() * 5)]; };
  let mover;
  h.onpointerdown = (e) => {
    e.preventDefault();
    if (!on) {
      on = true; info.textContent = `20 s · 0`;
      timers.push(setInterval(() => { left--; info.textContent = `${left} s · ${n}`; if (left <= 0) { clearT(); on = false; h.disabled = true; finish('corazones', n); } }, 1000));
      mover = setInterval(jump, 900); timers.push(mover);
    } else { n++; info.textContent = `${left} s · ${n}`; clearInterval(mover); mover = setInterval(jump, Math.max(450, 900 - n * 12)); timers.push(mover); }
    jump();
  };
  area.onpointerdown = (e) => { if (e.target === area && on) { area.classList.remove('miss'); void area.offsetWidth; area.classList.add('miss'); } };
}
export const _rules = { moveTtt, moveC4, moveDots, newState };
