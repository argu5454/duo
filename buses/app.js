'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hhmm = s => { s = ((s % 86400) + 86400) % 86400; return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0'); };
const mins = s => Math.max(1, Math.round(s / 60));
let db, tab = 'buses', picking = null, current = { from: null, to: null }, openStop = null;
const store = {
  get() { try { return JSON.parse(localStorage.getItem('favs')) || {}; } catch { return {}; } },
  set(v) { try { localStorage.setItem('favs', JSON.stringify(v)); } catch { say('No se ha podido guardar'); } }
};
const favs = () => Object.assign({ points: [], routes: [], stops: [] }, store.get());
const edit = fn => { const f = favs(); fn(f); store.set(f); drawFavs(); };

const map = L.map('map', { zoomControl: false }).setView([42.3439, -3.6969], 13);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap · Datos: Ayto. de Burgos' }).addTo(map);
const layer = L.layerGroup().addTo(map), busLayer = L.layerGroup().addTo(map), me = L.layerGroup().addTo(map);
const buses = new Map();

let sayTimer;
function say(text, keep) {
  clearTimeout(sayTimer);
  $('#status').textContent = text || ''; $('#status').hidden = !text;
  if (text && !keep) sayTimer = setTimeout(() => say(''), 4000);
}
async function puente(query) {
  if (!window.PUENTE) throw new Error('Falta configurar el puente');
  const r = await fetch(window.PUENTE + '?' + query, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('El Ayuntamiento no responde');
  return r;
}

// ---------- horarios: se guardan en el móvil y se renuevan cada 12 h ----------
async function loadSchedule() {
  say('Cargando horarios…', true);
  const box = await caches.open('horarios'), key = 'gtfs.zip';
  let res = await box.match(key);
  if (!res || Date.now() - +res.headers.get('x-at') > 43200000) {
    try {
      const buf = await (await puente('q=gtfs')).arrayBuffer();
      res = new Response(buf, { headers: { 'x-at': Date.now() } });
      await box.put(key, res.clone());
    } catch (e) { if (!res) throw e; }
  }
  const zip = fflate.unzipSync(new Uint8Array(await res.arrayBuffer()));
  const files = {};
  for (const n in zip) files[n] = new TextDecoder().decode(zip[n]);
  db = Core.load(files);
  const last = Object.keys(db.dates).sort().pop();
  say(last < Core.ymd(new Date()) ? 'Los horarios publicados han caducado' : '');
}

// ---------- autobuses en directo ----------
const byCode = code => Object.values(db.routes).find(r => r.code === code);
const tag = r => `<b class="tag" style="background:${esc(r.color)};color:${esc(r.ink)}">${esc(r.code)}</b>`;
const headsigns = () => db.heads || (db.heads = Object.fromEntries(Object.values(db.trips).map(t => [t.shape, t.head])));

async function refreshBuses() {
  if (!db || document.hidden) return;
  const sel = $('#line').value;
  const codes = sel ? [sel] : Object.values(db.routes).map(r => r.code);
  try {
    const list = await (await puente('q=buses&lines=' + codes.join(','))).json();
    if (sel !== $('#line').value) return;
    const seen = new Set();
    for (const b of list) {
      const r = byCode(b.line); if (!r) continue;
      const id = b.line + '-' + b.id; seen.add(id);
      const text = `Línea ${esc(r.code)} → ${esc(headsigns()['Route_' + b.ruta] || r.name)}<br><small>Autobús ${esc(b.id)}</small>`;
      let m = buses.get(id);
      if (!m) {
        m = L.marker([b.lat, b.lon], { icon: L.divIcon({ className: '', iconSize: [28, 28], html: `<div class="bus" style="width:28px;height:28px;background:${esc(r.color)};color:${esc(r.ink)}">${esc(r.code)}</div>` }) }).bindPopup(text).addTo(busLayer);
        buses.set(id, m);
      } else m.setLatLng([b.lat, b.lon]).setPopupContent(text);
    }
    for (const [id, m] of buses) if (!seen.has(id)) { busLayer.removeLayer(m); buses.delete(id); }
    $('#busInfo').textContent = `${seen.size} autobuses ahora · actualizado ${new Date().toLocaleTimeString('es-ES')}`;
  } catch (e) { $('#busInfo').textContent = e.message + '. Reintento en unos segundos.'; }
}

function drawLine() {
  layer.clearLayers(); buses.clear(); busLayer.clearLayers();
  const code = $('#line').value;
  if (code) {
    const r = byCode(code), shapes = new Set(), stops = new Set();
    for (const t of Object.values(db.trips)) if (t.route === r.id) { shapes.add(t.shape); t.st.forEach(x => stops.add(x[1])); }
    const all = [];
    for (const s of shapes) if (db.shapes[s]) { L.polyline(db.shapes[s], { color: r.color, weight: 4, opacity: .7 }).addTo(layer); all.push(...db.shapes[s]); }
    for (const id of stops) stopDot(db.stops[id], r.color);
    if (all.length) map.fitBounds(all);
  }
  refreshBuses();
}
function stopDot(s, color) {
  return L.circleMarker([s.lat, s.lon], { radius: 5, color, weight: 2, fillColor: '#fff', fillOpacity: 1 })
    .on('click', () => { if (!picking) { show('paradas'); viewStop(s.id); } }).bindTooltip(esc(s.name)).addTo(layer);
}

// ---------- paradas ----------
async function arrivals(s) {
  const data = await (await puente('q=parada&num=' + s.num)).json();
  const out = [];
  for (const n of data) for (const l of n.routeEstimationByNode || [])
    for (const v of l.publicEstimationVHExts || []) out.push({ line: l.line, dest: v.destination || l.destination, secs: +v.seconds });
  return out.sort((a, b) => a.secs - b.secs);
}
async function viewStop(id) {
  const s = db.stops[id]; if (!s) return;
  openStop = id; $('#stopList').innerHTML = '';
  const saved = favs().stops.includes(id);
  const head = `<h2>Parada ${esc(s.num)} · ${esc(s.name)}</h2><div class="row"><button id="favStop">${saved ? '★ Guardada' : '☆ Guardar'}</button></div>`;
  let body;
  try {
    const a = await arrivals(s);
    body = a.length ? '<ul class="list">' + a.map(x => `<li>${byCode(x.line) ? tag(byCode(x.line)) : esc(x.line)}<span>${esc(x.dest)}</span><b class="live">${x.secs < 60 ? 'llegando' : mins(x.secs) + ' min'}</b></li>`).join('') + '</ul>' : '<p class="muted">No hay autobuses previstos ahora.</p>';
  } catch (e) { body = `<p class="muted">${esc(e.message)}</p>`; }
  if (openStop !== id) return;
  $('#stopView').innerHTML = head + body;
  $('#favStop').onclick = () => { edit(f => { f.stops = f.stops.includes(id) ? f.stops.filter(x => x !== id) : [...f.stops, id]; }); viewStop(id); };
}
function findStops(q) {
  q = norm(q);
  return Object.values(db.stops).filter(s => s.num === q || norm(s.name).includes(q)).slice(0, 8);
}
const norm = t => t.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---------- ruta ----------
function setPlace(which, p) {
  current[which] = p; $('#' + which).value = p ? p.name : ''; $('#suggest').innerHTML = '';
}
function suggest(which) {
  const q = norm($('#' + which).value), items = [];
  current[which] = null;
  for (const p of favs().points) if (!q || norm(p.name).includes(q)) items.push({ ...p, label: '★ ' + p.name });
  if (q) for (const s of findStops(q)) items.push({ name: s.name, lat: s.lat, lon: s.lon, label: '🚏 ' + s.name });
  if (q.length > 2) items.push({ search: true, label: '🔎 Buscar la dirección «' + $('#' + which).value + '»' });
  list($('#suggest'), items, i => i.label, async i => {
    if (!i.search) return setPlace(which, { name: i.name, lat: i.lat, lon: i.lon });
    // buscador de direcciones de OpenStreetMap: solo al pulsar, no mientras se escribe
    try {
      const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=es&viewbox=-3.80,42.40,-3.60,42.29&bounded=1&q=' + encodeURIComponent($('#' + which).value);
      const found = await (await fetch(url)).json();
      if (!found.length) return say('No encuentro esa dirección en Burgos');
      list($('#suggest'), found, f => f.display_name.split(',').slice(0, 3).join(','), f => setPlace(which, { name: f.display_name.split(',').slice(0, 2).join(','), lat: +f.lat, lon: +f.lon }));
    } catch { say('El buscador de direcciones no responde'); }
  });
}
function list(ul, items, label, click, del) {
  ul.innerHTML = '';
  items.forEach((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${esc(label(it))}</span>` + (del ? '<button title="Borrar">✕</button>' : '');
    li.onclick = e => e.target.tagName === 'BUTTON' ? del(it, i) : click(it, i);
    ul.appendChild(li);
  });
}
function gps(done) {
  if (!navigator.geolocation) return say('Este navegador no da la ubicación');
  navigator.geolocation.getCurrentPosition(p => {
    const at = { name: 'Mi ubicación', lat: p.coords.latitude, lon: p.coords.longitude };
    me.clearLayers(); L.circleMarker([at.lat, at.lon], { radius: 7, color: '#fff', fillColor: '#1d6fe0', fillOpacity: 1 }).addTo(me);
    done(at);
  }, () => say('No tengo permiso para ver tu ubicación'), { enableHighAccuracy: true, timeout: 10000 });
}
function search() {
  const { from, to } = current;
  if (!from || !to) return say('Elige origen y destino de la lista');
  const mode = $('#mode').value;
  const d = mode === 'now' || !$('#when').value ? new Date() : new Date($('#when').value);
  const res = Core.plan(db, from, to, { date: d, time: d.getHours() * 3600 + d.getMinutes() * 60, arriveBy: mode === 'arr' });
  const box = $('#results'); box.innerHTML = '';
  if (res.walk <= 1500) box.innerHTML = `<p class="muted">Andando tardas unos ${mins(res.walk)} min.</p>`;
  if (!res.options.length) box.innerHTML += '<p>No hay autobús que te sirva a esa hora.</p>';
  res.options.forEach((j, n) => {
    const div = document.createElement('div'); div.className = 'card';
    const rides = j.legs.filter(l => !l.walk);
    div.innerHTML = `<b>${hhmm(j.leave)} → ${hhmm(j.arrive)}</b> · ${mins(j.arrive - j.leave)} min · ${j.transfers ? j.transfers + ' transbordo' + (j.transfers > 1 ? 's' : '') : 'directo'}<br>${rides.map(l => tag(l.route)).join(' › ')} <span class="live"></span><ol>` +
      j.legs.filter(l => !l.walk || l.arr - l.dep > 30).map(l => l.walk
        ? `<li>Anda ${mins(Core.walkSecs(Core.dist(l.from, l.to)))} min hasta ${esc(l.to.name)}</li>`
        : `<li>${hhmm(l.dep)} coge la ${esc(l.route.code)} (${esc(l.head)}) en ${esc(l.from.name)}; baja a las ${hhmm(l.arr)} en ${esc(l.to.name)} (${l.stops.length - 1} paradas)</li>`).join('') + '</ol>';
    div.onclick = () => drawJourney(j);
    box.appendChild(div);
    if (mode === 'now') arrivals(rides[0].from).then(a => {
      // solo si hay un autobús real a menos de 5 min de la hora prevista de ESTA opción
      const n = new Date(), nowS = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds();
      const x = a.find(v => v.line === rides[0].route.code && Math.abs(nowS + v.secs - rides[0].dep) <= 300);
      if (x) div.querySelector('.live').textContent = `en directo: llega en ${mins(x.secs)} min`;
    }).catch(() => {});
    if (!n) drawJourney(j);
  });
}
function drawJourney(j) {
  layer.clearLayers();
  const all = [];
  for (const l of j.legs) {
    let pts = [[l.from.lat, l.from.lon], [l.to.lat, l.to.lon]];
    if (!l.walk) {
      pts = l.stops.map(s => [s.lat, s.lon]);
      const sh = db.shapes[l.shape];
      if (sh) {
        const near = (s, a) => { let best = a, d = Infinity; for (let i = a; i < sh.length; i++) { const x = Core.dist(s, { lat: sh[i][0], lon: sh[i][1] }); if (x < d) { d = x; best = i; } } return best; };
        const a = near(l.from, 0), b = near(l.to, a);
        if (b > a) pts = sh.slice(a, b + 1);
      }
    }
    L.polyline(pts, l.walk ? { color: '#777', dashArray: '4 8' } : { color: l.route.color, weight: 6 }).addTo(layer);
    if (!l.walk) { stopDot(l.from, l.route.color); stopDot(l.to, l.route.color); }
    all.push(...pts);
  }
  map.fitBounds(all, { padding: [20, 20] });
}

// ---------- favoritos ----------
function drawFavs() {
  if (!db) return;
  const f = favs();
  list($('#favRoutes'), f.routes, r => r.name, r => { show('ruta'); setPlace('from', r.from); setPlace('to', r.to); $('#mode').value = 'now'; $('#when').hidden = true; search(); },
    (r, i) => confirm('¿Borrar esta ruta?') && edit(v => v.routes.splice(i, 1)));
  list($('#favPoints'), f.points, p => p.name, p => { show('ruta'); setPlace('to', p); gps(at => setPlace('from', at)); },
    (p, i) => confirm('¿Borrar este punto?') && edit(v => v.points.splice(i, 1)));
  list($('#favStops'), f.stops.filter(id => db.stops[id]), id => db.stops[id].name, id => { show('paradas'); viewStop(id); },
    id => edit(v => { v.stops = v.stops.filter(x => x !== id); }));
}

// ---------- navegación ----------
function show(name) {
  tab = name;
  $$('section').forEach(s => s.hidden = s.dataset.tab !== name);
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  busLayer[name === 'buses' ? 'addTo' : 'remove'](map);
  if (name === 'buses') drawLine();
  setTimeout(() => map.invalidateSize(), 0);
}
map.on('click', e => {
  if (!picking) return;
  const which = picking; picking = null; say('');
  const at = { lat: e.latlng.lat, lon: e.latlng.lng };
  if (which === 'point') {
    const name = prompt('Nombre del punto (Casa, Trabajo…)');
    if (name && name.trim()) edit(f => f.points.push({ ...at, name: name.trim().slice(0, 40) }));
  } else setPlace(which, { ...at, name: 'Punto del mapa' });
});

async function start() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  try { await loadSchedule(); } catch (e) { return say(e.message, true); }
  for (const r of Object.values(db.routes).sort((a, b) => a.code.localeCompare(b.code))) $('#line').add(new Option(r.code + ' · ' + r.name, r.code));
  $$('nav button').forEach(b => b.onclick = () => show(b.dataset.go));
  $('#line').onchange = drawLine;
  for (const w of ['from', 'to']) { $('#' + w).oninput = $('#' + w).onfocus = () => { if ($('#' + w).value !== (current[w] || {}).name) suggest(w); else $('#suggest').innerHTML = ''; }; }
  $$('[data-pick]').forEach(b => b.onclick = () => { picking = b.dataset.pick; say('Toca el mapa', true); });
  $$('[data-gps]').forEach(b => b.onclick = () => gps(at => setPlace(b.dataset.gps, at)));
  $('#mode').onchange = () => {
    $('#when').hidden = $('#mode').value === 'now';
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    if (!$('#when').value) $('#when').value = d.toISOString().slice(0, 16);
  };
  $('#swap').onclick = () => { const { from, to } = current; setPlace('from', to); setPlace('to', from); };
  $('#go').onclick = search;
  $('#saveRoute').onclick = () => {
    const { from, to } = current;
    if (!from || !to) return say('Elige origen y destino primero');
    const name = prompt('Nombre de la ruta', from.name + ' → ' + to.name);
    if (name && name.trim()) { edit(f => f.routes.push({ name: name.trim().slice(0, 60), from, to })); say('Ruta guardada'); }
  };
  $('#addPoint').onclick = () => { picking = 'point'; say('Toca el mapa donde quieras el punto', true); };
  $('#stopQ').oninput = () => {
    openStop = null; $('#stopView').innerHTML = '';
    list($('#stopList'), $('#stopQ').value.trim() ? findStops($('#stopQ').value) : [], s => s.num + ' · ' + s.name + ' (' + [...s.lines].join(', ') + ')', s => { viewStop(s.id); map.setView([s.lat, s.lon], 17); layer.clearLayers(); stopDot(s, '#8f1d2c'); });
  };
  drawFavs(); refreshBuses();
  setInterval(() => { if (tab === 'buses') refreshBuses(); }, 10000);
  setInterval(() => { if (tab === 'paradas' && openStop && !document.hidden) viewStop(openStop); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && tab === 'buses') refreshBuses(); });
}
start();
