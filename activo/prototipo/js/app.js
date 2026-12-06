// Activo · hábitos sanos en pareja. PROTOTIPO: todo se guarda solo en este navegador.
// Cada uno ve su parte; lo común se mide siempre contra el objetivo propio de cada uno.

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
const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('es-ES');
const uid = () => Math.random().toString(36).slice(2, 10);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const avg = (a) => (a.length ? sum(a) / a.length : null);
const DOWS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

/* ---------------- catálogos ---------------- */
const FEEL = [['energia', '⚡', 'Tener más energía'], ['dormir', '😴', 'Dormir mejor'], ['orden', '🍽️', 'Comer más ordenada'], ['fuerte', '💪', 'Sentirme más fuerte'], ['juntos', '👟', 'Moverme más con Guille'], ['humor', '😊', 'Estar de mejor humor']];
const LIKES = [['andar', '🚶‍♀️', 'Andar'], ['paseo', '🌳', 'Paseo por el parque'], ['recados', '🛍️', 'Recados andando'], ['escaleras', '🪜', 'Subir escaleras'], ['bailar', '💃', 'Bailar en casa'], ['baileJuego', '🎮', 'Bailar con un videojuego'], ['zumba', '🪩', 'Clase de baile'], ['estirar', '🧘‍♀️', 'Estiramientos'], ['yoga', '🌸', 'Yoga suave'], ['pilates', '🤸‍♀️', 'Pilates'], ['fuerzaCasa', '🎀', 'Fuerza suave en casa'], ['comba', '🪢', 'Comba'], ['hula', '⭕', 'Hula hoop'], ['patinar', '🛼', 'Patinar'], ['bici', '🚲', 'Bici tranquila'], ['estatica', '🚴‍♀️', 'Bici estática'], ['nadar', '🏊‍♀️', 'Nadar (en verano)'], ['padel', '🎾', 'Pádel o tenis'], ['voley', '🏐', 'Voleibol'], ['bolos', '🎳', 'Bolos'], ['roco', '🧗‍♀️', 'Rocódromo'], ['limpiar', '🧹', 'Limpiar con música'], ['perro', '🐶', 'Sacar a un perro'], ['juegos', '🕹️', 'Juegos con movimiento']];
const likeOf = (k) => LIKES.find((l) => l[0] === k) || (S('e').extra || []).map((x) => ['x_' + x, '⭐', x]).find((l) => l[0] === k) || GMOVES.find((l) => l[0] === k) || [k, '⭐', String(k).replace(/^x_/, '')];
const GMOVES = [['gym', '🏋️', 'Gimnasio'], ['krav', '🥋', 'Krav Magá'], ['bici', '🚴', 'Bici'], ['andar', '🚶', 'Paseo']];
const PLACES = [['casa', '🏠', 'En casa'], ['fuera', '🍽️', 'Fuera'], ['pedido', '🛵', 'Pedido']];
const GMEALS = [['cafe', '☕', 'Café'], ['desayuno', '🍳', 'Desayuno'], ['comida', '🍲', 'Comida'], ['merienda', '🥪', 'Merienda'], ['cena', '🌙', 'Cena'], ['extra', '➕', 'Extra']];
const SIZES = [['normal', 'Normal'], ['grande', 'Grande'], ['libre', 'Libre']];
const BREAKFAST = ['Tostada con tomate y jamón', 'Yogur con fruta y un puñado de cereales', 'Un plátano y un puñado de frutos secos', 'Tostada con aguacate y huevo', 'Colacao con galletas', 'Tostada con queso fresco y miel', 'Bizcocho casero y una pieza de fruta', 'Sándwich de pavo y queso'];
const DEF_NICKS = 'solecito, cariño, preciosa, bonita, mi vida, cielo, corazón, reina';
const nicks = () => (S('g').nicks || DEF_NICKS).split(',').map((x) => x.trim()).filter(Boolean);
const nick = (i = today()) => { const l = nicks(); return l[((i % l.length) + l.length) % l.length] || 'solecito'; };
const STICKERS = ['🍓', '🎀', '🌷', '🧁', '🐣', '☁️', '⭐', '🍡', '🌈', '🫧', '🍮', '🐰', '🌸', '🍑', '🦋', '🐱', '🍒', '🌼', '🐻', '🍰', '🐥', '💐', '🌙', '🍬', '🐹', '🫶', '🐼', '🧸', '🌟', '🍩'];
const LOVE = ['Cuidarte también es quererte 💗', '¡Bien hecho! Tu cuerpo te lo agradece 🌷', 'Paso a pasito, así se hace ✨', 'Hoy te has cuidado, eso cuenta mucho 🎀', 'Más energía a la vista ⚡', '¡Otra para la colección! 🧸', 'Eres constante y se nota 🌈', 'Un mimo para ti 🍓'];
const DINNERS = ['Hamburguesa casera con patatas al horno', 'Pizza casera con lo que haya en la nevera', 'Tortilla de patata con ensalada', 'Pollo al horno con verduras', 'Wok de pollo y verduras con arroz', 'Crema de calabaza y huevo a la plancha', 'Salmón con patata y brócoli', 'Fajitas o burritos caseros', 'Sopa de fideos con pollo', 'Pasta con atún y tomate', 'Lentejas con verduras', 'Huevos rotos con jamón y pimientos', 'Sándwich caliente de pavo y queso con fruta', 'Merluza en salsa verde con arroz', 'Poke casero de arroz, salmón y aguacate', 'Revuelto de setas y gambas con pan tostado'];
const WALKS = ['andar', 'paseo', 'recados', 'perro'];
const CAMINO = [[0, 'Burgos', 'Salís de casa 🏠'], [21, 'Hornillos del Camino', 'Primer pueblecito del Camino'], [40, 'Castrojeriz', 'Con su castillo en lo alto 🏰'], [64, 'Frómista', 'Una iglesia románica preciosa'], [83, 'Carrión de los Condes', '¡Ya en tierra de Palencia!'], [123, 'Sahagún', 'Mitad de la meseta'], [180, 'León', '¡León! La catedral de las vidrieras ✨'], [228, 'Astorga', 'Tierra de mantecadas 🧁'], [282, 'Ponferrada', 'El castillo templario 🛡️'], [332, 'O Cebreiro', '¡Galicia! Lo más alto del Camino ⛰️'], [377, 'Sarria', 'Donde empiezan los últimos 100 km'], [400, 'Portomarín', 'El pueblo junto al embalse'], [452, 'Melide', 'Parada obligada: pulpo 🐙'], [494, 'Santiago de Compostela', '¡Lo habéis conseguido! 🎉']];
const WHY = ['Comer al poco de despertarte mantiene estable tu energía y quita antojos de dulce por la tarde.', 'Andar un rato después de comer ayuda a tu cuerpo a aprovechar mejor lo que has comido.', 'La comida casera llena más y da una energía que dura más que la de la comida rápida.', 'Dormir bien regula el hambre: con sueño, el cuerpo pide más dulce y más rápido.', 'Un poco de fuerza en casa es como cambiarle el motor al cuerpo: funciona mejor todo el día, incluso descansando.', 'Comer a horas parecidas cada día enseña a tu cuerpo que puede confiar: deja de guardar «por si acaso».', 'La fruta y la verdura dan fibra: te sientes llena más tiempo y con la tripa más feliz.', 'Moverse con alguien que quieres hace que el cuerpo libere más sustancias del bienestar. ¡Doble premio!', 'El agua ayuda a distinguir hambre de sed: a veces el antojo era sed.', 'Los cambios por dentro llegan antes que los de fuera: primero energía y mejor sueño, luego lo demás.'];
const CHECK = [['energia', '⚡', 'Energía'], ['sueno', '😴', 'Sueño'], ['antojos', '🍬', 'Antojos bajo control'], ['fuerza', '💪', 'Me siento fuerte'], ['animo', '😊', 'Ánimo'], ['agusto', '🌷', 'A gusto conmigo']];
const LEVELS = ['Semillita', 'Plantita', 'Hojita', 'Botón de flor', 'Flor', 'Flor con brillo', 'Jardín'];
const PLATE = [['prot', '🍗', 'Proteína', 'carne, pescado, huevo, legumbre, queso…'], ['verde', '🥦', 'Verdura o fruta', ''], ['hidr', '🍞', 'Pan, arroz, pasta o patata', ''], ['grasa', '🫒', 'Aceite, aguacate o frutos secos', '']];
const fullPlate = (m) => { const p = m.plate || []; return ['prot', 'verde', 'hidr'].every((k) => p.includes(k)); };
const SWAPS = ['¿Antojo de hamburguesa? La casera con pan bueno y patatas al horno sabe igual de bien.', '¿Pizza? Una casera con base fina y lo que haya en la nevera: más rica y llena más.', '¿Algo dulce? Yogur con chocolate negro y fruta, o un bizcocho casero.', '¿Comida rápida? Un wrap de pollo, lechuga y salsa de yogur se hace en 10 minutos.'];
const PLANS = ['Cena casera juntos con peli y manta', 'Paseo largo por el Espolón y chocolate caliente', 'Cocinar juntos una receta nueva', 'Tarde de bailar en casa con vuestra lista', 'Brunch el domingo en un sitio bonito'];
// Botones de proteína: proteína por 100 ml / 100 g, o por unidad. La cantidad se ajusta al apuntar y se recuerda.
const DEF_BUTTONS = [['Café con leche (termo)', '☕', 'ml', 3.3, 400], ['Colacao', '🍫', 'ml', 3.6, 300], ['Leche', '🥛', 'ml', 3.3, 250], ['Pechuga de pollo', '🍗', 'g', 23, 150], ['Huevos', '🥚', 'ud', 6.5, 2], ['Lata de atún', '🐟', 'ud', 19, 1], ['Yogur proteico', '🥄', 'ud', 15, 1], ['Batido de proteína (cacito)', '🥤', 'ud', 24, 1], ['Plato de lentejas', '🍲', 'ud', 18, 1], ['Ternera', '🥩', 'g', 26, 150], ['Salmón o merluza', '🐠', 'g', 20, 150], ['Jamón', '🥓', 'g', 30, 60], ['Queso fresco batido', '🧀', 'g', 9, 250], ['Pan', '🍞', 'g', 9, 80], ['Arroz o pasta (cocido)', '🍝', 'g', 3.5, 250], ['Bocadillo de pavo', '🥪', 'ud', 20, 1]];
const UNITS = { ml: ['ml', [200, 300, 400, 500, 750]], g: ['g', [50, 100, 150, 200, 250]], ud: ['ud.', [1, 2, 3, 4]] };
const protOf = (b, amt) => Math.round(b.unit === 'ud' ? b.per * amt : (b.per * amt) / 100);
const amtTxt = (b, amt) => `${f1(amt)} ${UNITS[b.unit][0]}`;

/* ---------------- datos (prototipo: localStorage, imitando los permisos del servidor) ---------------- */
const KEY = 'activo.demo.v3';
function seed() {
  const now = Date.now(), t = today(), db = { me: 'e', settings: { e: { onboarded: false }, g: { protein: 170, kcal: 2500 } }, meals: [], moves: [], prot: [], gsize: [], weights: [], buttons: [], petalo: [] };
  db.buttons = DEF_BUTTONS.map(([label, emoji, unit, per, amt], i) => ({ id: uid(), user_id: 'g', label, emoji, unit, per, amt, uses: 20 - i }));
  const slots = ['despertar', 'comida', 'merienda', 'cena'];
  for (let k = 1; k <= 20; k++) {
    const n = t - k, at = new Date(n * DAY + 14 * 36e5).toISOString();
    slots.forEach((s, i) => { if ((k * 7 + i * 3) % 5 !== 0) db.meals.push({ id: uid(), user_id: 'e', day: ds(n), slot: s, place: ['casa', 'casa', 'fuera', 'pedido', 'casa', null][(k + i) % 6], photo: null, shared: false, at }); });
    if (k % 3 === 0) db.moves.push({ id: uid(), user_id: 'e', day: ds(n), kind: 'andar', together: k % 2 === 0, at });
    if (k % 7 !== 0) db.moves.push({ id: uid(), user_id: 'g', day: ds(n), kind: k % 7 === 2 || k % 7 === 4 ? 'krav' : 'gym', together: false, at });
    for (const [m, g] of [['desayuno', 25], ['comida', 45], ['merienda', 20], ['cena', 40 + (k % 4) * 10]]) db.prot.push({ id: uid(), user_id: 'g', day: ds(n), meal: m, g, label: 'Varios', at });
    if (k % 5 === 0) db.gsize.push({ user_id: 'g', day: ds(n), meal: 'cena', size: k % 10 ? 'grande' : 'libre' });
    if ([1, 3, 5].includes(dow(n))) db.weights.push({ id: uid(), user_id: 'g', at: new Date(n * DAY + 13.6 * 36e5).toISOString(), kg: +(83.9 - (20 - k) * 0.045 + ((k * 37) % 7 - 3) / 10).toFixed(1) });
    for (const u of ['e', 'g']) db.petalo.push({ user_id: u, day: ds(n), energy: 1 + (k * (u === 'e' ? 3 : 2)) % 5, water: 3 + (k * (u === 'e' ? 5 : 3)) % 6 });
  }
  db.checks = [{ user_id: 'e', day: ds(t - 21), v: { energia: 2, sueno: 2, antojos: 2, fuerza: 2, animo: 3, agusto: 2 } }];
  db.moves.forEach((m) => { if (m.kind === 'andar') m.km = 2.4; });
  if (db.weights.length) { Object.assign(db.weights[0], { fat: 21, muscle: 75, bone: 4, water: 55.9 }); Object.assign(db.weights[db.weights.length - 1], { fat: 22, muscle: 75, bone: 4, water: 55.4 }); }
  return db;
}
let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!db) { db = seed(); save(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('El navegador no deja guardar más (prueba con fotos más pequeñas)'); } }
const ME = () => db.me;
const isE = () => ME() === 'e';
// Lo que cada uno puede leer. En la versión real esto lo impide la base de datos (RLS), no la pantalla.
function read(t) {
  const rows = db[t] || [];
  if (isE()) { if (['prot', 'gsize', 'weights', 'buttons'].includes(t)) return []; return rows.filter((r) => t === 'meals' ? r.user_id === 'e' : true); }
  if (t === 'meals') return rows.map((r) => (r.shared ? r : { ...r, photo: null }));
  return rows;
}
const S = (u) => db.settings[u] || (db.settings[u] = {});

/* ---------------- lógica ---------------- */
function defaultSlots(wake) {
  const h = (x) => { const m = Math.round(x * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  if (wake >= 11) return [['despertar', '☕', 'Al despertar', h(wake + 0.5), true], ['comida', '🍲', 'Comida', h(Math.max(wake + 2.5, 15)), true], ['merienda', '🧁', 'Merienda', h(Math.max(wake + 5.5, 18.5)), true], ['cena', '🌙', 'Cena', h(Math.max(wake + 8.5, 21.5)), true], ['noche', '🍪', 'Algo antes de dormir', '00:30', false]];
  return [['despertar', '☕', 'Desayuno', h(wake + 0.5), true], ['media', '🍎', 'Media mañana', h(wake + 3), false], ['comida', '🍲', 'Comida', '14:30', true], ['merienda', '🧁', 'Merienda', '18:00', true], ['cena', '🌙', 'Cena', '21:30', true]];
}
const eSlots = () => (S('e').slots || defaultSlots(13)).filter((s) => s[4]);
const mealsOn = (n) => read('meals').filter((m) => m.day === ds(n));
const careDay = (n) => mealsOn(n).filter((m) => m.slot !== 'extra').length >= Math.min(3, eSlots().length);
const togetherOn = (n) => read('moves').some((m) => m.day === ds(n) && m.together);
const activeOn = (u, n) => read('moves').some((m) => m.day === ds(n) && (m.user_id === u || m.together));
const protOn = (n) => sum(read('prot').filter((p) => p.day === ds(n)).map((p) => p.g));
const weekDays = (n = today()) => { const m = monday(n); return [0, 1, 2, 3, 4, 5, 6].map((i) => m + i).filter((x) => x <= today()); };
function weekStats(n = today()) {
  const d = weekDays(n);
  const care = d.filter(careDay).length, eAct = d.filter((x) => activeOn('e', x)).length, gAct = d.filter((x) => activeOn('g', x)).length;
  const pt = S('g').protein || 170;
  const protDays = db.prot.filter((p) => d.map(ds).includes(p.day)).reduce((o, p) => (o[p.day] = (o[p.day] || 0) + p.g, o), {});
  const pDays = Object.values(protDays).filter((v) => v >= pt * 0.9).length;
  const together = db.moves.filter((m) => m.together && d.map(ds).includes(m.day)).length;
  const ePct = (Math.min(care / 4, 1) + Math.min(eAct / 3, 1)) / 2, gPct = (Math.min(pDays / 5, 1) + Math.min(gAct / 5, 1)) / 2;
  const bar = Math.min(100, Math.round(((ePct + gPct) / 2) * 80 + together * 10));
  const home = db.meals.filter((m) => m.user_id === 'e' && m.place === 'casa' && d.map(ds).includes(m.day)).length;
  const wk = db.meals.filter((m) => m.user_id === 'e' && m.slot !== 'extra' && d.map(ds).includes(m.day));
  const colors = wk.filter((m) => (m.plate || []).includes('verde')).length, full = wk.filter(fullPlate).length;
  return { full, colors, care, eAct, gAct, pDays, together, ePct, gPct, bar, home };
}
const totalCare = () => { const days = new Set(db.meals.filter((m) => m.user_id === 'e').map((m) => m.day)); return [...days].filter((d) => careDay(dsN(d))).length + new Set(db.moves.filter((m) => m.user_id === 'e' || m.together).map((m) => m.day)).size; };
const level = () => Math.min(LEVELS.length - 1, Math.floor(totalCare() / 8));
const caminoKm = () => sum(db.moves.filter((m) => m.km).map((m) => m.km));
const caminoAt = (km) => { let i = 0; while (i < CAMINO.length - 1 && CAMINO[i + 1][0] <= km) i++; return i; };
const checks = () => (db.checks || []).filter((c) => c.user_id === 'e').sort((a, b) => a.day.localeCompare(b.day));
const needCheck = () => { const c = checks().at(-1); return !c || today() - dsN(c.day) >= 14; };
const eActions = () => db.meals.filter((m) => m.user_id === 'e' && m.slot !== 'extra').length + db.meals.filter((m) => m.user_id === 'e' && m.slot !== 'extra' && fullPlate(m)).length + db.moves.filter((m) => m.user_id === 'e').length;
const stickersOwned = () => Math.max(0, Math.min(STICKERS.length, Math.floor((eActions() - (S('e').base || 0)) / 3)));
const toNext = () => 3 - ((eActions() - (S('e').base || 0)) % 3);
function weeksWon() { let w = 0; for (let m = monday(today()) - 7; m > today() - 120; m -= 7) if ([0, 1, 2, 3, 4, 5, 6].filter((i) => careDay(m + i)).length >= 4) w++; return w; }

/* ---------------- arranque y navegación ---------------- */
let view = 'hoy', gMeal = null;
const TABS = () => isE() ? [['hoy', '🌸', 'Hoy'], ['juntos', '💞', 'Juntos'], ['pegatinas', '🎀', 'Pegatinas'], ['ajustes', '⚙️', 'Ajustes']]
  : [['hoy', '🌱', 'Hoy'], ['progreso', '📈', 'Progreso'], ['juntos', '💞', 'Juntos'], ['eva', '💗', 'Eва'], ['ajustes', '⚙️', 'Ajustes']];
const appSw = (c) => `<nav class="appsw ${c}" aria-label="Cambiar de app"><a href="../../?demo"><span aria-hidden="true">💞</span> Dúo</a><a href="../../diario/?demo"><span aria-hidden="true">🌸</span> Pétalo</a><a href="./" aria-current="page"><span aria-hidden="true">👟</span> Activo</a></nav>`;
const demoBar = () => `<div class="demo">🧪 Prototipo con datos de prueba · ver como: <button data-act="as" data-u="g" aria-pressed="${!isE()}">Guille</button><button data-act="as" data-u="e" aria-pressed="${isE()}">Eва</button><button data-act="reset">Reiniciar</button></div>`;
function route() { const h = location.hash.slice(1); view = TABS().some((t) => t[0] === h) ? h : 'hoy'; render(); window.scrollTo(0, 0); }
function render() {
  document.documentElement.dataset.who = ME();
  const nav = TABS().map(([k, e, l]) => `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}><span aria-hidden="true">${e}</span>${esc(l)}</a>`).join('');
  $('#tabs').innerHTML = nav; $('#tabs').style.gridTemplateColumns = `repeat(${TABS().length},1fr)`; $('#sideLinks').innerHTML = nav; $('#sideSw').innerHTML = appSw('d');
  if (isE() && !S('e').onboarded) { $('#view').innerHTML = demoBar() + vOnboarding(); return; }
  const v = { hoy: isE() ? vEHoy : vGHoy, juntos: vJuntos, pegatinas: vStickers, ajustes: vAjustes, progreso: vProgreso, eva: vPanelEva }[view] || vGHoy;
  $('#view').innerHTML = appSw('m') + demoBar() + v();
}

/* ---------------- mascota (original) ---------------- */
const mascot = (mood = 'happy', lv = isE() ? level() : 1) => `<svg viewBox="0 0 100 100" aria-hidden="true">${lv >= 2 ? '<path d="M50 22c-8-6-20-4-22 2 8 4 16 3 22-2zM50 22c8-6 20-4 22 2-8 4-16 3-22-2z" fill="#8fd09c"/>' : ''}${lv >= 4 ? '<g transform="translate(50 12)"><circle r="5" fill="#ffd166"/>' + [0, 72, 144, 216, 288].map((a) => `<ellipse rx="4" ry="7" transform="rotate(${a}) translate(0 -8)" fill="#f7a8c0"/>`).join('') + '<circle r="4" fill="#ffd166"/></g>' : ''}${lv >= 5 ? '<text x="10" y="30" font-size="12">✨</text><text x="80" y="45" font-size="10">✨</text>' : ''}<path d="M50 22c-3-10-12-14-18-12 2 8 9 13 18 12z" fill="#9fd8a8"/><path d="M50 22c3-10 12-14 18-12-2 8-9 13-18 12z" fill="#b7e4c0"/><ellipse cx="50" cy="60" rx="34" ry="30" fill="#ffd6e2"/><ellipse cx="50" cy="66" rx="22" ry="17" fill="#fff0f5"/><circle cx="38" cy="56" r="3.4" fill="#5a3442"/><circle cx="62" cy="56" r="3.4" fill="#5a3442"/><ellipse cx="31" cy="64" rx="5" ry="3" fill="#f7a8c0"/><ellipse cx="69" cy="64" rx="5" ry="3" fill="#f7a8c0"/>${mood === 'happy' ? '<path d="M45 63q5 5 10 0" stroke="#5a3442" stroke-width="2.4" fill="none" stroke-linecap="round"/>' : '<circle cx="50" cy="64" r="2.4" fill="#5a3442"/>'}<path d="M66 33l9-5v12zM66 33l-6-6v12z" fill="#c3a9ec"/><circle cx="66" cy="33" r="3" fill="#a88ad8"/></svg>`;

/* ---------------- Eva · Hoy ---------------- */
function greeting() {
  const h = new Date().getHours(), kind = S('e').tone !== 'neutro';
  const t = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  return kind ? `${t}, ${nick()}` : t;
}
function vEHoy() {
  const t = today(), meals = mealsOn(t), w = weekStats();
  const slotHtml = eSlots().map(([k, e, l, time]) => {
    const m = meals.find((x) => x.slot === k), pl = m && PLACES.find((p) => p[0] === m.place);
    return `<div class="meal ${m ? 'done' : ''}"><div class="ic">${e}</div><div class="tx"><b>${esc(l)}</b><span class="small mute">${m ? `Hecho a las ${hhmm(m.at)}${pl ? ' · ' + pl[1] : ''}` : `hacia las ${time}`}</span></div>${m && m.photo ? `<img src="${m.photo}" alt="">` : ''}<button class="tick" data-act="${m ? 'mealEdit' : 'meal'}" data-slot="${k}" aria-label="${m ? 'Cambiar' : 'Marcar'} ${esc(l)}">${m ? '✓' : '♡'}</button></div>`;
  }).join('');
  const idea = BREAKFAST[t % BREAKFAST.length];
  const moves = read('moves').filter((m) => m.day === ds(t) && (m.user_id === 'e' || m.together));
  const likes = [...(S('e').likes || ['andar', 'bailar']), ...(S('e').extra || []).map((x) => 'x_' + x)].map(likeOf);
  return `<div class="hello">${mascot()}<div><h1>${greeting()}</h1><p class="mute b small">Tu mascota: <b>${LEVELS[level()]}</b> · crece cada vez que te cuidas 🌱</p></div></div>
  <div class="grid">
  <section class="card kawaii"><h2>🍓 Tus comidas de hoy</h2>
    ${!meals.some((m) => m.slot === 'despertar') ? `<div class="mission"><b>☕ Misión de la mañana: café + algo</b><div class="small">Idea de hoy: ${esc(idea)}. Así llegas con más energía a la comida.</div></div>` : ''}
    ${meals.some((m) => m.place === 'pedido' || m.place === 'fuera') ? `<div class="mission" style="background:linear-gradient(135deg,#f1ecff,#ffeef4);border-color:#e3d7fb"><b>💡 Para la próxima</b><div class="small">${SWAPS[today() % SWAPS.length]}</div></div>` : ''}
    ${slotHtml}
    ${meals.filter((m) => m.slot === 'extra').map((m) => { const pl = PLACES.find((p) => p[0] === m.place); return `<div class="meal done"><div class="ic">🍬</div><div class="tx"><b>Algo entre horas</b><span class="small mute">a las ${hhmm(m.at)}${pl ? ' · ' + pl[1] : ''}</span></div>${m.photo ? `<img src="${m.photo}" alt="">` : ''}<button class="tick" data-act="mealEdit" data-slot="extra" data-id="${m.id}" aria-label="Cambiar">✓</button></div>`; }).join('')}
    <button class="btn2 btn-wide" data-act="meal" data-slot="extra">🍬 Algo entre horas</button>
    <p class="small mute" style="margin:6px 0 0">Toca el corazón cuando comas 💗 Si picas algo fuera de tus horas, apúntalo también, sin más.</p></section>
  <section class="card kawaii"><h2>👟 Moverme</h2><div class="chips">${likes.map(([k, e, l]) => `<button class="chip" data-act="move" data-k="${k}">${e} ${esc(l)}</button>`).join('')}<button class="chip" data-act="moreMoves">➕ Otra</button></div>
    ${moves.length ? `<ul class="lst">${moves.map((m) => `<li>${likeOf(m.kind)[1]} ${esc(likeOf(m.kind)[2])}${m.together ? ' · con Guille 💞' : ''}</li>`).join('')}</ul>` : '<p class="small mute" style="margin:8px 0 0">Cualquier rato cuenta igual, sola o con Guille.</p>'}</section>
  <section class="card kawaii"><h2>🌷 Tu semana</h2>
    <div class="small b mute">Días que te has cuidado (tu meta: 4)</div><div class="flowers">${weekDaysAll().map((n) => `<span class="${careDay(n) ? 'on' : ''}" title="${DOWS[dow(n)]}">🌸</span>`).join('')}</div>
    <div class="row sb" style="margin-top:10px"><span class="b">🏠 Comidas de casa esta semana</span><span class="big">${w.home}</span></div>
    <div class="row sb"><span class="b">⭐ Platos completos</span><span class="big">${w.full}</span></div>
    <div class="row sb"><span class="b">🥦 Comidas con verdura o fruta</span><span class="big">${w.colors}</span></div>
    <div class="row sb"><span class="b">🏆 Semanas ganadas</span><span class="big">${weeksWon()}</span></div>
    <div class="small b mute" style="margin-top:8px">💞 Barra de pareja</div><div class="bar"><i style="width:${w.bar}%"></i></div></section>
  ${needCheck() ? `<section class="card kawaii"><h2>🌷 ¿Cómo te sientes estas semanas?</h2><p class="small">Un minuto cada dos semanas. Así verás cómo vas cambiando por dentro.</p><button class="btn" data-act="check">Responder</button></section>` : ''}
  ${evoCard()}
  <section class="card kawaii"><h2>🐚 Vuestro Camino de Santiago</h2>${caminoCard()}</section>
  <section class="card"><h2>💡 Por qué funciona</h2><p style="margin:0">${WHY[today() % WHY.length]}</p></section>
  <section class="card kawaii"><h2>🎀 Pegatinas</h2><p class="small">Llevas <b>${stickersOwned()}</b> de ${STICKERS.length}. ${toNext()} ${toNext() === 1 ? 'cuidado más' : 'cuidados más'} para la siguiente 🎁</p><a class="btn2" href="#pegatinas" style="display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:999px;font-weight:800;text-decoration:none">Ver álbum</a></section>
  </div>`;
}
const weekDaysAll = () => { const m = monday(today()); return [0, 1, 2, 3, 4, 5, 6].map((i) => m + i); };

function caminoCard() {
  const km = caminoKm(), i = caminoAt(km), next = CAMINO[i + 1], pct = Math.min(100, km / CAMINO.at(-1)[0] * 100);
  return `<p class="small" style="margin:0">Salís desde Burgos y cada paseo, tuyo o juntos, os acerca a Santiago.</p><div class="bar" style="margin:10px 0 6px"><i style="width:${pct}%"></i></div>
    <p class="b" style="margin:0">📍 ${esc(CAMINO[i][1])} · ${f1(km)} km</p>${next ? `<p class="small mute" style="margin:2px 0 0">Siguiente parada: ${esc(next[1])}, a ${f1(next[0] - km)} km</p>` : ''}`;
}
function evoCard() {
  const c = checks(); if (c.length < 2) return '';
  const a = c[0], b = c.at(-1), up = CHECK.filter(([k]) => (b.v[k] || 0) > (a.v[k] || 0));
  return `<section class="card kawaii"><h2>📈 Cómo has cambiado desde que empezaste</h2>${CHECK.map(([k, e, l]) => { const d = (b.v[k] || 0) - (a.v[k] || 0); return `<div class="pct"><span class="who small" style="width:130px">${e} ${l}</span><div class="bar"><i style="width:${(b.v[k] || 0) * 20}%"></i></div><b class="small">${d > 0 ? '▲ mejor' : d < 0 ? '▼' : '='}</b></div>`; }).join('')}
    ${up.length ? `<p class="b small" style="margin:6px 0 0">✨ Has mejorado en ${up.length} de ${CHECK.length}. Esto es lo que se nota primero, antes que nada más.</p>` : ''}</section>`;
}
function checkSheet() {
  const v = {};
  modal(`<h2>🌷 ¿Cómo te sientes estas semanas?</h2><p class="small mute">Sin respuestas buenas ni malas.</p>${CHECK.map(([k, e, l]) => `<div class="small b" style="margin-top:10px">${e} ${l}</div><div class="seg" data-k="${k}">${[1, 2, 3, 4, 5].map((n) => `<button data-n="${n}">${['😣', '😕', '😐', '🙂', '😍'][n - 1]}</button>`).join('')}</div>`).join('')}<div class="foot"><button class="btn" id="ok">Guardar</button></div>`, (m) => {
    m.querySelectorAll('.seg').forEach((sg) => sg.querySelectorAll('button').forEach((b) => (b.onclick = () => { v[sg.dataset.k] = +b.dataset.n; sg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); })));
    m.querySelector('#ok').onclick = () => { (db.checks = db.checks || []).push({ user_id: 'e', day: ds(today()), v }); save(); closeModal(); render(); toast('¡Gracias! En dos semanas vemos cómo cambia 🌷'); };
  });
}
function mealSheet(slot, existing) {
  const s = slot === 'extra' ? ['extra', '🍬', 'Algo entre horas'] : eSlots().find((x) => x[0] === slot) || [slot, '🍽️', slot];
  let place = existing?.place || null, photo = existing?.photo || null, plate = [...(existing?.plate || [])]; const shared = !!S('e').sharePhotos;
  modal(`<h2>${s[1]} ${esc(s[2])}</h2><p class="small mute">¿Dónde? (si quieres decirlo)</p>
    <div class="chips" id="pl">${PLACES.map(([k, e, l]) => `<button class="chip" data-p="${k}" aria-pressed="${place === k}">${e} ${l}</button>`).join('')}</div>
    <p class="small mute" style="margin:12px 0 4px">¿Qué llevaba? (si te apetece) · con los tres primeros es un ⭐ plato completo</p><div class="chips" id="plt">${PLATE.map(([k, e, l]) => `<button class="chip" data-k="${k}" aria-pressed="${plate.includes(k)}">${e} ${l}</button>`).join('')}</div>
    <label class="f-l">Foto (opcional)</label><input type="file" accept="image/*" id="ph" class="f"><div id="phv">${photo ? `<img src="${photo}" style="width:90px;border-radius:16px;margin-top:8px">` : ''}</div>
    <div class="foot">${existing ? '<button class="danger" id="del">Quitar</button>' : ''}<button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">${existing ? 'Guardar' : 'Hecho ♡'}</button></div>`, (m) => {
    m.querySelectorAll('#pl button').forEach((b) => (b.onclick = () => { place = place === b.dataset.p ? null : b.dataset.p; m.querySelectorAll('#pl button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.p === place)); }));
    m.querySelector('#ph').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; photo = await shrink(f); m.querySelector('#phv').innerHTML = `<img src="${photo}" style="width:90px;border-radius:16px;margin-top:8px">`; };
    m.querySelectorAll('#plt button').forEach((x) => (x.onclick = () => { const k = x.dataset.k; plate = plate.includes(k) ? plate.filter((y) => y !== k) : [...plate, k]; x.setAttribute('aria-pressed', plate.includes(k)); }));
    m.querySelector('#cx').onclick = closeModal;
    if (existing) m.querySelector('#del').onclick = () => { db.meals = db.meals.filter((x) => x.id !== existing.id); save(); closeModal(); render(); };
    m.querySelector('#ok').onclick = () => {
      if (existing) Object.assign(db.meals.find((x) => x.id === existing.id), { place, photo, shared, plate });
      else db.meals.push({ id: uid(), user_id: 'e', day: ds(today()), slot, place, photo, shared, plate, at: new Date().toISOString() });
      save(); closeModal(); if (slot === 'extra') { render(); toast('Apuntado ✓'); } else afterCare();
    };
  });
}
function moveSheet(k) {
  const l = likeOf(k);
  const walk = WALKS.includes(k); let km = 0;
  modal(`<h2>${l[1]} ${esc(l[2])}</h2>${walk ? `<p class="small b mute">¿Cuánto rato, más o menos? (para avanzar en vuestro Camino 🐚)</p><div class="chips" id="dur">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 h'], [90, '1 h y media o más']].map(([v, t]) => `<button class="chip" data-v="${v}">${t}</button>`).join('')}</div>` : ''}<p>¿Lo has hecho con ${isE() ? 'Guille' : 'Eва'}?</p><div class="foot"><button class="btn2" id="solo">${isE() ? 'Sola' : 'Solo'}</button><button class="btn" id="jun">Juntos 💞</button></div>`, (m) => {
    m.querySelectorAll('#dur button').forEach((b) => (b.onclick = () => { km = Math.round(+b.dataset.v * 0.08 * 10) / 10; m.querySelectorAll('#dur button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    const go = (together) => { const before = caminoAt(caminoKm()); db.moves.push({ id: uid(), user_id: ME(), day: ds(today()), kind: k, together, km, at: new Date().toISOString() }); const after = caminoAt(caminoKm()); if (after > before) setTimeout(() => modal(`<div class="pop"><div class="s">🐚</div><h2>¡Habéis llegado a ${esc(CAMINO[after][1])}!</h2><p>${esc(CAMINO[after][2])}</p><button class="btn" data-act="closeM">¡Seguimos! 👣</button></div>`), 900); save(); closeModal(); if (isE()) afterCare(); else { render(); toast(together ? '¡Juntos cuenta doble en la barra! 💞' : 'Apuntado 💪'); } };
    m.querySelector('#solo').onclick = () => go(false); m.querySelector('#jun').onclick = () => go(true);
  });
}
function afterCare() {
  render();
  if (toNext() === 3 && stickersOwned() >= 1 && stickersOwned() <= STICKERS.length) {
    const s = STICKERS[stickersOwned() - 1];
    modal(`<div class="pop"><div class="s">${s}</div><h2 style="margin-top:8px">¡Pegatina nueva!</h2><p>${LOVE[eActions() % LOVE.length]}</p><button class="btn" id="ok">¡Bien! ✨</button></div>`, (m) => { m.querySelector('#ok').onclick = closeModal; });
  } else toast(LOVE[eActions() % LOVE.length]);
}
function vStickers() {
  const n = stickersOwned();
  return `<h1 class="hand" style="font-size:38px;color:var(--pinkInk)">Álbum de pegatinas</h1><p class="mute b small">Cada 3 cuidados sale una sorpresa. Las comidas a tu hora y los ratos moviéndote cuentan uno; los platos completos ⭐ cuentan doble.</p>
  <div class="stk">${STICKERS.map((s, i) => `<div class="${i < n ? '' : 'no'}">${i < n ? s : '?'}</div>`).join('')}</div>`;
}

/* ---------------- Guille · Hoy ---------------- */
function vGHoy() {
  const t = today(), tg = S('g').protein || 170, got = protOn(t), rows = read('prot').filter((p) => p.day === ds(t));
  const h = new Date().getHours(); if (!gMeal) gMeal = h < 12 ? 'desayuno' : h < 17 ? 'comida' : h < 20 ? 'merienda' : 'cena';
  const btns = [...read('buttons')].sort((a, b) => b.uses - a.uses);
  const size = read('gsize').find((x) => x.day === ds(t))?.size;
  const left = tg - got, sugg = left > 25 && h >= 18 ? suggest(left, btns) : '';
  const ws = read('weights').sort((a, b) => b.at.localeCompare(a.at)), last = ws[0];
  const wkAvg = avg(ws.filter((w) => dn(w.at) >= monday(t)).map((w) => w.kg));
  const moves = read('moves').filter((m) => m.day === ds(t) && (m.user_id === 'g' || m.together));
  return `<div class="hello">${mascot()}<div><h1>Hola, Guille</h1><p class="mute b small">Objetivo: ${tg} g de proteína · unas ${S('g').kcal || 2500} kcal</p></div></div>
  <div class="grid">
  <section class="card"><div class="row sb"><h2>🥩 Proteína de hoy</h2><span class="big">${got}<span class="small mute"> / ${tg} g</span></span></div>
    <div class="bar blue"><i style="width:${Math.min(100, got / tg * 100)}%"></i></div>
    ${sugg ? `<p class="small b" style="margin:8px 0 0">💡 Te faltan ${left} g: ${sugg}</p>` : ''}
    <div class="quickg" style="margin-top:12px">${btns.map((b) => `<button data-act="prot" data-id="${b.id}">${b.emoji} ${esc(b.label)}<small>${amtTxt(b, b.amt)} ≈ ${protOf(b, b.amt)} g</small></button>`).join('')}<button data-act="protOther">✏️ Otro<small>escribir gramos</small></button><button data-act="newBtn">➕ Nuevo botón<small>para lo que comes a menudo</small></button></div>
    <div class="small b mute" style="margin-top:12px">¿Cómo ha sido el día de comida? (opcional)</div><div class="chips">${SIZES.map(([k, l]) => `<button class="chip" data-act="size" data-k="${k}" aria-pressed="${size === k}">${l}</button>`).join('')}</div>
    ${rows.length ? `<ul class="lst">${rows.map((p) => `<li><span class="small mute" style="width:42px">${hhmm(p.at)}</span><span style="flex:1">${esc(p.label)}${p.amt ? ` <span class="small mute">· ${esc(p.amt)}</span>` : ''}</span><b>${p.g} g</b><button class="x" data-act="delProt" data-id="${p.id}" aria-label="Quitar">✕</button></li>`).join('')}</ul>` : ''}</section>
  <section class="card"><div class="row sb"><h2>⚖️ Peso</h2><button class="btn2" data-act="weight">Apuntar</button></div>
    ${last ? `<p style="margin:6px 0 0"><span class="big">${f1(last.kg)} kg</span> <span class="small mute">el ${fdate(last.at)} a las ${hhmm(last.at)}</span></p>` : '<p class="mute">Aún no hay datos.</p>'}
    ${wkAvg ? `<p class="small b">Media de esta semana: ${f1(wkAvg)} kg</p>` : ''}<p class="small mute" style="margin:0">Pésate lunes, miércoles y viernes al llegar al gym, antes de entrenar. La fecha y la hora se guardan solas.</p></section>
  <section class="card"><h2>💪 Entreno de hoy</h2><div class="chips">${GMOVES.map(([k, e, l]) => `<button class="chip" data-act="move" data-k="${k}" aria-pressed="${moves.some((m) => m.kind === k)}">${e} ${l}</button>`).join('')}</div></section>
  </div>`;
}
function suggest(left, btns) {
  const pick = []; let r = left;
  for (const b of [...btns].map((x) => ({ ...x, g: protOf(x, x.amt) })).sort((a, b) => b.g - a.g)) { if (r <= 5) break; if (b.g >= 10 && b.g <= r + 8) { pick.push(b); r -= b.g; } }
  return pick.length ? pick.map((b) => b.label.toLowerCase()).join(' + ') : 'un batido o una lata de atún';
}
function addProt(g, label, amt) { db.prot.push({ id: uid(), user_id: 'g', day: ds(today()), g, label, amt: amt || null, at: new Date().toISOString() }); save(); render(); toast(`+${g} g 💪`); }
function protSheet(bt) {
  let amt = bt.amt;
  const upd = (m) => { m.querySelector('#res').textContent = `≈ ${protOf(bt, amt)} g de proteína`; m.querySelectorAll('#am button').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.v === amt)); };
  modal(`<h2>${bt.emoji} ${esc(bt.label)}</h2><p class="small mute">¿Cuánto? Se recuerda para la próxima vez.</p>
    <div class="chips" id="am">${UNITS[bt.unit][1].map((v) => `<button class="chip" data-v="${v}">${v} ${UNITS[bt.unit][0]}</button>`).join('')}</div>
    <label class="f-l">Cantidad (${UNITS[bt.unit][0]})</label><input class="f" id="q" inputmode="decimal" value="${amt}">
    <p class="big" id="res" style="margin:10px 0 0"></p>
    <div class="foot"><button class="btn2" id="ed">Editar botón</button><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Añadir</button></div>`, (m) => {
    upd(m);
    m.querySelectorAll('#am button').forEach((x) => (x.onclick = () => { amt = +x.dataset.v; m.querySelector('#q').value = amt; upd(m); }));
    m.querySelector('#q').oninput = (e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0) { amt = v; upd(m); } };
    m.querySelector('#cx').onclick = closeModal; m.querySelector('#ed').onclick = () => btnSheet(bt);
    m.querySelector('#ok').onclick = () => { bt.amt = amt; bt.uses++; closeModal(); addProt(protOf(bt, amt), bt.label, amtTxt(bt, amt)); };
  });
}
function btnSheet(bt) {
  const e = bt || { label: '', emoji: '🍽️', unit: 'ud', per: '', amt: 1 };
  modal(`<h2>${bt ? '✏️ Editar botón' : '➕ Nuevo botón'}</h2><label class="f-l">Nombre</label><input class="f" id="lb" value="${esc(e.label)}" placeholder="Menú de la cafetería de la UBU">
    <label class="f-l">Se mide en</label><div class="seg" id="un">${[['ud', 'Unidades o raciones'], ['g', 'Gramos'], ['ml', 'Mililitros']].map(([k, l]) => `<button data-u="${k}" aria-pressed="${e.unit === k}">${l}</button>`).join('')}</div>
    <label class="f-l" id="perL">Proteína por ${e.unit === 'ud' ? 'unidad' : '100 ' + e.unit} (g)</label><input class="f" id="per" inputmode="decimal" value="${e.per}">
    <label class="f-l">Cantidad habitual</label><input class="f" id="am" inputmode="decimal" value="${e.amt}">
    <label class="f-l">Emoji</label><input class="f" id="em" value="${esc(e.emoji)}">
    <p class="small mute">Truco: mira la etiqueta del envase, en «proteínas por 100 g».</p>
    <div class="foot">${bt ? '<button class="danger" id="del">Borrar</button>' : ''}<button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Guardar</button></div>`, (m) => {
    let unit = e.unit;
    m.querySelectorAll('#un button').forEach((x) => (x.onclick = () => { unit = x.dataset.u; m.querySelectorAll('#un button').forEach((y) => y.setAttribute('aria-pressed', y === x)); m.querySelector('#perL').textContent = `Proteína por ${unit === 'ud' ? 'unidad' : '100 ' + unit} (g)`; }));
    m.querySelector('#cx').onclick = closeModal;
    if (bt) m.querySelector('#del').onclick = () => { db.buttons = db.buttons.filter((x) => x.id !== bt.id); save(); closeModal(); render(); };
    m.querySelector('#ok').onclick = () => {
      const n = (id) => parseFloat((m.querySelector(id).value || '').replace(',', '.')); const lb = m.querySelector('#lb').value.trim(), per = n('#per'), amt = n('#am');
      if (!lb || !(per >= 0) || !(amt > 0)) return toast('Rellena nombre, proteína y cantidad');
      const row = { label: lb, emoji: m.querySelector('#em').value || '🍽️', unit, per, amt };
      if (bt) Object.assign(db.buttons.find((x) => x.id === bt.id), row); else db.buttons.push({ id: uid(), user_id: 'g', uses: 99, ...row });
      save(); closeModal(); render(); toast('Guardado');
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
      const num = (id) => { const v = parseFloat((m.querySelector(id).value || '').replace(',', '.')); return isFinite(v) ? v : null; };
      const kg = num('#kg'); if (!kg || kg < 30 || kg > 250) return toast('Escribe el peso en kg');
      const r = { id: uid(), user_id: 'g', at: new Date().toISOString(), kg }; for (const k of ['fat', 'muscle', 'bone', 'water']) { const v = num('#c_' + k); if (v != null) r[k] = v; }
      db.weights.push(r); save(); closeModal(); render(); toast('Guardado');
    };
  });
}

/* ---------------- Guille · Progreso ---------------- */
function vProgreso() {
  const t = today(), ws = read('weights'), weeks = [];
  for (let i = 7; i >= 0; i--) { const m = monday(t) - i * 7, v = ws.filter((w) => dn(w.at) >= m && dn(w.at) < m + 7).map((w) => w.kg), p = [...new Set(read('prot').filter((x) => dsN(x.day) >= m && dsN(x.day) < m + 7).map((x) => x.day))].map((d) => protOn(dsN(d))); weeks.push({ m, w: avg(v), p: avg(p) }); }
  const pts = weeks.filter((x) => x.w), lo = Math.min(...pts.map((x) => x.w)) - 0.5, hi = Math.max(...pts.map((x) => x.w)) + 0.5;
  const X = (i) => 20 + i * (300 / 7), Y = (v) => 130 - ((v - lo) / (hi - lo || 1)) * 110;
  const line = weeks.map((x, i) => (x.w ? `${X(i)},${Y(x.w)}` : null)).filter(Boolean).join(' ');
  const a = pts.at(-1), b = pts.at(-3), stalled = a && b && a.w > b.w - 0.2;
  const comp = [...ws].filter((w) => w.fat != null).sort((x, y) => y.at.localeCompare(x.at))[0];
  const sz = read('gsize').filter((x) => dsN(x.day) >= t - 13);
  return `<h1 class="hand" style="font-size:38px;color:var(--pinkInk)">Tu progreso</h1>
  <div class="grid">
  ${stalled ? `<div class="alert"><b>📉 Dos semanas sin bajar.</b><div class="small">Quita un extra al día (unas 200 kcal: el pan de la cena, un refresco, un postre) o añade un paseo largo. Mantén la proteína.</div></div>` : pts.length > 2 ? '<div class="alert" style="background:#eefaf3;border-color:#bfe6cf"><b>✅ Vas bien.</b><div class="small">La media semanal va bajando a buen ritmo. Sigue igual.</div></div>' : ''}
  <section class="card"><h2>⚖️ Media semanal de peso</h2><svg class="chart" viewBox="0 0 340 150">${weeks.map((x, i) => (x.w ? `<circle cx="${X(i)}" cy="${Y(x.w)}" r="4" fill="var(--pinkInk)"/><text x="${X(i)}" y="${Y(x.w) - 9}" font-size="10" text-anchor="middle" fill="currentColor">${f1(x.w)}</text>` : '')).join('')}<polyline points="${line}" fill="none" stroke="var(--pink)" stroke-width="3" stroke-linejoin="round"/>${weeks.map((x, i) => `<text x="${X(i)}" y="146" font-size="9" text-anchor="middle" fill="currentColor" opacity=".6">${fdate(x.m * DAY)}</text>`).join('')}</svg>
    <p class="small mute" style="margin:0">Objetivo: bajar entre 0,3 y 0,5 kg por semana, manteniendo la fuerza.</p></section>
  <section class="card"><h2>🥩 Proteína media por semana</h2>${weeks.filter((x) => x.p).map((x) => `<div class="pct"><span class="who small">${fdate(x.m * DAY)}</span><div class="bar blue"><i style="width:${Math.min(100, x.p / (S('g').protein || 170) * 100)}%"></i></div><b class="small">${Math.round(x.p)} g</b></div>`).join('')}</section>
  <section class="card"><h2>🧪 Última composición</h2>${comp ? `<p class="small">${fdate(comp.at)}: grasa ${f1(comp.fat)} % · músculo ${f1(comp.muscle ?? 0)} % · agua ${f1(comp.water ?? 0)} %</p><p class="small mute" style="margin:0">Mírala solo una vez al mes: varía mucho según lo hidratado que estés.</p>` : '<p class="mute">Cuando apuntes una composición saldrá aquí.</p>'}</section>
  <section class="card"><h2>🍽️ Comidas grandes o libres (14 días)</h2><p>${sz.filter((x) => x.size === 'grande').length} grandes · ${sz.filter((x) => x.size === 'libre').length} libres</p><p class="small mute" style="margin:0">Una o dos libres por semana entran en el plan sin problema.</p></section>
  </div>`;
}

/* ---------------- Juntos (los dos) ---------------- */
function vJuntos() {
  const w = weekStats(), t = today(), d = weekDays();
  const tog = db.moves.filter((m) => m.together && d.map(ds).includes(m.day));
  const water = (u) => avg(db.petalo.filter((p) => p.user_id === u && dsN(p.day) >= t - 7).map((p) => p.water));
  return `<h1 class="hand" style="font-size:38px;color:var(--pinkInk)">Juntos 💞</h1><p class="small mute b">Cada uno contra su propio objetivo: el 100 % de uno vale lo mismo que el del otro.</p>
  <div class="grid">
  <section class="card kawaii"><h2>💞 Barra de pareja de la semana</h2><div class="bar" style="height:24px"><i style="width:${w.bar}%"></i></div><p class="b" style="margin:8px 0 0">${w.bar >= 100 ? `🎁 ¡Plan desbloqueado! «${PLANS[monday(t) / 7 % PLANS.length | 0]}» (se apunta en Dúo)` : `${w.bar} % · lo que hacéis juntos cuenta doble`}</p></section>
  <section class="card"><h2>🎯 Cada uno con lo suyo</h2>
    <div class="pct"><span class="who">Eва</span><div class="bar"><i style="width:${Math.round(w.ePct * 100)}%"></i></div><b>${Math.round(w.ePct * 100)} %</b></div>
    <div class="pct"><span class="who">Guille</span><div class="bar"><i style="width:${Math.round(w.gPct * 100)}%"></i></div><b>${Math.round(w.gPct * 100)} %</b></div></section>
  <section class="card"><h2>👟 Esta semana juntos</h2>${tog.length ? `<ul class="lst">${tog.map((m) => `<li>${likeOf(m.kind)[1]} ${esc(likeOf(m.kind)[2])} · ${DOWS[dow(dsN(m.day))]}</li>`).join('')}</ul>` : '<p class="mute">Aún nada esta semana. ¿Un paseo después de comer?</p>'}
    <button class="btn btn-wide" style="margin-top:10px" data-act="move" data-k="andar">🚶 Hemos ido a andar juntos</button><button class="btn2 btn-wide" style="margin-top:8px" data-act="move" data-k="bailar">💃 Hemos bailado juntos</button></section>
  <section class="card kawaii"><h2>🍳 Cenas de casa de la semana</h2><p class="small mute">Lo que decidáis cenar en casa, entre los dos. Toca 🎲 para una idea.</p>
    ${weekDaysAll().map((n) => `<div class="slotrow"><b style="width:28px">${DOWS[dow(n)]}</b><input class="f" style="margin:0;flex:1" data-menu="${ds(n)}" value="${esc((db.menu || {})[ds(n)] || '')}" placeholder="${n < today() ? '' : 'Sin decidir'}"><button class="x" data-act="dice" data-d="${ds(n)}" aria-label="Idea">🎲</button></div>`).join('')}</section>
  <section class="card"><h2>💧 Agua (de Pétalo, últimos 7 días)</h2><div class="pct"><span class="who">Eва</span><div class="bar blue"><i style="width:${(water('e') || 0) / 8 * 100}%"></i></div><b>${f1(water('e') || 0)}</b></div><div class="pct"><span class="who">Guille</span><div class="bar blue"><i style="width:${(water('g') || 0) / 8 * 100}%"></i></div><b>${f1(water('g') || 0)}</b></div><p class="small mute" style="margin:0">Vasos al día de media.</p></section>
  </div>`;
}

/* ---------------- Guille · panel de Eva ---------------- */
function vPanelEva() {
  const t = today(), days = [6, 5, 4, 3, 2, 1, 0].map((i) => t - i), n = eSlots().length, w = weekStats();
  const meals = read('meals'), last3 = avg([t - 1, t - 2, t - 3].map((x) => meals.filter((m) => m.day === ds(x)).length));
  const en = (x) => db.petalo.find((p) => p.user_id === 'e' && p.day === ds(x))?.energy;
  const en3 = avg([t - 1, t - 2, t - 3].map(en).filter(Boolean));
  const wk = meals.filter((m) => dsN(m.day) >= monday(t));
  const photos = meals.filter((m) => m.photo).slice(-6);
  const alert = last3 != null && last3 < 2 ? 'Eва lleva unos días con menos registros.' : en3 && en3 <= 2 ? 'Eва lleva unos días con poca energía.' : '';
  return `<h1 class="hand" style="font-size:38px;color:var(--pinkInk)">Cómo va Eва 💗</h1><p class="small mute b">Lo que ella sabe que ves: se lo explica la app al empezar.</p>
  <div class="grid">
  ${alert ? `<div class="alert"><b>💛 ${alert}</b><div class="small">Igual es buen momento para un plan juntos: «${PLANS[t % PLANS.length]}». Mejor proponer algo rico y apetecible que preguntar por lo que ha comido.</div></div>` : ''}
  <section class="card"><h2>🌸 Comidas marcadas (7 días)</h2><div class="dots">${days.map((x) => { const c = meals.filter((m) => m.day === ds(x)).length; return `<div>${DOWS[dow(x)]}<b>${c >= n ? '🌸' : c >= 2 ? '🌷' : c ? '🌱' : '·'}</b>${c}/${n}</div>`; }).join('')}</div></section>
  <section class="card"><h2>🏠 Cómo ha comido esta semana</h2><p class="small b" style="margin:0 0 4px">⭐ Platos completos: ${w.full} · 🥦 con verdura o fruta: ${w.colors}</p><p class="small b" style="margin:0 0 4px">🍬 Algo entre horas: ${wk.filter((m) => m.slot === 'extra').length}</p><p>${PLACES.map(([k, e, l]) => `${e} ${l}: <b>${wk.filter((m) => m.place === k).length}</b>`).join(' · ')} · sin decir: <b>${wk.filter((m) => !m.place).length}</b></p><p class="small mute" style="margin:0">Ella solo ve su contador de comidas en casa, en positivo.</p></section>
  <section class="card"><h2>⚡ Energía (de Pétalo)</h2><div class="dots">${days.map((x) => `<div>${DOWS[dow(x)]}<b>${['', '🪫', '😪', '🙂', '😊', '⚡'][en(x) || 0] || '·'}</b></div>`).join('')}</div></section>
  <section class="card"><h2>👟 Días activos y semana</h2><p>Días activos: <b>${w.eAct}</b> · días cuidados: <b>${w.care}</b>/4 · juntos: <b>${w.together}</b></p></section>
  ${photos.length ? `<section class="card"><h2>📷 Fotos que comparte</h2><div class="row">${photos.map((p) => `<img src="${p.photo}" style="width:80px;height:80px;border-radius:16px;object-fit:cover">`).join('')}</div></section>` : ''}
  </div>`;
}

/* ---------------- Ajustes ---------------- */
function vAjustes() {
  if (isE()) {
    const s = S('e');
    return `<h1 class="hand" style="font-size:38px;color:var(--pinkInk)">Ajustes</h1><div class="grid">
    <section class="card"><h2>🔔 Así te llegarán los avisos</h2>${notifPreview()}</section>
    <section class="card"><h2>👀 Qué ve Guille</h2>${seesText()}<label class="row b" style="margin-top:8px"><input type="checkbox" data-set="sharePhotos" ${s.sharePhotos ? 'checked' : ''}> Compartir mis fotos con Guille</label></section>
    <section class="card"><h2>🌱 Volver a empezar la configuración</h2><button class="btn2" data-act="reonb">Repetir bienvenida</button></section></div>`;
  }
  const s = S('g');
  return `<h1 class="hand" style="font-size:38px;color:var(--pinkInk)">Ajustes</h1><div class="grid">
  <section class="card"><h2>🎯 Tus objetivos</h2><label class="f-l">Proteína al día (g)</label><input class="f" type="number" data-set="protein" value="${s.protein || 170}"><label class="f-l">Energía aproximada (kcal)</label><input class="f" type="number" data-set="kcal" value="${s.kcal || 2500}">
  <p class="small mute">Calculado con tu masa magra (unos 65 kg) y tu actividad: gasto de unas 2.900 kcal; con 2.500 pierdes grasa sin frenar la fuerza.</p></section>
  <section class="card"><h2>💌 Apodos para los avisos de Eва</h2><p class="small mute">Separados por comas. Cada aviso usa uno distinto.</p><input class="f" data-set="nicks" data-text="1" value="${esc(s.nicks || DEF_NICKS)}"></section>
  <section class="card"><h2>🔘 Tus botones de proteína</h2><ul class="lst">${read('buttons').map((b) => `<li><span style="flex:1">${b.emoji} ${esc(b.label)}</span><span class="small mute">${b.unit === 'ud' ? f1(b.per) + ' g/ud.' : f1(b.per) + ' g/100 ' + b.unit}</span><button class="x" data-act="delBtn" data-id="${b.id}" aria-label="Quitar">✕</button></li>`).join('')}</ul><button class="btn2" data-act="newBtn" style="margin-top:8px">➕ Nuevo botón</button></section></div>`;
}
const seesText = () => `<ul class="small" style="margin:0;padding-left:18px"><li>Tus corazones del día y dónde (si lo dices).</li><li>Tus días activos y la barra de pareja.</li><li>Tu energía de Pétalo, si la compartes allí.</li><li>Tus fotos, solo si eliges compartirlas.</li></ul>`;
function notifPreview(s = S('e')) {
  if (s.notif === 'ninguno') return '<p class="mute">Sin avisos. Puedes activarlos cuando quieras.</p>';
  const kind = s.tone !== 'neutro';
  const t = today(), N = (i) => nick(t + i);
  const txt = { despertar: kind ? `¡Buenos días, ${N(0)}! ¿Café + algo rico? ☕🍓` : 'Al despertar: café + algo', media: kind ? `¿Un tentempié bonito, ${N(1)}? 🍎` : 'Media mañana', comida: kind ? `Hora de comer algo rico, ${N(2)} 🍲💗` : 'Hora de comer', merienda: kind ? `¿Meriendita, ${N(3)}? 🧁` : 'Merienda', cena: kind ? `¿Qué cenamos hoy, ${N(4)}? 🌙✨` : 'Hora de cenar', noche: kind ? `Algo calentito antes de dormir, ${N(5)} 🍪` : 'Antes de dormir' };
  const list = (s.slots || eSlots()).filter((x) => x[4]); const shown = s.notif === 'normal' ? list : list.slice(0, 2);
  return shown.map(([k, , , time]) => `<div class="notif"><div class="ap">🌱</div><div><b>Activo</b> <small>${time}</small><div class="small">${txt[k] || '🎀'}</div></div></div>`).join('') + '<p class="small mute" style="margin:0">Si se te pasa una comida no llega ningún aviso de más.</p>';
}

/* ---------------- Bienvenida de Eva ---------------- */
let onb = { extra: [], step: 1, feel: [], wake: 13, slots: null, likes: ['andar', 'bailar'], extra: [], sharePhotos: false, notif: 'pocos', tone: 'carinoso' };
function vOnboarding() {
  const o = onb, N = 6, nav = (last) => `<div class="foot">${o.step > 1 ? '<button class="btn2" data-act="ob" data-d="-1">Atrás</button>' : ''}<button class="btn" data-act="ob" data-d="1">${last ? '¡Empezar! 🌱' : 'Siguiente'}</button></div>`;
  const head = (t, p) => `<div class="hello">${mascot()}<div><span class="stepn">${o.step} de ${N}</span><h1>${t}</h1>${p ? `<p class="mute b small">${p}</p>` : ''}</div></div>`;
  let body = '';
  if (o.step === 1) body = head('¡Hola, Eва!', 'Esto es Activo: para cuidarnos un poquito, juntos. ¿Qué te gustaría sentir? Elige todas las que quieras.') + `<div class="chips">${FEEL.map(([k, e, l]) => `<button class="chip" data-act="obT" data-f="feel" data-k="${k}" aria-pressed="${o.feel.includes(k)}">${e} ${l}</button>`).join('')}</div>`;
  if (o.step === 2) body = head('¿A qué hora te sueles levantar?', 'Para ordenar tus comidas a partir de ahí. Sin madrugones obligatorios 😴') + `<div class="chips">${[8, 9, 10, 11, 12, 13, 14].map((h) => `<button class="chip" data-act="obWake" data-h="${h}" aria-pressed="${o.wake === h}">${h}:00</button>`).join('')}</div>`;
  if (o.step === 3) { const sl = o.slots || (o.slots = defaultSlots(o.wake)); body = head('Tus comidas', 'Activa las que sueles hacer y ajusta la hora. Se puede cambiar cuando quieras.') + sl.map((s, i) => `<div class="slotrow"><input type="checkbox" data-ob="slotOn" data-i="${i}" ${s[4] ? 'checked' : ''}><span style="flex:1" class="b">${s[1]} ${esc(s[2])}</span><input class="f" type="time" data-ob="slotT" data-i="${i}" value="${s[3]}" style="margin:0"></div>`).join(''); }
  if (o.step === 4) body = head('¿Cómo te apetece moverte?', 'Te propondré planes con lo que elijas. Todo cuenta igual.') + `<div class="chips">${LIKES.map(([k, e, l]) => `<button class="chip" data-act="obT" data-f="likes" data-k="${k}" aria-pressed="${o.likes.includes(k)}">${e} ${l}</button>`).join('')}${o.extra.map((x) => `<button class="chip" aria-pressed="true" data-act="obDelX" data-k="${esc(x)}">⭐ ${esc(x)} ✕</button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><input class="f" id="obX" placeholder="Añadir otra (p. ej. patinaje sobre hielo)" style="flex:1;margin:0"><button class="btn2" data-act="obAddX">Añadir</button></div>`;
  if (o.step === 5) body = head('Lo que ve Guille', 'Para que esté claro desde el principio.') + `<section class="card">${seesText()}<label class="row b" style="margin-top:10px"><input type="checkbox" data-ob="share" ${o.sharePhotos ? 'checked' : ''}> Compartir mis fotos con Guille</label><p class="small mute" style="margin:6px 0 0">Si no lo marcas, tus fotos son solo tuyas. Puedes cambiarlo en Ajustes.</p></section>`;
  if (o.step === 6) body = head('Tus avisos', 'Pocos y bonitos.') + `<div class="small b mute">¿Cuántos?</div><div class="seg">${[['ninguno', 'Ninguno'], ['pocos', 'Pocos'], ['normal', 'Uno por comida']].map(([k, l]) => `<button data-act="obSet" data-f="notif" data-k="${k}" aria-pressed="${o.notif === k}">${l}</button>`).join('')}</div>
    <div class="small b mute">Tono</div><div class="seg">${[['carinoso', 'Cariñoso 🎀'], ['neutro', 'Neutro']].map(([k, l]) => `<button data-act="obSet" data-f="tone" data-k="${k}" aria-pressed="${o.tone === k}">${l}</button>`).join('')}</div>${notifPreview({ ...o, slots: o.slots })}`;
  return `<div class="onb card kawaii">${body}${nav(o.step === N)}</div>`;
}

/* ---------------- eventos ---------------- */
function onClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'as') { db.me = b.dataset.u; save(); location.hash = ''; route(); return; }
  if (a === 'reset') { if (confirm('¿Borrar los datos de prueba y empezar de cero?')) { localStorage.removeItem(KEY); db = seed(); save(); onb.step = 1; route(); } return; }
  if (a === 'meal') return mealSheet(b.dataset.slot);
  if (a === 'mealEdit') return mealSheet(b.dataset.slot, b.dataset.id ? db.meals.find((m) => m.id === b.dataset.id) : mealsOn(today()).find((m) => m.slot === b.dataset.slot));
  if (a === 'move') return moveSheet(b.dataset.k);
  if (a === 'gmeal') { gMeal = b.dataset.k; return render(); }
  if (a === 'prot') return protSheet(db.buttons.find((y) => y.id === b.dataset.id));
  if (a === 'protOther') return modal(`<h2>✏️ Otro</h2><label class="f-l">Qué es</label><input class="f" id="lb" placeholder="Menú de la cafetería"><label class="f-l">Proteína aproximada (g)</label><input class="f" id="g" inputmode="numeric"><div class="foot"><button class="btn2" id="cx">Cancelar</button><button class="btn" id="ok">Añadir</button></div>`, (m) => { m.querySelector('#cx').onclick = closeModal; m.querySelector('#ok').onclick = () => { const g = parseInt(m.querySelector('#g').value, 10); if (!(g > 0)) return toast('Escribe los gramos'); closeModal(); addProt(g, m.querySelector('#lb').value.trim() || 'Otro'); }; });
  if (a === 'newBtn') return btnSheet();
  if (a === 'delProt') { db.prot = db.prot.filter((p) => p.id !== b.dataset.id); save(); return render(); }
  if (a === 'delBtn') { db.buttons = db.buttons.filter((p) => p.id !== b.dataset.id); save(); return render(); }
  if (a === 'size') { const d = ds(today()); const ex = db.gsize.find((x) => x.day === d); if (ex && ex.size === b.dataset.k) db.gsize = db.gsize.filter((x) => x !== ex); else if (ex) ex.size = b.dataset.k; else db.gsize.push({ user_id: 'g', day: d, size: b.dataset.k }); save(); return render(); }
  if (a === 'weight') return weightSheet();
  if (a === 'reonb') { S('e').onboarded = false; onb = { ...onb, step: 1 }; save(); return render(); }
  if (a === 'obT') { const l = onb[b.dataset.f], k = b.dataset.k; onb[b.dataset.f] = l.includes(k) ? l.filter((x) => x !== k) : [...l, k]; return render(); }
  if (a === 'obWake') { onb.wake = +b.dataset.h; onb.slots = null; return render(); }
  if (a === 'obAddX') { const v = ($('#obX').value || '').trim(); if (v && !onb.extra.includes(v)) onb.extra.push(v); return render(); }
  if (a === 'obDelX') { onb.extra = onb.extra.filter((x) => x !== b.dataset.k); return render(); }
  if (a === 'moreMoves') return modal(`<h2>👟 Más formas de moverte</h2><div class="chips">${LIKES.filter((l) => !(S('e').likes || []).includes(l[0])).map(([k, e, l]) => `<button class="chip" data-act="addLike" data-k="${k}">${e} ${l}</button>`).join('')}</div><div class="row" style="margin-top:10px"><input class="f" id="nx" placeholder="O escribe la tuya" style="flex:1;margin:0"><button class="btn2" data-act="addX">Añadir</button></div><div class="foot"><button class="btn" data-act="closeM">Listo</button></div>`);
  if (a === 'addLike') { S('e').likes = [...(S('e').likes || []), b.dataset.k]; save(); closeModal(); render(); return moveSheet(b.dataset.k); }
  if (a === 'addX') { const v = ($('#nx').value || '').trim(); if (!v) return; S('e').extra = [...(S('e').extra || []), v]; save(); closeModal(); render(); return moveSheet('x_' + v); }
  if (a === 'dice') { db.menu = db.menu || {}; db.menu[b.dataset.d] = DINNERS[Math.floor(Math.random() * DINNERS.length)]; save(); return render(); }
  if (a === 'check') return checkSheet();
  if (a === 'closeM') return closeModal();
  if (a === 'obSet') { onb[b.dataset.f] = b.dataset.k; return render(); }
  if (a === 'ob') {
    onb.step += +b.dataset.d;
    if (onb.step > 6) { Object.assign(S('e'), { onboarded: true, base: S('e').base ?? eActions(), feel: onb.feel, wake: onb.wake, slots: onb.slots || defaultSlots(onb.wake), likes: onb.likes, extra: onb.extra, sharePhotos: onb.sharePhotos, notif: onb.notif, tone: onb.tone }); save(); onb.step = 1; toast('¡Listo! Bienvenida a Activo 👟'); }
    return render();
  }
}
function onChange(e) {
  const t = e.target;
  if (t.dataset.ob === 'slotOn') { onb.slots[+t.dataset.i][4] = t.checked; return; }
  if (t.dataset.ob === 'slotT') { onb.slots[+t.dataset.i][3] = t.value; return; }
  if (t.dataset.ob === 'share') { onb.sharePhotos = t.checked; return; }
  if (t.dataset.menu) { db.menu = db.menu || {}; db.menu[t.dataset.menu] = t.value.trim(); save(); toast('Apuntado 🍳'); return; }
  if (t.dataset.set) { const u = ME(); S(u)[t.dataset.set] = t.type === 'checkbox' ? t.checked : t.dataset.text ? t.value : +t.value; save(); toast('Guardado'); }
}

/* ---------------- utilidades de interfaz ---------------- */
function modal(html, after) { const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.onclick = (e) => { if (e.target === m) closeModal(); }; if (after) after(m); }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
let toastT; function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
async function shrink(file, max = 640, q = 0.7) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q);
}

/* ---------------- arranque ---------------- */
$('#app').hidden = false;
window.addEventListener('hashchange', route);
document.addEventListener('click', onClick);
document.addEventListener('change', onChange);
route();
