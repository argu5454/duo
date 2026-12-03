// Dúo · resumen del mes en PDF. Se genera en el propio dispositivo (jsPDF + Nunito, con cirílico para «Eва»).
let libs = null;
const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se ha podido cargar ' + src)); document.head.appendChild(s); });
async function fontB64(url) {
  const b = new Uint8Array(await fetch(url).then((r) => { if (!r.ok) throw new Error('Falta la tipografía'); return r.arrayBuffer(); }));
  let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function load() {
  if (!libs) libs = (async () => {
    if (!window.jspdf) await loadScript('js/vendor/jspdf.umd.min.js');
    const [r, b] = await Promise.all([fontB64('js/vendor/fonts/Nunito-400.ttf'), fontB64('js/vendor/fonts/Nunito-800.ttf')]);
    return { jsPDF: window.jspdf.jsPDF, r, b };
  })().catch((e) => { libs = null; throw e; });
  return libs;
}
const rgb = (hex) => { const n = parseInt(String(hex || '#7b1e2e').slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

async function thumb(url, px = 360) {
  const blob = await fetch(url).then((r) => { if (!r.ok) throw new Error('foto'); return r.blob(); });
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas'); c.width = c.height = px;
  const k = Math.max(px / bmp.width, px / bmp.height), w = bmp.width * k, h = bmp.height * k;
  c.getContext('2d').drawImage(bmp, (px - w) / 2, (px - h) / 2, w, h);
  return c.toDataURL('image/jpeg', 0.74);
}

import { compareRange, fmtCmp } from './compara.js';

export async function buildMonthPdf(C, year, month, onStep = () => {}) {
  onStep('Cargando…');
  const { jsPDF, r, b } = await load();
  const { S, me, partner, urls, MES, MOODS } = C;
  const people = [me, partner].filter(Boolean);
  const start = C.dn(new Date(year, month, 1, 12)), end = Math.min(C.dn(new Date(year, month + 1, 1, 12)) - 1, C.today());
  const nDays = C.dn(new Date(year, month + 1, 1, 12)) - start;
  const inR = (t) => { const x = C.dn(t); return x >= start && x <= end; };
  const inRd = (ds) => { if (!ds) return false; const x = C.strDn(ds); return x >= start && x <= end; };
  const who = (id) => (id === me.id ? me.name : C.nameOf(id));
  const monthName = MES[month], title = `${monthName[0].toUpperCase() + monthName.slice(1)} ${year}`;
  const partial = end < C.dn(new Date(year, month + 1, 1, 12)) - 1;

  // ---------- datos ----------
  const byDay = {};
  for (const p of S.daily_photos) if (inRd(p.day)) ((byDay[p.day] = byDay[p.day] || {})[p.user_id] = byDay[p.day][p.user_id] || []).push(p);
  const ids = people.map((p) => p.id);
  const bothDays = Object.keys(byDay).filter((k) => ids.length === 2 && ids.every((i) => byDay[k][i])).map(C.strDn).sort((x, y) => x - y);
  let best = 0, run = 0, prev = null; for (const d of bothDays) { run = prev != null && d === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  const rmarks = S.routine_marks.filter((x) => inR(x.at)), tmarks = S.todo_marks.filter((x) => inR(x.at)), tdone = S.todos.filter((x) => x.done_at && inR(x.done_at));
  const movies = S.movies.filter((x) => x.seen_at && inR(x.seen_at));
  const msgs = S.messages.filter((x) => inRd(x.day));
  const songs = S.songs.filter((x) => inR(x.created_at));
  const letters = S.letters.filter((x) => inR(x.created_at));
  const notes = S.notes.filter((x) => inRd(x.shown_on));
  const places = S.places.filter((x) => inRd(x.day)).sort((a, b) => a.day.localeCompare(b.day));
  const moments = S.moments.filter((x) => inRd(x.day)).sort((a, b) => a.day.localeCompare(b.day));
  const moods = S.moods.filter((x) => inRd(x.day));
  const hist = S.spotify_history.filter((x) => inR(x.played_at));
  const cev = S.counter_events.filter((x) => inR(x.at));

  // ---------- documento ----------
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.addFileToVFS('Nunito-Regular.ttf', r); doc.addFont('Nunito-Regular.ttf', 'Nunito', 'normal');
  doc.addFileToVFS('Nunito-Black.ttf', b); doc.addFont('Nunito-Black.ttf', 'Nunito', 'bold');
  const W = 210, H = 297, M = 16, CW = W - 2 * M, WINE = rgb('#7b1e2e'), INK = [43, 17, 24], MUTE = [117, 85, 96], SOFT = [243, 228, 232];
  let y = M;
  const font = (size, bold = false, color = INK) => { doc.setFont('Nunito', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color); };
  const ensure = (h) => { if (y + h > H - M - 6) { doc.addPage(); y = M; } };
  const section = (t, sub) => { ensure(18); y += 4; font(15, true, WINE); doc.text(t, M, y + 5); if (sub) { font(9, false, MUTE); doc.text(sub, W - M, y + 5, { align: 'right' }); } doc.setDrawColor(...SOFT); doc.setLineWidth(0.6); doc.line(M, y + 8, W - M, y + 8); y += 13; };
  const para = (t, size = 10.5, color = INK, bold = false, indent = 0) => { font(size, bold, color); const lines = doc.splitTextToSize(String(t), CW - indent); for (const l of lines) { ensure(size * 0.45 + 1.2); doc.text(l, M + indent, y + size * 0.36); y += size * 0.45 + 1.2; } };
  const bullet = (t, sub) => { para('•  ' + t, 10.5); if (sub) { y -= 0.5; para(sub, 9, MUTE, false, 5); } y += 0.8; };
  const empty = (t) => { para(t, 10, MUTE); y += 1; };

  // Portada
  doc.setFillColor(...WINE); doc.rect(0, 0, W, 62, 'F');
  font(11, true, [255, 220, 228]); doc.text('DÚO · RESUMEN DEL MES', M, 20);
  font(32, true, [255, 255, 255]); doc.text(title, M, 36);
  const T = C.together();
  let monthsTxt = '';
  if (T) { const a = C.dDate(T.s0), e = new Date(year, month + 1, 1, 12); const mm = (e.getFullYear() - a.getFullYear()) * 12 + e.getMonth() - a.getMonth(); if (mm > 0) monthsTxt = ` · ${mm % 12 === 0 ? plural(mm / 12, 'año', 'años') : plural(mm, 'mes', 'meses')} juntos`; }
  font(12, false, [255, 235, 240]); doc.text(`${people.map((p) => who(p.id)).join(' y ')}${monthsTxt}${partial ? ' · hasta hoy' : ''}`, M, 47);
  y = 74;

  // Números
  const tiles = [[bothDays.length, 'días con foto de los dos'], [best, 'racha más larga'], [rmarks.length + tmarks.length + tdone.length, 'planes y cosas hechas'],
    [movies.length, 'pelis y series'], [msgs.length, 'mensajes'], [songs.length, 'canciones dedicadas'],
    [letters.length + notes.length, 'cartas y notas'], [places.length, 'sitios nuevos'], [moods.length, 'estados de ánimo']];
  const tw = (CW - 8) / 3, th = 18;
  tiles.forEach(([n, l], i) => {
    const cx = M + (i % 3) * (tw + 4), cy = y + Math.floor(i / 3) * (th + 4);
    doc.setFillColor(...SOFT); doc.roundedRect(cx, cy, tw, th, 3, 3, 'F');
    font(18, true, WINE); doc.text(String(n), cx + 5, cy + 9.5);
    font(9, false, MUTE); doc.text(l, cx + 5, cy + 14.8);
  });
  y += 3 * (th + 4) + 2;

  // Ánimo
  section('Cómo hemos estado', plural(moods.length, 'cambio de ánimo', 'cambios de ánimo'));
  const mcol = Object.fromEntries(MOODS.map((m) => [m[0], rgb(m[3])]));
  const dominant = (uid, ds) => { const l = moods.filter((x) => x.user_id === uid && x.day === ds); if (!l.length) return null; const c = {}; for (const x of l) c[x.mood] = (c[x.mood] || 0) + 1; const max = Math.max(...Object.values(c)); return l.slice().reverse().find((x) => c[x.mood] === max).mood; };
  if (moods.length) {
    for (const p of people) {
      const cnt = {}; for (const x of moods) if (x.user_id === p.id) cnt[x.mood] = (cnt[x.mood] || 0) + 1;
      const tot = Object.values(cnt).reduce((a, b2) => a + b2, 0);
      ensure(14); font(10, true, rgb(C.colorOf(p.id))); doc.text(who(p.id), M, y + 4);
      let x0 = M + 26; const bw = CW - 26;
      if (!tot) { font(9, false, MUTE); doc.text('Sin datos', x0, y + 4); }
      for (const m of MOODS) { if (!cnt[m[0]]) continue; const w = bw * cnt[m[0]] / tot; doc.setFillColor(...mcol[m[0]]); doc.rect(x0, y, w, 6, 'F'); if (w > 16) { font(8, true, [255, 255, 255]); doc.text(`${C.moodLabel(m[0], p.id)} ${cnt[m[0]]}`, x0 + 1.5, y + 4.2); } x0 += w; }
      y += 9;
    }
    // calendario: cada día, el estado que más se repitió de cada uno
    const cw = CW / 7, ch = 10, lead = (new Date(year, month, 1).getDay() + 6) % 7;
    y += 2; ensure(14 + Math.ceil((lead + nDays) / 7) * (ch + 1.5));
    font(8, true, MUTE); ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach((d, i) => doc.text(d, M + i * cw + cw / 2, y + 3, { align: 'center' })); y += 5;
    for (let d = 0; d < nDays; d++) {
      const k = lead + d, cx = M + (k % 7) * cw, cy = y + Math.floor(k / 7) * (ch + 1.5), ds = C.dayStr(start + d);
      doc.setFillColor(...SOFT); doc.roundedRect(cx + 0.5, cy, cw - 1, ch, 1.5, 1.5, 'F');
      people.forEach((p, i) => { const md = dominant(p.id, ds); if (md) { doc.setFillColor(...mcol[md]); doc.rect(cx + 1.5 + i * ((cw - 3) / 2), cy + 4.4, (cw - 3) / 2 - 0.5, ch - 5.4, 'F'); } });
      font(6.5, true, MUTE); doc.text(String(d + 1), cx + 2, cy + 3.3);
    }
    y += Math.ceil((lead + nDays) / 7) * (ch + 1.5) + 2;
    font(8, false, MUTE); let lx = M; for (const m of MOODS) { doc.setFillColor(...mcol[m[0]]); doc.rect(lx, y, 3, 3, 'F'); const lab = m[2].replace('@', 'o/a'); doc.text(lab, lx + 4, y + 2.6); lx += 6 + doc.getTextWidth(lab); }
    font(8, false, MUTE); doc.text(`Izquierda: ${who(people[0].id)}${people[1] ? ' · derecha: ' + who(people[1].id) : ''}`, W - M, y + 2.6, { align: 'right' });
    y += 7;
  } else empty('Este mes no se marcó el ánimo.');

  // Comparativa de Pétalo: solo lo que los dos compartís
  if (C.journal && people.length === 2) {
    const sh = (uid) => (C.journal.settings.find((x) => x.user_id === uid) || {}).share || {};
    const allowed = (kind) => !!(sh(ids[0])[kind] && sh(ids[1])[kind]);
    const skip = [...new Set(ids.flatMap((uid) => { const o = (C.journal.settings.find((x) => x.user_id === uid) || {}).cmp_off; return Array.isArray(o) ? o : []; }))];
    const rows = compareRange({ entries: C.journal.entries, ids, from: start, to: end, allowed, moods: S.moods, skip }).filter((r) => r.both);
    section('Pétalo: cara a cara', 'solo lo que compartís los dos');
    if (rows.length) {
      const wins = [0, 0]; for (const r of rows) if (r.win != null) wins[r.win]++;
      para(`${who(ids[0])} ${wins[0]} · ${wins[1]} ${who(ids[1])}${wins[0] === wins[1] ? ' — empate' : ` — gana ${who(ids[wins[0] > wins[1] ? 0 : 1])}`}`, 11.5, WINE, true); y += 1;
      for (const r of rows) {
        ensure(19);
        font(10.5, true, INK); doc.text(r.label, M, y + 4);
        font(8.5, false, MUTE); doc.text(`${r.key === 'mood' ? 'en el mes' : r.agg === 'sum' ? 'total del mes' : 'media diaria'} · ${r.better === 'hi' ? 'más es mejor' : 'menos es mejor'}`, W - M, y + 4, { align: 'right' });
        y += 6;
        const mx = Math.max(...r.vals.map((v) => v || 0)) || 1, bx = M + 26, bwid = CW - 26 - 34;
        ids.forEach((uid, i) => {
          font(9, true, rgb(C.colorOf(uid))); doc.text(who(uid), M, y + 3.6);
          doc.setFillColor(...SOFT); doc.roundedRect(bx, y, bwid, 4.6, 2, 2, 'F');
          doc.setFillColor(...rgb(C.colorOf(uid))); doc.roundedRect(bx, y, Math.max(2, bwid * (r.vals[i] || 0) / mx), 4.6, 2, 2, 'F');
          font(9, r.win === i, r.win === i ? WINE : INK); doc.text(`${fmtCmp(r.key, r.vals[i])}${r.win === i ? '  (gana)' : ''}`, bx + bwid + 3, y + 3.6);
          y += 6;
        });
        y += 1.5;
      }
    } else empty('Para que salga aquí, los dos tenéis que compartir lo mismo en Pétalo (Ajustes › «Qué ve…»).');
  }

  // Sitios y momentos
  section('Sitios', `${plural(S.places.filter((p) => p.kind !== 'spot').length, 'ciudad', 'ciudades')} juntos en total`);
  if (places.length) for (const p of places) bullet(`${p.name}${p.kind === 'spot' ? ' (sitio)' : ''}`, [p.day && C.sd(C.strDn(p.day)), p.note].filter(Boolean).join(' · ')); else empty('Ningún sitio nuevo este mes.');
  if (moments.length) { section('Momentos'); for (const x of moments) bullet(x.title, [C.sd(C.strDn(x.day)), x.note].filter(Boolean).join(' · ')); }

  // Pelis
  section('Pelis y series que vimos');
  if (movies.length) for (const mv of movies) { const rs = S.movie_ratings.filter((x) => x.movie_id === mv.id); bullet(`${mv.title} (${mv.kind === 'serie' ? 'serie' : 'peli'})`, rs.length ? rs.map((x) => `${who(x.user_id)}: ${x.stars}/5`).join(' · ') : ''); }
  else empty('Ninguna este mes.');

  // Cosas hechas
  section('Lo que hicimos');
  const rCount = {}; for (const x of rmarks) rCount[x.routine_id] = (rCount[x.routine_id] || 0) + 1;
  const rl = S.routines.filter((x) => rCount[x.id]).map((x) => `${x.title} · ${plural(rCount[x.id], 'vez', 'veces')}`);
  const tCount = {}; for (const x of tmarks) tCount[x.todo_id] = (tCount[x.todo_id] || 0) + 1;
  const tl = [...tdone.map((x) => x.title), ...S.todos.filter((x) => tCount[x.id]).map((x) => `${x.title} · ${plural(tCount[x.id], 'vez', 'veces')}`)];
  if (rl.length || tl.length) { for (const t of rl) bullet(t); for (const t of tl) bullet(t); } else empty('No se apuntó ningún plan este mes.');

  // Recuento
  section('Recuento');
  const cs = S.counters.filter((c) => cev.some((e) => e.counter_id === c.id));
  if (cs.length) for (const c of cs) bullet(c.title, people.map((p) => `${who(p.id)}: ${cev.filter((e) => e.counter_id === c.id && e.user_id === p.id).length}`).join(' · '));
  else empty('Nada apuntado este mes.');

  // Mensajes, cartas y notas
  section('Mensajes, cartas y notas');
  if (msgs.length) {
    const perDay = {}; for (const x of msgs) perDay[x.day] = (perDay[x.day] || 0) + 1;
    const top = Object.entries(perDay).sort((a, b2) => b2[1] - a[1])[0];
    para(`${plural(msgs.length, 'mensaje', 'mensajes')} en el chat (${people.map((p) => `${who(p.id)} ${msgs.filter((x) => x.from_id === p.id).length}`).join(', ')}). El día que más hablasteis fue el ${C.sd(C.strDn(top[0]))}, con ${top[1]}.`);
  } else para('Este mes no hubo mensajes en el chat de Dúo.', 10.5, MUTE);
  y += 1;
  if (letters.length) para(`${plural(letters.length, 'carta con candado', 'cartas con candado')}: ${letters.map((l) => `«${l.title}» (de ${who(l.from_id)})`).join(', ')}.`);
  if (notes.length) para(`${plural(notes.length, 'nota escondida', 'notas escondidas')} entregadas.`);

  // Música
  section('Música', hist.length ? plural(hist.length, 'canción escuchada', 'canciones escuchadas') : '');
  const key = (x) => x.track_id || x.title;
  if (hist.length) {
    const cnt = new Map(); for (const x of hist) { const k = key(x), e = cnt.get(k) || { x, a: 0, b: 0 }; if (x.user_id === me.id) e.a++; else e.b++; cnt.set(k, e); }
    const all = [...cnt.values()], shared = all.filter((e) => e.a && e.b);
    const song = (shared.length ? shared : all).sort((p, q) => (Math.min(q.a, q.b) - Math.min(p.a, p.b)) || (q.a + q.b - p.a - p.b))[0];
    if (song) { ensure(16); doc.setFillColor(...WINE); doc.roundedRect(M, y, CW, 14, 3, 3, 'F'); font(8, true, [255, 220, 228]); doc.text(shared.length ? 'VUESTRA CANCIÓN DEL MES' : 'LA MÁS ESCUCHADA DEL MES', M + 4, y + 5); font(11, true, [255, 255, 255]); doc.text(doc.splitTextToSize(`${song.x.title}${song.x.artists ? ' · ' + song.x.artists : ''}`, CW - 8)[0], M + 4, y + 10.8); y += 18; }
    const colW = (CW - 6) / 2, y0 = y; let maxY = y;
    people.forEach((p, i) => {
      const c = new Map(); for (const x of hist) if (x.user_id === p.id) { const k = key(x), e = c.get(k) || { x, n: 0 }; e.n++; c.set(k, e); }
      const top = [...c.values()].sort((a, b2) => b2.n - a.n).slice(0, 5);
      let yy = y0; const x0 = M + i * (colW + 6);
      font(10, true, rgb(C.colorOf(p.id))); doc.text(`Lo más escuchado por ${who(p.id)}`, x0, yy + 4); yy += 7;
      if (!top.length) { font(9, false, MUTE); doc.text('Nada', x0, yy + 3); yy += 5; }
      top.forEach((e, j) => { font(9.5, false, INK); const l = doc.splitTextToSize(`${j + 1}. ${e.x.title}${e.x.artists ? ' · ' + e.x.artists : ''} (${e.n})`, colW); doc.text(l.slice(0, 2), x0, yy + 3.2); yy += 4.6 * Math.min(2, l.length) + 0.6; });
      maxY = Math.max(maxY, yy);
    });
    y = maxY + 2;
  } else empty('No hay música guardada este mes.');
  if (songs.length) { y += 1; para('Canciones dedicadas', 10.5, INK, true); for (const sg of songs) bullet(`${sg.title}${sg.artists ? ' · ' + sg.artists : ''}`, `De ${who(sg.from_id)} · ${C.sd(C.dn(sg.created_at))}${sg.note ? ' · «' + sg.note + '»' : ''}`); }

  // Fotos
  const days = Object.keys(byDay).sort();
  section('Fotos del día', plural(days.length, 'día', 'días'));
  if (days.length) {
    const per = 3, gap = 4, bw = (CW - gap * (per - 1)) / per, tsz = (bw - 1.5) / 2, bh = tsz + 7;
    let i = 0;
    for (const ds of days) {
      onStep(`Preparando fotos… ${i + 1}/${days.length}`);
      if (i % per === 0) { ensure(bh + 2); }
      const cx = M + (i % per) * (bw + gap), cy = y;
      font(8.5, true, MUTE); doc.text(C.sd(C.strDn(ds)), cx, cy + 3.5);
      for (let k = 0; k < people.length; k++) {
        const p = people[k], list = byDay[ds][p.id] || [], ph = list.sort((a, b2) => (a.attempt || 1) - (b2.attempt || 1)).slice(-1)[0];
        const px = cx + k * (tsz + 1.5), py = cy + 5;
        let ok = false;
        if (ph && urls[ph.path]) { try { doc.addImage(await thumb(urls[ph.path]), 'JPEG', px, py, tsz, tsz, undefined, 'FAST'); ok = true; } catch {} }
        if (!ok) { doc.setFillColor(...SOFT); doc.rect(px, py, tsz, tsz, 'F'); font(7, false, MUTE); doc.text(ph ? 'foto' : '—', px + tsz / 2, py + tsz / 2, { align: 'center' }); }
      }
      i++;
      if (i % per === 0) y += bh + 2;
    }
    if (i % per !== 0) y += bh + 2;
  } else empty('No hay fotos este mes.');

  // Pie de página
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) { doc.setPage(p); font(8, false, MUTE); doc.text(`Dúo · ${title}`, M, H - 8); doc.text(`${p} / ${n}`, W - M, H - 8, { align: 'right' }); }
  onStep('Listo');
  return doc.output('blob');
}
