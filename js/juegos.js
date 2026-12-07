// Dúo · Juegos: por turnos entre los dos o contra la máquina (tres en raya, 4 en raya, puntos y cajas),
// minijuegos con récords y una clasificación para picarse.
let C; // contexto que pasa app.js
export function initJuegos(ctx) { C = ctx; }

export const KINDS = { ttt: ['Tres en raya', '⭕', 'El clásico: tres en línea'], c4: ['4 en raya', '🔴', 'Deja caer fichas y haz cuatro en línea'], dots: ['Puntos y cajas', '🟦', 'Cierra cuadrados; si cierras uno, repites'] };
// [nombre, emoji, explicación, unidad, gana (lo = menos, hi = más)]
export const MINIS = {
  memoria: ['Memoria', '🧠', 'Encuentra las parejas de vuestras fotos lo más rápido posible', 's', 'lo'],
  reflejos: ['Reflejos', '⚡', 'Toca en cuanto se ponga verde (media de 5 intentos)', 'ms', 'lo'],
  corazones: ['Atrapa corazones', '💗', 'Toca todos los corazones que puedas en 20 segundos', 'corazones', 'hi'],
  simon: ['Simón', '🎵', 'Repite la secuencia de colores; cada ronda es una más larga', 'rondas', 'hi'],
  calculo: ['Cálculo rápido', '➗', 'Resuelve todas las cuentas que puedas en 30 segundos', 'aciertos', 'hi'],
  orden: ['Del 1 al 25', '🔢', 'Toca los números en orden lo más rápido posible', 's', 'lo'],
};
const LEVELS = [['Fácil', '🙂'], ['Medio', '😼'], ['Difícil', '🤖']];
const BOT = 'bot';
const esc = (s) => C.esc(s);
const me = () => C.me(), partner = () => C.partner();
let local = null; // partida contra la máquina (no se guarda en la base de datos)
const nm = (id) => (id === BOT ? `Máquina (${LEVELS[(local && local.level) || 0][0].toLowerCase()})` : C.nameOf(id));
const col = (id) => (id === BOT ? '#6b7280' : C.colorOf(id));
const pnum = (g) => (g.p1 === me().id ? 1 : 2);
const pid = (g, n) => (n === 1 ? g.p1 : g.p2);
const myTurn = (g) => g.status === 'playing' && g.turn === me().id;
export const myTurns = () => (C ? C.S.games.filter((g) => myTurn(g)).length : 0);
const who = (id) => (id === me().id ? 'Tú' : nm(id));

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
const c4Row = (b, col) => { let r = 5; while (r >= 0 && b[r * 7 + col]) r--; return r; };
function c4Line(b, r, col, p) {
  const at = (rr, cc) => (rr >= 0 && rr < 6 && cc >= 0 && cc < 7 ? b[rr * 7 + cc] : -1);
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [[r, col]];
    for (const s of [1, -1]) { let k = 1; while (at(r + dr * k * s, col + dc * k * s) === p) { cells.push([r + dr * k * s, col + dc * k * s]); k++; } }
    if (cells.length >= 4) return cells.map(([a, c]) => a * 7 + c);
  }
  return null;
}
function moveC4(st, col, p) {
  const r = c4Row(st.b, col); if (r < 0) return null;
  const b = st.b.slice(); b[r * 7 + col] = p;
  const line = c4Line(b, r, col, p);
  return { st: { b, line, last: r * 7 + col }, done: !!line || b.every(Boolean), winner: line ? p : 0, again: false };
}
const boxEdges = (r, c) => [['h', r * 4 + c], ['h', (r + 1) * 4 + c], ['v', r * 5 + c], ['v', r * 5 + c + 1]];
function moveDots(st, type, i, p) {
  if (st[type][i]) return null;
  const h = st.h.slice(), v = st.v.slice(), o = st.o.slice(); (type === 'h' ? h : v)[i] = p;
  let closed = 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const k = r * 4 + c; if (!o[k] && h[r * 4 + c] && h[(r + 1) * 4 + c] && v[r * 5 + c] && v[r * 5 + c + 1]) { o[k] = p; closed++; } }
  const done = o.every(Boolean), s1 = o.filter((x) => x === 1).length, s2 = o.filter((x) => x === 2).length;
  return { st: { h, v, o, last: [type, i] }, done, winner: done ? (s1 > s2 ? 1 : s2 > s1 ? 2 : 0) : 0, again: closed > 0 };
}

/* ---------------- la máquina ---------------- */
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function botTtt(b, lvl, slip = false) {
  const free = b.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
  if (lvl === 0 && Math.random() < 0.75) return pick(free);
  const winAt = (p) => free.find((i) => { const t = b.slice(); t[i] = p; return LINES3.some((l) => l.every((k) => t[k] === p)); });
  if (lvl <= 1) { const w = winAt(2); if (w != null) return w; const bl = winAt(1); if (bl != null && Math.random() < 0.85) return bl; return b[4] ? pick(free) : 4; }
  const mm = (t, p) => { // minimax completo
    const won = (q) => LINES3.some((l) => l.every((k) => t[k] === q));
    if (won(2)) return 10; if (won(1)) return -10; if (t.every(Boolean)) return 0;
    let best = p === 2 ? -99 : 99;
    for (let i = 0; i < 9; i++) if (!t[i]) { t[i] = p; const s = mm(t, 3 - p); t[i] = 0; best = p === 2 ? Math.max(best, s - 0.01) : Math.min(best, s + 0.01); }
    return best;
  };
  const scored = free.map((i) => { const t = b.slice(); t[i] = 2; return [mm(t, 1), i]; }).sort((x, y) => y[0] - x[0]);
  if (slip) { // un descuido: una jugada que pierde, pero sin dejar una victoria inmediata a la vista
    const immediate = (i) => { const t = b.slice(); t[i] = 2; return t.some((x, k) => !x && (() => { const u = t.slice(); u[k] = 1; return LINES3.some((l) => l.every((q) => u[q] === 1)); })()); };
    const subtle = scored.filter((x) => x[0] < 0 && !immediate(x[1])); if (subtle.length) return pick(subtle)[1];
    const worse = scored.filter((x) => x[0] < scored[0][0]); if (worse.length) return worse[0][1];
  }
  return scored[0][1];
}
function c4Score(b) {
  let s = 0; const W = (cells) => { const a = cells.filter((x) => x === 2).length, h = cells.filter((x) => x === 1).length; if (a && h) return 0; if (a === 4) return 1e5; if (h === 4) return -1e5; return a === 3 ? 6 : a === 2 ? 2 : h === 3 ? -8 : h === 2 ? -2 : 0; };
  for (let r = 0; r < 6; r++) s += (b[r * 7 + 3] === 2 ? 3 : b[r * 7 + 3] === 1 ? -3 : 0);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const er = r + dr * 3, ec = c + dc * 3; if (er < 0 || er > 5 || ec < 0 || ec > 6) continue;
    s += W([0, 1, 2, 3].map((k) => b[(r + dr * k) * 7 + c + dc * k]));
  }
  return s;
}
function botC4(b, lvl, slip = false) {
  const cols = [3, 2, 4, 1, 5, 0, 6].filter((c) => c4Row(b, c) >= 0);
  const winning = (p) => cols.find((c) => { const r = c4Row(b, c), t = b.slice(); t[r * 7 + c] = p; return !!c4Line(t, r, c, p); });
  if (lvl === 0) { if (Math.random() < 0.5) { const w = winning(2); if (w != null) return w; } return pick(cols); }
  const w = winning(2); if (w != null && !slip) return w; const bl = winning(1); if (bl != null && !slip) return bl;
  if (slip) { const t = [3, 2, 4, 1, 5, 0, 6].filter((c) => c4Row(b, c) >= 0 && c !== bl); if (t.length) return pick(t.slice(0, 4)); }
  const depth = lvl === 1 ? 2 : 5;
  const search = (t, d, p, a, bb) => {
    const cs = [3, 2, 4, 1, 5, 0, 6].filter((c) => c4Row(t, c) >= 0);
    if (!cs.length) return 0;
    if (d === 0) return c4Score(t);
    if (p === 2) { let v = -Infinity; for (const c of cs) { const r = c4Row(t, c); t[r * 7 + c] = 2; const s = c4Line(t, r, c, 2) ? 1e6 + d : search(t, d - 1, 1, a, bb); t[r * 7 + c] = 0; v = Math.max(v, s); a = Math.max(a, v); if (a >= bb) break; } return v; }
    let v = Infinity; for (const c of cs) { const r = c4Row(t, c); t[r * 7 + c] = 1; const s = c4Line(t, r, c, 1) ? -1e6 - d : search(t, d - 1, 2, a, bb); t[r * 7 + c] = 0; v = Math.min(v, s); bb = Math.min(bb, v); if (a >= bb) break; } return v;
  };
  let best = -Infinity, mv = cols[0];
  for (const c of cols) { const t = b.slice(), r = c4Row(t, c); t[r * 7 + c] = 2; const s = search(t, depth - 1, 1, -Infinity, Infinity) + (lvl === 1 ? Math.random() * 4 : 0); if (s > best) { best = s; mv = c; } }
  return mv;
}
function botDots(st, lvl, slip = false) {
  const free = [...st.h.map((x, i) => (x ? null : ['h', i])), ...st.v.map((x, i) => (x ? null : ['v', i]))].filter(Boolean);
  const sides = (s, r, c) => boxEdges(r, c).filter(([t, i]) => s[t][i]).length;
  const boxesOf = (t, i) => { const out = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (boxEdges(r, c).some(([tt, ii]) => tt === t && ii === i)) out.push([r, c]); return out; };
  const completes = free.filter(([t, i]) => boxesOf(t, i).some(([r, c]) => sides(st, r, c) === 3));
  if (lvl === 0) return Math.random() < 0.5 && completes.length ? pick(completes) : pick(free);
  if (completes.length) return pick(completes);
  const safe = free.filter(([t, i]) => boxesOf(t, i).every(([r, c]) => sides(st, r, c) < 2));
  if (safe.length) return pick(safe);
  if (lvl === 1 || slip) return pick(free);
  // Difícil: regala la cadena más corta posible
  const giveaway = (t, i) => {
    const s = { h: st.h.slice(), v: st.v.slice(), o: st.o.slice() }; s[t][i] = 2; let n = 0, guard = 0;
    for (;;) {
      if (guard++ > 40) break;
      const c3 = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!s.o[r * 4 + c] && sides(s, r, c) === 3) c3.push([r, c]);
      if (!c3.length) break;
      const [r, c] = c3[0], e = boxEdges(r, c).find(([tt, ii]) => !s[tt][ii]); s[e[0]][e[1]] = 1;
      for (let rr = 0; rr < 4; rr++) for (let cc = 0; cc < 4; cc++) if (!s.o[rr * 4 + cc] && sides(s, rr, cc) === 4) { s.o[rr * 4 + cc] = 1; n++; }
    }
    return n;
  };
  let best = 99, mv = free[0]; for (const [t, i] of free) { const n = giveaway(t, i); if (n < best) { best = n; mv = [t, i]; } }
  return mv;
}
function botMove() {
  const g = local; if (!g || g.status !== 'playing' || g.turn !== BOT) return;
  let res;
  g.botN = (g.botN || 0) + 1;
  // En difícil, más o menos 1 de cada 5-6 partidas la máquina tiene un descuido (una sola jugada).
  let slip = false;
  if (g.slip && !g.slipped) {
    if (g.kind === 'dots') { const safeLeft = [...g.state.h, ...g.state.v].filter((x) => !x).length < 18; if (safeLeft && Math.random() < 0.5) slip = true; }
    else if (g.botN >= g.slipAt) slip = true;
    if (slip) g.slipped = true;
  }
  if (g.kind === 'ttt') res = moveTtt(g.state, botTtt(g.state.b, g.level, slip), 2);
  else if (g.kind === 'c4') res = moveC4(g.state, botC4(g.state.b, g.level, slip), 2);
  else { const [t, i] = botDots(g.state, g.level, slip); res = moveDots(g.state, t, i, 2); }
  apply(g, res, 2);
}

/* ---------------- jugar ---------------- */
function apply(g, res, p) {
  const next = res.done ? null : res.again ? pid(g, p) : pid(g, 3 - p);
  Object.assign(g, { state: res.st, turn: next, status: res.done ? 'done' : 'playing', winner: res.done && res.winner ? pid(g, res.winner) : null, last_by: pid(g, p) });
  C.render();
  if (g.status === 'playing' && g.turn === BOT) setTimeout(botMove, 520);
  if (g.status === 'done' && g.winner === me().id) saveScore('bot_' + g.kind, g.level + 1, true);
}
async function play(g, res) {
  if (!res) return;
  if (g.local) return apply(g, res, pnum(g));
  const p = pnum(g), next = res.done ? null : res.again ? me().id : pid(g, 3 - p);
  const patch = { state: res.st, turn: next, status: res.done ? 'done' : 'playing', winner: res.done && res.winner ? pid(g, res.winner) : null, last_by: me().id, updated_at: new Date().toISOString() };
  const prev = { ...g }; Object.assign(g, patch); C.render();
  try { await C.api.update('games', { id: g.id }, patch); }
  catch (err) { Object.assign(g, prev); C.render(); C.toast('No se ha podido mover: ' + err.message); }
}
function startLocal(kind, level) {
  local = { id: 'local', local: true, kind, level, p1: me().id, p2: BOT, turn: me().id, state: newState(kind), status: 'playing', winner: null, slip: level === 2 && Math.random() < (kind === 'ttt' ? 0.22 : 0.3), slipAt: kind === 'ttt' ? 2 : 3 + Math.floor(Math.random() * 6) };
  if (Math.random() < 0.5) { local.turn = BOT; setTimeout(botMove, 600); }
  C.ui.game = 'local'; C.closeModal(); C.render(); window.scrollTo(0, 0);
}

/* ---------------- tableros ---------------- */
const pColor = (g, n) => col(pid(g, n));
function statusLine(g) {
  if (g.status === 'done') return g.winner ? (g.winner === me().id ? '🏆 ¡Has ganado!' : `${esc(nm(g.winner))} ha ganado`) : '🤝 Empate';
  return myTurn(g) ? '👉 Te toca' : g.turn === BOT ? '🤖 Pensando…' : `Le toca a ${esc(nm(g.turn))}`;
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
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = st.o[r * 4 + c]; if (x) s += `<rect x="${P(c) + 1.5}" y="${P(r) + 1.5}" width="17" height="17" rx="3" fill="${pColor(g, x)}" opacity=".28"/><text x="${P(c) + 10}" y="${P(r) + 13.5}" text-anchor="middle" font-size="9" font-weight="900" fill="${pColor(g, x)}">${esc(pid(g, x) === BOT ? '🤖' : (C.nameOf(pid(g, x)) || '?')[0])}</text>`; }
  const edge = (type, i, x1, y1, x2, y2) => { const x = st[type][i], last = st.last && st.last[0] === type && st.last[1] === i;
    return `<g ${!x && can ? `data-act="gMove" data-id="${esc(g.id)}" data-v="${type}${i}" class="ed" role="button" tabindex="0" aria-label="Línea"` : ''}><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="9" pointer-events="stroke"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${x ? pColor(g, x) : 'var(--line)'}" stroke-width="${x ? (last ? 3.6 : 2.6) : 1.4}" stroke-linecap="round" ${x ? '' : 'stroke-dasharray="2 3"'}/></g>`; };
  for (let r = 0; r <= 4; r++) for (let c = 0; c < 4; c++) s += edge('h', r * 4 + c, P(c), P(r), P(c + 1), P(r));
  for (let r = 0; r < 4; r++) for (let c = 0; c <= 4; c++) s += edge('v', r * 5 + c, P(c), P(r), P(c), P(r + 1));
  for (let r = 0; r <= 4; r++) for (let c = 0; c <= 4; c++) s += `<circle cx="${P(c)}" cy="${P(r)}" r="1.9" fill="var(--ink)"/>`;
  return `<svg class="dots" viewBox="0 0 100 100" role="img" aria-label="Tablero de puntos y cajas">${s}</svg>`;
}
function vGame(g) {
  const [name, ico] = KINDS[g.kind], dotsScore = g.kind === 'dots' ? [1, 2].map((n) => g.state.o.filter((x) => x === n).length) : null;
  const players = [1, 2].map((n) => `<div class="gp${g.status === 'playing' && g.turn === pid(g, n) ? ' on' : ''}" style="--pc:${pColor(g, n)}"><b>${esc(who(pid(g, n)))}</b><span>${g.kind === 'ttt' ? (n === 1 ? '✕' : '◯') : g.kind === 'c4' ? '●' : dotsScore[n - 1] + ' cajas'}</span></div>`).join('<span class="vs">vs</span>');
  const board = g.kind === 'ttt' ? boardTtt(g) : g.kind === 'c4' ? boardC4(g) : boardDots(g);
  const btns = g.local
    ? `${g.status === 'done' ? `<button class="btn" data-act="gBot" data-v="${g.kind}:${g.level}">Otra vez</button>` : ''}${g.status === 'playing' ? '<button class="btn2" data-act="gResign" data-id="local">Rendirme</button>' : ''}`
    : `${g.status === 'done' ? `<button class="btn" data-act="gNew" data-v="${g.kind}">Revancha</button>` : ''}${g.status === 'playing' && myTurn(g) ? '<button class="btn2" data-act="gResign" data-id="' + esc(g.id) + '">Rendirme</button>' : ''}<button class="btn2" data-act="gDel" data-id="${esc(g.id)}">Borrar partida</button>`;
  return `<div class="dayhead"><div><h1 style="margin:0">${ico} ${name}</h1>${g.local ? `<div class="small mute b">Contra la máquina · ${LEVELS[g.level][1]} ${LEVELS[g.level][0]}</div>` : ''}</div><button class="btn2" data-act="gBack">‹ Juegos</button></div>
    <section class="card game"><div class="gplayers">${players}</div><p class="gstatus">${statusLine(g)}</p>${board}
      <div class="row" style="justify-content:center;margin-top:14px">${btns}</div></section>`;
}

/* ---------------- récords y clasificación ---------------- */
const scoresOf = (game, uid) => C.S.game_scores.filter((s) => s.game === game && (!uid || s.user_id === uid));
const best = (game, uid) => { const dir = MINIS[game][4], l = scoresOf(game, uid).map((s) => Number(s.score)); return l.length ? (dir === 'lo' ? Math.min(...l) : Math.max(...l)) : null; };
const fmtScore = (game, v) => { if (v == null) return '—'; const u = MINIS[game][3]; return u === 's' ? `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 })} s` : u === 'ms' ? `${Math.round(v)} ms` : `${v}`; };
const leader = (game, a, b) => { if (a == null && b == null) return 0; if (b == null) return 1; if (a == null) return 2; if (a === b) return 0; return (MINIS[game][4] === 'lo' ? a < b : a > b) ? 1 : 2; };
function table() {
  const P = partner(); if (!P) return '';
  const done = C.S.games.filter((g) => g.status === 'done');
  const rows = [], pts = [0, 0];
  for (const [k, [n, ic]] of Object.entries(MINIS)) {
    const a = best(k, me().id), b = best(k, P.id), l = leader(k, a, b); if (l) pts[l - 1]++;
    rows.push(`<tr data-act="gRank" data-v="${k}" style="cursor:pointer"><th>${ic} ${n}</th><td class="${l === 1 ? 'lead' : ''}">${fmtScore(k, a)}</td><td class="${l === 2 ? 'lead' : ''}">${fmtScore(k, b)}</td></tr>`);
  }
  for (const [k, [n, ic]] of Object.entries(KINDS)) {
    const a = done.filter((g) => g.kind === k && g.winner === me().id).length, b = done.filter((g) => g.kind === k && g.winner === P.id).length;
    if (a !== b) pts[a > b ? 0 : 1]++;
    rows.push(`<tr><th>${ic} ${n} <small>victorias</small></th><td class="${a > b ? 'lead' : ''}">${a}</td><td class="${b > a ? 'lead' : ''}">${b}</td></tr>`);
  }
  const bw = [me().id, P.id].map((uid) => C.S.game_scores.filter((s) => s.game.startsWith('bot_') && s.user_id === uid).reduce((s, x) => s + Number(x.score), 0));
  if (bw[0] !== bw[1]) pts[bw[0] > bw[1] ? 0 : 1]++;
  rows.push(`<tr><th>🤖 Contra la máquina <small>puntos</small></th><td class="${bw[0] > bw[1] ? 'lead' : ''}">${bw[0]}</td><td class="${bw[1] > bw[0] ? 'lead' : ''}">${bw[1]}</td></tr>`);
  const lead = pts[0] === pts[1] ? 'Empate' : `Va ganando ${pts[0] > pts[1] ? 'tú' : esc(P.name)}`;
  return `<section class="card rank"><div class="row" style="justify-content:space-between"><h2>🏆 Clasificación</h2><span class="small b mute">${lead}</span></div>
    <div class="rkscore"><div style="--pc:${col(me().id)}"><b>${pts[0]}</b><span>Tú</span></div><i>—</i><div style="--pc:${col(P.id)}"><b>${pts[1]}</b><span>${esc(P.name)}</span></div></div>
    <p class="small mute" style="margin:0 0 8px;text-align:center">Un punto por cada récord o juego en el que vas por delante. Toca un minijuego para ver su top 10.</p>
    <table class="rk"><thead><tr><th></th><th>Tú</th><th>${esc(P.name)}</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <p class="small mute" style="margin:8px 0 0">Contra la máquina: cada victoria suma 1 (fácil), 2 (medio) o 3 (difícil).</p></section>`;
}
function rankModal(k) {
  const [n, ic, , , dir] = MINIS[k], l = scoresOf(k).slice().sort((a, b) => (dir === 'lo' ? a.score - b.score : b.score - a.score)).slice(0, 10);
  C.openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">${ic} ${n} · Top 10</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div>
    <ol class="top10">${l.map((s, i) => `<li><span class="pos">${['🥇', '🥈', '🥉'][i] || i + 1}</span><b style="color:${col(s.user_id)}">${esc(who(s.user_id))}</b><span>${fmtScore(k, Number(s.score))}</span><small>${new Date(s.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</small></li>`).join('') || '<p class="small mute">Aún nadie ha jugado.</p>'}</ol>
    <div class="foot"><button class="btn" id="rkPlay">Jugar</button></div>`, () => { document.getElementById('rkPlay').onclick = () => openMini(k); });
}

/* ---------------- vista principal ---------------- */
export function vJuegos() {
  const ui = C.ui;
  if (ui.game === 'local' && local) return vGame(local);
  if (ui.game && ui.game !== 'local') { const g = C.S.games.find((x) => x.id === ui.game); if (g) return vGame(g); }
  ui.game = null;
  const P = partner(), games = C.S.games.slice().sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  const active = games.filter((g) => g.status === 'playing').sort((a, b) => Number(myTurn(b)) - Number(myTurn(a)));
  const done = games.filter((g) => g.status === 'done');
  const wins = (uid, kind) => done.filter((g) => g.winner === uid && (!kind || g.kind === kind)).length;
  const on = me().notify_games !== false;
  return `<h1>Juegos</h1>
    ${P ? `<button class="notifrow" data-act="notifyToggle" data-v="notify_games" aria-pressed="${on}"><span>${on ? '🔔' : '🔕'} Avisar a ${esc(P.name)} de mis jugadas y retos</span><b>${on ? 'Sí' : 'No'}</b></button>` : ''}
    ${table()}
    <section class="card" style="margin-top:14px"><h2>Juegos de tablero</h2><p class="small mute" style="margin:2px 0 10px">Contra ${P ? esc(P.name) : 'tu pareja'} (cada uno desde su móvil) o solo contra la máquina.</p>
      <div class="gkinds">${Object.entries(KINDS).map(([k, [n, ic, d]]) => `<div class="gkind"><span class="ic">${ic}</span><b>${n}</b><small>${d}</small>${P ? `<small class="b">Tú ${wins(me().id, k)} · ${wins(P.id, k)} ${esc(P.name)}</small>` : ''}
        <div class="row" style="gap:6px;margin-top:8px">${P ? `<button class="btn" data-act="gNew" data-v="${k}" style="min-height:38px;padding:0 12px">Retar a ${esc(P.name)}</button>` : ''}<button class="btn2" data-act="gBotPick" data-v="${k}" style="min-height:38px;padding:0 12px">🤖 Solo</button></div></div>`).join('')}</div>
      ${active.length ? `<h3 style="margin:16px 0 6px;font-size:16px">Partidas en marcha</h3><div class="stack">${active.map((g) => `<button class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-act="gOpen" data-id="${esc(g.id)}"><span style="font-size:24px">${KINDS[g.kind][1]}</span><div class="tx" style="flex:1"><b>${KINDS[g.kind][0]}</b><div class="small b ${myTurn(g) ? '' : 'mute'}" style="${myTurn(g) ? 'color:var(--wine)' : ''}">${myTurn(g) ? '👉 Te toca' : 'Le toca a ' + esc(nm(g.turn))}</div></div></button>`).join('')}</div>` : ''}
      ${done.length ? `<details style="margin-top:12px"><summary class="small b mute">Últimas partidas</summary><div class="stack" style="margin-top:8px">${done.slice(0, 10).map((g) => `<button class="item" style="width:100%;text-align:left;font:inherit;color:inherit" data-act="gOpen" data-id="${esc(g.id)}"><span style="font-size:20px">${KINDS[g.kind][1]}</span><div class="tx" style="flex:1"><b>${KINDS[g.kind][0]}</b><div class="small mute b">${g.winner ? 'Ganó ' + esc(who(g.winner)) : 'Empate'}</div></div></button>`).join('')}</div></details>` : ''}
    </section>
    <section class="card" style="margin-top:14px"><h2>Minijuegos</h2><p class="small mute" style="margin:2px 0 10px">Para un rato. Cuenta tu mejor marca.</p>
      <div class="gkinds">${Object.entries(MINIS).map(([k, [n, ic, d]]) => { const a = best(k, me().id), b = P ? best(k, P.id) : null, l = leader(k, a, b); return `<button class="gkind" data-act="gMini" data-v="${k}"><span class="ic">${ic}</span><b>${n}</b><small>${d}</small><small class="b">Tú: ${fmtScore(k, a)}${l === 1 ? ' 👑' : ''}${P ? ` · ${esc(P.name)}: ${fmtScore(k, b)}${l === 2 ? ' 👑' : ''}` : ''}</small></button>`; }).join('')}</div>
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
  gBotPick: (kind) => {
    C.openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">${KINDS[kind][1]} ${KINDS[kind][0]}</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div>
      <p class="small mute b" style="margin:8px 0 12px">Contra la máquina. Si ganas, sumas en la clasificación: fácil 1, medio 2, difícil 3.</p>
      <div class="gkinds">${LEVELS.map(([l, e], i) => `<button class="gkind" data-act="gBot" data-v="${kind}:${i}"><span class="ic">${e}</span><b>${l}</b><small>Tus victorias: ${C.S.game_scores.filter((s) => s.game === 'bot_' + kind && s.user_id === me().id && Number(s.score) === i + 1).length}</small></button>`).join('')}</div>`);
  },
  gBot: (v) => { const [kind, lvl] = v.split(':'); startLocal(kind, Number(lvl)); },
  gOpen: (id) => { C.ui.game = id; C.render(); window.scrollTo(0, 0); },
  gBack: () => { C.ui.game = null; C.render(); },
  gMove: (id, v) => {
    const g = id === 'local' ? local : C.S.games.find((x) => x.id === id); if (!g || !myTurn(g)) return;
    const p = pnum(g);
    if (g.kind === 'ttt') play(g, moveTtt(g.state, Number(v), p));
    else if (g.kind === 'c4') play(g, moveC4(g.state, Number(v), p));
    else play(g, moveDots(g.state, v[0], Number(v.slice(1)), p));
  },
  gResign: async (id) => {
    const g = id === 'local' ? local : C.S.games.find((x) => x.id === id); if (!g || !confirm('¿Te rindes?')) return;
    if (g.local) { Object.assign(g, { status: 'done', winner: BOT, turn: null }); return C.render(); }
    if (!myTurn(g)) return;
    play(g, { st: g.state, done: true, winner: 3 - pnum(g), again: false });
  },
  gDel: async (id) => {
    if (!confirm('¿Borrar esta partida?')) return;
    try { await C.api.remove('games', { id }); C.S.games = C.S.games.filter((g) => g.id !== id); C.ui.game = null; C.render(); } catch (err) { C.toast(err.message); }
  },
  gMini: (k) => openMini(k),
  gRank: (k) => rankModal(k),
};

/* ---------------- minijuegos ---------------- */
async function saveScore(game, score, quiet = false) {
  const prev = MINIS[game] ? best(game, me().id) : null, dir = MINIS[game] ? MINIS[game][4] : 'hi', rec = prev == null || (dir === 'lo' ? score < prev : score > prev);
  try { C.S.game_scores.push(await C.api.insert('game_scores', { game, score, user_id: me().id })); } catch {}
  if (quiet) C.render();
  return rec;
}
function finish(game, score, extra = '') {
  saveScore(game, score).then((rec) => {
    const P = partner(), b = P ? best(game, P.id) : null, beat = b != null && leader(game, score, b) === 1, u = MINIS[game][3];
    C.openModal(`<div style="text-align:center"><div style="font-size:54px">${rec ? '🏆' : MINIS[game][1]}</div><h2>${rec ? '¡Nuevo récord!' : '¡Hecho!'}</h2><p class="b" style="font-size:28px;margin:4px 0;color:var(--wine)">${fmtScore(game, score)}${['s', 'ms'].includes(u) ? '' : ' ' + u}</p>${extra}
      ${b != null ? `<p class="small b" style="color:${beat ? '#2e9d5b' : 'var(--mute)'}">${beat ? `¡Le ganas a ${esc(P.name)} (${fmtScore(game, b)})!` : `Récord de ${esc(P.name)}: ${fmtScore(game, b)}`}</p>` : ''}
      <div class="foot" style="justify-content:center"><button class="btn2" data-close>Salir</button><button class="btn" id="mAgain">Otra vez</button></div></div>`, () => { document.getElementById('mAgain').onclick = () => openMini(game); });
    C.render();
  });
}
let timers = [];
const clearT = () => { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); timers = []; };

/* --- fotos de la Memoria --- */
const memoPhotos = () => C.S.memo_cards.filter((m) => C.urls[m.path]);
export function memoManager() {
  const list = C.S.memo_cards.slice().sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  C.openModal(`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">🧠 Fotos de la Memoria</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div>
    <p class="small mute b" style="margin:8px 0 10px">Las fotos que pongáis aquí salen en la Memoria de los dos. Se usan 8 por partida (si hay más, se eligen al azar).</p>
    <label class="btn btn-wide" style="display:flex;align-items:center;justify-content:center;cursor:pointer;min-height:48px;border-radius:999px">＋ Añadir fotos de la galería<input type="file" accept="image/*" multiple id="mmIn" hidden></label>
    <p class="small b" id="mmSt" style="margin:8px 0;min-height:18px"></p>
    <div class="memogrid">${list.map((m) => `<div class="mmc">${C.urls[m.path] ? `<img src="${esc(C.urls[m.path])}" alt="">` : ''}<button data-mdel="${esc(m.id)}" aria-label="Quitar">×</button><small>${esc(who(m.added_by))}</small></div>`).join('') || '<p class="small mute">Aún no hay ninguna.</p>'}</div>
    ${list.length ? `<button class="btn2 btn-wide" id="mmPlay" style="margin-top:12px">Jugar</button>` : ''}`, (m) => {
    const play = document.getElementById('mmPlay'); if (play) play.onclick = () => openMini('memoria');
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

function openMini(game) {
  clearT();
  const [n, ic] = MINIS[game];
  C.openModal(`<div class="minig"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">${ic} ${n}</h2><button class="btn2 sq" data-close aria-label="Cerrar">×</button></div><div id="mBox"></div></div>`, () => {
    const box = document.getElementById('mBox');
    const obs = new MutationObserver(() => { if (!document.body.contains(box)) { clearT(); obs.disconnect(); } }); obs.observe(document.body, { childList: true, subtree: true });
    ({ memoria, reflejos, corazones, simon, calculo, orden })[game](box);
  });
}
function memoria(box) {
  let E = ['🍓', '🌸', '🐱', '🎈', '🍕', '⭐', '🌙', '🦋'];
  const ph = memoPhotos().sort(() => Math.random() - 0.5).slice(0, 8).map((m) => 'img:' + C.urls[m.path]);
  E = [...ph, ...E.sort(() => Math.random() - 0.5)].slice(0, 8);
  const cards = [...E, ...E].sort(() => Math.random() - 0.5);
  const face = (e) => (e.startsWith('img:') ? `<img src="${esc(e.slice(4))}" alt="" draggable="false">` : e);
  let open = [], found = 0, t0 = 0, moves = 0, lock = false;
  const nPh = memoPhotos().length;
  box.innerHTML = `${nPh < 8 ? `<p class="small b" style="margin:8px 0 0;color:var(--wineInk)">${nPh ? `Hay ${nPh} ${nPh === 1 ? 'foto' : 'fotos'}; el resto son emojis.` : 'Aún no hay fotos: de momento salen emojis.'} Añadid más en Ajustes › «Fotos de la Memoria».</p>` : ''}<p class="small mute b" id="mInfo" style="margin:8px 0">Toca una carta para empezar</p><div class="memo">${cards.map((e, i) => `<button data-i="${i}" aria-label="Carta"><span class="${e.startsWith('img:') ? 'pic' : ''}">${face(e)}</span></button>`).join('')}</div>`;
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
function simon(box) {
  const COLS = ['#e05d6f', '#4a90d9', '#f0b429', '#3cae6b'];
  const seq = []; let pos = 0, busy = true;
  box.innerHTML = `<p class="small mute b" id="sInfo" style="margin:8px 0">Mira la secuencia…</p><div class="simon">${COLS.map((c, i) => `<button data-s="${i}" style="--sc:${c}" aria-label="Color ${i + 1}"></button>`).join('')}</div>`;
  const info = box.querySelector('#sInfo'), pads = [...box.querySelectorAll('[data-s]')];
  const flash = (i, ms = 380) => { pads[i].classList.add('lit'); timers.push(setTimeout(() => pads[i].classList.remove('lit'), ms)); };
  const show = () => {
    busy = true; info.textContent = `Ronda ${seq.length} · mira…`;
    const speed = Math.max(260, 600 - seq.length * 25);
    seq.forEach((c, k) => timers.push(setTimeout(() => flash(c, speed * 0.7), 500 + k * speed)));
    timers.push(setTimeout(() => { busy = false; pos = 0; info.textContent = `Ronda ${seq.length} · ¡tu turno!`; }, 500 + seq.length * speed));
  };
  const next = () => { seq.push(Math.floor(Math.random() * 4)); show(); };
  box.querySelector('.simon').onpointerdown = (e) => {
    const b = e.target.closest('[data-s]'); if (!b || busy) return;
    const i = Number(b.dataset.s); flash(i, 200);
    if (i !== seq[pos]) { busy = true; clearT(); finish('simon', seq.length - 1); return; }
    pos++; if (pos === seq.length) { busy = true; timers.push(setTimeout(next, 600)); }
  };
  timers.push(setTimeout(next, 400));
}
function calculo(box) {
  let ok = 0, left = 30, cur = null, on = false;
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const gen = () => {
    const t = Math.random(); let q, a;
    if (t < 0.35) { const x = r(3, 60), y = r(2, 40); q = `${x} + ${y}`; a = x + y; }
    else if (t < 0.65) { const x = r(10, 80), y = r(2, x - 1); q = `${x} − ${y}`; a = x - y; }
    else if (t < 0.9) { const x = r(2, 12), y = r(2, 12); q = `${x} × ${y}`; a = x * y; }
    else { const y = r(2, 10), a0 = r(2, 12); q = `${a0 * y} ÷ ${y}`; a = a0; }
    const opts = new Set([a]); while (opts.size < 4) { const d = a + r(-10, 10); if (d !== a && d >= 0) opts.add(d); }
    return { q, a, opts: [...opts].sort(() => Math.random() - 0.5) };
  };
  box.innerHTML = `<p class="small mute b" id="cInfo" style="margin:8px 0">30 s · fallar resta un acierto</p><div class="calc"><div class="q" id="cQ">¿Preparada/o?</div><div class="opts4" id="cO"><button class="btn" id="cGo" style="grid-column:1/-1">Empezar</button></div></div>`;
  const Q = box.querySelector('#cQ'), O = box.querySelector('#cO'), info = box.querySelector('#cInfo'), calc = box.querySelector('.calc');
  const draw = () => { cur = gen(); Q.textContent = cur.q + ' = ?'; O.innerHTML = cur.opts.map((x) => `<button data-o="${x}">${x}</button>`).join(''); };
  O.onclick = (e) => {
    if (!on) { if (e.target.id !== 'cGo') return; on = true; draw(); info.textContent = `30 s · 0 aciertos`; timers.push(setInterval(() => { left--; info.textContent = `${left} s · ${ok} aciertos`; if (left <= 0) { clearT(); on = false; finish('calculo', ok); } }, 1000)); return; }
    const b = e.target.closest('[data-o]'); if (!b) return;
    if (Number(b.dataset.o) === cur.a) ok++; else { ok = Math.max(0, ok - 1); calc.classList.remove('bad'); void calc.offsetWidth; calc.classList.add('bad'); }
    info.textContent = `${left} s · ${ok} aciertos`; draw();
  };
}
function orden(box) {
  const nums = Array.from({ length: 25 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
  let want = 1, t0 = 0;
  box.innerHTML = `<p class="small mute b" id="oInfo" style="margin:8px 0">Toca el 1 para empezar</p><div class="orden">${nums.map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div>`;
  const info = box.querySelector('#oInfo');
  box.querySelector('.orden').onpointerdown = (e) => {
    const b = e.target.closest('[data-n]'); if (!b || b.disabled) return;
    if (Number(b.dataset.n) !== want) { b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); return; }
    if (want === 1) { t0 = performance.now(); timers.push(setInterval(() => { info.textContent = `${((performance.now() - t0) / 1000).toFixed(1)} s · busca el ${want}`; }, 100)); }
    b.classList.add('ok'); b.disabled = true; want++;
    if (want > 25) { const s = Math.round((performance.now() - t0) / 100) / 10; clearT(); finish('orden', s); }
  };
}

export const _rules = { moveTtt, moveC4, moveDots, newState, botTtt, botC4, botDots };
