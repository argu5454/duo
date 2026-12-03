// Comparativas de Pétalo entre los dos (la usan Pétalo y el resumen del mes de Dúo).
const DAY = 864e5;
const strDn = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const sleepH = (d) => { if (!d || !d.from || !d.to) return null; const [a, b] = d.from.split(':').map(Number), [c, e] = d.to.split(':').map(Number); let m = (c * 60 + e) - (a * 60 + b); if (m <= 0) m += 1440; return m / 60; };
const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

// [clave, kind, etiqueta, emoji, unidad, cómo se junta (avg = media diaria, sum = total del mes), gana (hi = más, lo = menos), lectura]
export const CMP = [
  ['sleep', 'sleep', 'Sueño', '🌙', 'h', 'avg', 'hi', (d) => sleepH(d)],
  ['move', 'move', 'Pasos', '👟', 'pasos', 'avg', 'hi', (d) => num(d.steps)],
  ['water', 'water', 'Agua', '💧', 'vasos', 'avg', 'hi', (d) => num(d.n)],
  ['outdoor', 'outdoor', 'Aire libre', '🌳', 'min', 'sum', 'hi', (d) => num(d.min)],
  ['mind', 'mind', 'Calma y respiración', '🧘', 'min', 'sum', 'hi', (d) => num(d.min)],
  ['gym', 'gym', 'Gimnasio', '🏋️', 'días', 'sum', 'hi', (d) => (d.done === true ? 1 : d.done === false ? 0 : null)],
  ['bike', 'bike', 'Bici', '🚴', 'km', 'sum', 'hi', (d) => num(d.km)],
  ['food', 'food', 'Fruta y verdura', '🥦', 'raciones', 'avg', 'hi', (d) => num(d.n)],
  ['energy', 'body', 'Energía', '⚡', '/5', 'avg', 'hi', (d) => num(d.energy)],
  ['stress', 'body', 'Estrés', '🌀', '/5', 'avg', 'lo', (d) => num(d.stress)],
  ['screen', 'screen', 'Redes sociales', '📱', 'h', 'avg', 'lo', (d) => num(d.h)],
  ['caffeine', 'caffeine', 'Cafeína', '☕', 'tazas', 'avg', 'lo', (d) => num(d.n)],
];
export const CMP_KINDS = [...new Set(CMP.map((c) => c[1]))];

export function fmtCmp(key, v) {
  if (v == null) return '—';
  if (key === 'mood') return `${v} ${v === 1 ? 'día' : 'días'}`;
  if (key === 'sleep') { const h = Math.floor(v), m = Math.round((v % 1) * 60); return `${h} h${m ? ' ' + m + ' min' : ''}`; }
  const c = CMP.find((x) => x[0] === key), r = Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
  return `${r.toLocaleString('es-ES')}${c && c[4] ? (c[4][0] === '/' ? '' : ' ') + c[4] : ''}`;
}

// entries: filas de journal_entries · ids: [uid1, uid2] · from/to: números de día · allowed(kind, uid) · moods (opcional)
export const CMP_ALL = [['mood', '😄', 'Días de buen ánimo'], ...CMP.map((c) => [c[0], c[3], c[2]])];

export function compareRange({ entries, ids, from, to, allowed = () => true, moods = null, skip = [] }) {
  const inR = (ds) => { const x = strDn(ds); return x >= from && x <= to; };
  const rows = [];
  for (const [key, kind, label, emoji, unit, agg, better, get] of CMP) {
    if (skip.includes(key)) continue;
    const vals = [], ns = [];
    for (const uid of ids) {
      if (!allowed(kind, uid)) { vals.push(null); ns.push(0); continue; }
      const got = entries.filter((e) => e.user_id === uid && e.kind === kind && inR(e.day)).map((e) => get(e.data || {})).filter((v) => v != null);
      ns.push(got.length);
      vals.push(got.length ? (agg === 'sum' ? got.reduce((a, b) => a + b, 0) : got.reduce((a, b) => a + b, 0) / got.length) : null);
    }
    if (ns.every((n) => !n)) continue;
    const both = vals.length === 2 && vals.every((v) => v != null);
    let win = null;
    const rv = vals.map((v) => (v == null ? v : key === 'sleep' ? Math.round(v * 60) : Math.round(v * 10)));
    if (both && rv[0] !== rv[1]) win = better === 'hi' ? (rv[0] > rv[1] ? 0 : 1) : (rv[0] < rv[1] ? 0 : 1);
    rows.push({ key, kind, label, emoji, unit, agg, better, vals, ns, both, win });
  }
  if (moods && !skip.includes('mood')) {
    const good = ids.map((uid) => {
      const byDay = {}; for (const m of moods) if (m.user_id === uid && inR(m.day)) (byDay[m.day] = byDay[m.day] || []).push(m.mood);
      const days = Object.values(byDay); if (!days.length) return null;
      return days.filter((l) => { const c = {}; for (const x of l) c[x] = (c[x] || 0) + 1; const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; return top === 'genial' || top === 'bien'; }).length;
    });
    if (good.some((v) => v != null)) {
      const both = good.every((v) => v != null);
      rows.unshift({ key: 'mood', kind: 'mood', label: 'Días de buen ánimo', emoji: '😄', unit: 'días', agg: 'sum', better: 'hi', vals: good, ns: good.map((v) => (v == null ? 0 : 1)), both, win: both && good[0] !== good[1] ? (good[0] > good[1] ? 0 : 1) : null });
    }
  }
  return rows;
}
