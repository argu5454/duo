// Horarios (GTFS) y planificador de rutas (RAPTOR). Sin dependencias del navegador.
(function (g) {
  'use strict';
  function csv(text) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    const head = (rows.shift() || []).map(h => h.replace('\ufeff', '').trim());
    return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
  }
  const secs = t => { const p = t.split(':'); return p[0] * 3600 + p[1] * 60 + +p[2]; };
  function dist(a, b) {
    const k = Math.PI / 180, x = (b.lon - a.lon) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k;
    return Math.sqrt(x * x + y * y) * 6371000;
  }
  const walkSecs = m => Math.round(m * 1.3 / 1.25);   // calles: +30 %, 4,5 km/h

  function load(files) {
    const stops = {}, routes = {}, trips = {}, shapes = {}, dates = {};
    for (const s of csv(files['stops.txt']))
      stops[s.stop_id] = { id: s.stop_id, num: String(+String(s.stop_code).replace(/\D/g, '')), name: s.stop_name, lat: +s.stop_lat, lon: +s.stop_lon, lines: new Set() };
    for (const r of csv(files['routes.txt']))
      routes[r.route_id] = { id: r.route_id, code: r.route_short_name, name: r.route_long_name, color: '#' + (r.route_color || '555555'), ink: '#' + (r.route_text_color || 'ffffff') };
    for (const t of csv(files['trips.txt']))
      trips[t.trip_id] = { route: t.route_id, service: t.service_id, head: t.trip_headsign, shape: t.shape_id, st: [] };
    for (const x of csv(files['stop_times.txt'])) {
      const t = trips[x.trip_id];
      if (t && stops[x.stop_id]) t.st.push([+x.stop_sequence, x.stop_id, secs(x.arrival_time), secs(x.departure_time)]);
    }
    for (const t of Object.values(trips)) {
      t.st.sort((a, b) => a[0] - b[0]);
      const r = routes[t.route];
      if (r) for (const x of t.st) stops[x[1]].lines.add(r.code);
    }
    for (const d of csv(files['calendar_dates.txt'] || ''))
      if (d.exception_type === '1') (dates[d.date] = dates[d.date] || new Set()).add(d.service_id);
    for (const p of csv(files['shapes.txt'] || ''))
      (shapes[p.shape_id] = shapes[p.shape_id] || []).push([+p.shape_pt_sequence, +p.shape_pt_lat, +p.shape_pt_lon]);
    for (const k in shapes) shapes[k] = shapes[k].sort((a, b) => a[0] - b[0]).map(p => [p[1], p[2]]);
    const list = Object.values(stops), near = {};
    for (const a of list) near[a.id] = list.filter(b => b !== a && dist(a, b) <= 300).map(b => [b.id, walkSecs(dist(a, b))]);
    return { stops, routes, trips, shapes, dates, near, cache: {} };
  }

  const ymd = d => '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');

  // Viajes del día (y los de la víspera que pasan de medianoche), agrupados por recorrido idéntico.
  function patterns(db, date) {
    const key = ymd(date);
    if (db.cache[key]) return db.cache[key];
    const map = new Map();
    const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
    for (const [day, shift] of [[key, 0], [ymd(prev), 86400]]) {
      const on = db.dates[day];
      if (!on) continue;
      for (const t of Object.values(db.trips)) {
        if (!on.has(t.service) || t.st.length < 2 || (shift && t.st[t.st.length - 1][3] < 86400)) continue;
        const k = t.route + '|' + t.st.map(x => x[1]).join(',');
        if (!map.has(k)) map.set(k, { route: db.routes[t.route], stops: t.st.map(x => x[1]), trips: [] });
        map.get(k).trips.push({ head: t.head, shape: t.shape, arr: t.st.map(x => x[2] - shift), dep: t.st.map(x => x[3] - shift) });
      }
    }
    const pats = [...map.values()], by = {};
    pats.forEach((p, i) => {
      p.trips.sort((a, b) => a.dep[0] - b.dep[0]);
      p.stops.forEach((s, j) => (by[s] = by[s] || []).push([i, j]));
    });
    return (db.cache[key] = { pats, by });
  }

  // Una pasada RAPTOR: mejor llegada para 1, 2 y 3 autobuses.
  function raptor(db, day, from, to, t0) {
    const stops = Object.values(db.stops), egress = {}, best = {}, rounds = [{}];
    let marked = new Set();
    for (const s of stops) {
      const a = dist(from, s), b = dist(to, s);
      if (b <= 1200) egress[s.id] = walkSecs(b);
      if (a <= 1200) { rounds[0][s.id] = { t: t0 + walkSecs(a), type: 'start' }; best[s.id] = rounds[0][s.id].t; marked.add(s.id); }
    }
    const found = []; let target = Infinity;
    for (let k = 1; k <= 3; k++) {
      const last = rounds[k - 1], now = (rounds[k] = {}), queue = new Map(), rode = new Set();
      for (const s of marked) for (const [p, i] of day.by[s] || []) if (!queue.has(p) || i < queue.get(p)) queue.set(p, i);
      marked = new Set();
      for (const [pi, start] of queue) {
        const p = day.pats[pi]; let trip = null, board = -1;
        for (let i = start; i < p.stops.length; i++) {
          const s = p.stops[i];
          if (trip && trip.arr[i] < Math.min(best[s] ?? Infinity, target)) {
            now[s] = { t: trip.arr[i], type: 'bus', pat: p, trip, board, alight: i, prev: p.stops[board] };
            best[s] = trip.arr[i]; marked.add(s); rode.add(s);
          }
          const l = last[s];
          if (l) {
            const ready = l.t + (k > 1 && l.type === 'bus' ? 60 : 0);
            if (!trip || ready <= trip.dep[i]) {
              const n = p.trips.find(t => t.dep[i] >= ready);
              if (n && (!trip || n.dep[i] < trip.dep[i])) { trip = n; board = i; }
            }
          }
        }
      }
      for (const s of rode) for (const [o, w] of db.near[s]) {
        const t = now[s].t + w;
        if (now[s].type === 'bus' && t < Math.min(best[o] ?? Infinity, target)) { now[o] = { t, type: 'walk', prev: s }; best[o] = t; marked.add(o); }
      }
      let end = null;
      for (const s in egress) if (now[s] && now[s].t + egress[s] < target) { target = now[s].t + egress[s]; end = s; }
      if (end) found.push(build(db, rounds, k, end, from, to, t0, egress[end]));
      if (!marked.size) break;
    }
    return found;
  }

  function build(db, rounds, k, end, from, to, t0, egress) {
    const legs = []; let s = end, r = k;
    while (r > 0) {
      const l = rounds[r][s];
      if (l.type === 'walk') { legs.unshift({ walk: true, from: db.stops[l.prev], to: db.stops[s], dep: rounds[r][l.prev].t, arr: l.t }); s = l.prev; continue; }
      const p = l.pat;
      legs.unshift({ walk: false, route: p.route, head: l.trip.head, shape: l.trip.shape, from: db.stops[l.prev], to: db.stops[s],
        dep: l.trip.dep[l.board], arr: l.trip.arr[l.alight], stops: p.stops.slice(l.board, l.alight + 1).map(i => db.stops[i]) });
      s = l.prev; r--;
    }
    const first = legs[0], access = walkSecs(dist(from, first.from)), leave = first.dep - access;
    const arrive = legs[legs.length - 1].arr + egress;
    legs.unshift({ walk: true, from, to: first.from, dep: leave, arr: first.dep });
    legs.push({ walk: true, from: db.stops[end], to, dep: arrive - egress, arr: arrive });
    return { leave, arrive, firstDep: first.dep, access, transfers: k - 1, legs };
  }

  // opts: {date: Date, time: segundos, arriveBy: bool}
  function plan(db, from, to, opts) {
    const day = patterns(db, opts.date), all = new Map();
    let t = opts.arriveBy ? Math.max(0, opts.time - 7200) : opts.time;
    for (let n = 0; n < (opts.arriveBy ? 40 : 5); n++) {
      const got = raptor(db, day, from, to, t);
      if (!got.length) break;
      for (const j of got) if (!opts.arriveBy || j.arrive <= opts.time)
        all.set(j.legs.filter(l => !l.walk).map(l => l.route.code + l.dep + l.from.id).join('|'), j);
      if (opts.arriveBy && Math.min(...got.map(j => j.arrive)) > opts.time) break;
      t = Math.min(...got.map(j => j.firstDep - j.access)) + 60;
    }
    let js = [...all.values()];
    // fuera las opciones que otra mejora en todo
    js = js.filter(a => !js.some(b => b !== a && b.leave >= a.leave && b.arrive <= a.arrive && b.transfers <= a.transfers &&
      (b.leave > a.leave || b.arrive < a.arrive || b.transfers < a.transfers)));
    js.sort(opts.arriveBy ? (a, b) => b.leave - a.leave : (a, b) => a.arrive - b.arrive || a.transfers - b.transfers);
    return { walk: walkSecs(dist(from, to)), options: js.slice(0, 4) };
  }

  const api = { csv, load, plan, dist, walkSecs, ymd };
  if (typeof module !== 'undefined') module.exports = api; else g.Core = api;
})(this);
