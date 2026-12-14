// Gráficos SVG propios: radar de ADN, curva de evolución y árbol genealógico. Sin librerías, sin innerHTML.
import { KEYS, colorOf, titleOf, avg } from './dna.js';
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const k of kids.flat()) if (k) e.append(typeof k === 'string' ? document.createTextNode(k) : k);
  return e;
}

/** Radar de 6 ejes. series: [{blocks, cls}] (cls: 'a' | 'b'). */
export function radar(series, { labels = false } = {}) {
  const R = 78, cx = 100, cy = 100;
  const pt = (i, v) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 6; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
  const poly = (vals) => vals.map((v, i) => pt(i, v).join(',')).join(' ');
  const svg = s('svg', { viewBox: '0 0 200 200', class: 'radar', role: 'img', 'aria-label': 'Radar de los 6 bloques' });
  for (const r of [0.33, 0.66, 1]) svg.append(s('polygon', { points: poly(Array(6).fill(r)), class: 'rd-grid' }));
  KEYS.forEach((k, i) => { const [x, y] = pt(i, 1); svg.append(s('line', { x1: cx, y1: cy, x2: x, y2: y, class: 'rd-axis' })); });
  for (const ser of series) {
    const vals = KEYS.map((k) => { const b = ser.blocks.find((x) => x.key === k); return Math.max(0.04, Math.min(1, (b ? b.strength : 0) / 10)); });
    svg.append(s('polygon', { points: poly(vals), class: `rd-poly rd-${ser.cls || 'a'}` }));
  }
  KEYS.forEach((k, i) => {
    const [x, y] = pt(i, 1.0);
    svg.append(s('circle', { cx: x, cy: y, r: 5, fill: colorOf(k), class: 'rd-dot' }));
    if (labels) { const [lx, ly] = pt(i, 1.27); svg.append(s('text', { x: lx, y: ly + 3, 'text-anchor': 'middle', class: 'rd-lab' }, titleOf(k))); }
  });
  return svg;
}

/** Curva de evolución: mejor puntuación, media de vivas y número de vivas por ronda. */
export function evolution(curve) {
  const W = 320, H = 150, pl = 28, pr = 8, pt = 10, pb = 22;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'evo', role: 'img', 'aria-label': 'Curva de evolución de la puntuación' });
  for (const v of [0, 5, 10]) { const y = pt + (H - pt - pb) * (1 - v / 10); svg.append(s('line', { x1: pl, x2: W - pr, y1: y, y2: y, class: 'ev-grid' }), s('text', { x: pl - 6, y: y + 3, 'text-anchor': 'end', class: 'ev-t' }, String(v))); }
  if (curve.length < 1) return svg;
  const n = Math.max(2, curve.length);
  const X = (i) => pl + ((W - pl - pr) * i) / (n - 1);
  const Y = (v) => pt + (H - pt - pb) * (1 - Math.min(10, Math.max(0, v)) / 10);
  const line = (key, cls) => svg.append(s('polyline', { points: curve.map((c, i) => `${X(curve.length === 1 ? 0 : i)},${Y(c[key])}`).join(' '), class: `ev-line ${cls}` }));
  line('avg', 'ev-avg'); line('best', 'ev-best');
  curve.forEach((c, i) => svg.append(s('circle', { cx: X(curve.length === 1 ? 0 : i), cy: Y(c.best), r: 3.2, class: 'ev-pt' }), s('text', { x: X(curve.length === 1 ? 0 : i), y: H - 6, 'text-anchor': 'middle', class: 'ev-t' }, `R${c.round}`)));
  return svg;
}

/** Árbol genealógico del campeón: padres arriba, hijo abajo. */
export function lineage(getCreature, rootId, maxDepth = 3) {
  const levels = [];
  const walk = (id, d) => { (levels[d] = levels[d] || []).push(id); const c = getCreature(id); if (c && c.parents && d < maxDepth) c.parents.forEach((p) => walk(p, d + 1)); };
  walk(rootId, 0);
  const widthN = Math.max(...levels.map((l) => l.length));
  const NW = 64, NH = 38, GX = 12, GY = 34;
  const W = Math.max(NW, widthN * (NW + GX));
  const H = levels.length * (NH + GY) - GY;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'tree', width: W, height: H, role: 'img', 'aria-label': 'Árbol genealógico del campeón' });
  const pos = new Map();
  // Colocación por niveles (el campeón abajo, antepasados arriba).
  const order = [];
  const place = (id, d, x0, x1) => { const c = getCreature(id); const xm = (x0 + x1) / 2; order.push({ id, d, x: xm }); if (c && c.parents && d < maxDepth) { const mid = (x0 + x1) / 2; place(c.parents[0], d + 1, x0, mid); place(c.parents[1], d + 1, mid, x1); } };
  place(rootId, 0, 0, W);
  const depthMax = Math.max(...order.map((o) => o.d));
  order.forEach((o) => pos.set(`${o.d}:${o.id}:${Math.round(o.x)}`, o));
  const yOf = (d) => (depthMax - d) * (NH + GY);
  order.forEach((o) => { const c = getCreature(o.id); if (c && c.parents && o.d < maxDepth) order.filter((q) => q.d === o.d + 1 && c.parents.includes(q.id) && Math.abs(q.x - o.x) <= W / 2 ** (o.d + 1) + 1).forEach((q) => svg.append(s('path', { d: `M${q.x} ${yOf(q.d) + NH} C${q.x} ${yOf(q.d) + NH + GY / 2} ${o.x} ${yOf(o.d) - GY / 2} ${o.x} ${yOf(o.d)}`, class: 'tr-edge' }))); });
  order.forEach((o) => {
    const c = getCreature(o.id);
    const g = s('g', { class: 'tr-node' + (o.d === 0 ? ' root' : '') + (c && c.alive ? '' : ' dead'), transform: `translate(${o.x - NW / 2} ${yOf(o.d)})` });
    g.append(s('rect', { width: NW, height: NH, rx: 10 }), s('text', { x: NW / 2, y: 16, 'text-anchor': 'middle', class: 'tr-id' }, `#${o.id}`), s('text', { x: NW / 2, y: 30, 'text-anchor': 'middle', class: 'tr-sc' }, c ? `${avg(c.blocks).toFixed(1)}` : ''));
    svg.append(g);
  });
  return svg;
}

/** Fuerza media de cada bloque entre las criaturas vivas, ronda a ronda. */
export function blockEvolution(curve) {
  const W = 320, H = 150, pl = 28, pr = 8, pt = 10, pb = 22;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'evo', role: 'img', 'aria-label': 'Evolución de cada bloque' });
  const all = curve.filter((c) => c.blocks).flatMap((c) => KEYS.map((k) => c.blocks[k]));
  const lo = all.length ? Math.max(0, Math.floor(Math.min(...all)) - 1) : 0, hi = all.length ? Math.min(10, Math.ceil(Math.max(...all)) + 1) : 10;
  for (const v of [lo, (lo + hi) / 2, hi]) { const y = pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo || 1)); svg.append(s('line', { x1: pl, x2: W - pr, y1: y, y2: y, class: 'ev-grid' }), s('text', { x: pl - 6, y: y + 3, 'text-anchor': 'end', class: 'ev-t' }, String(v))); }
  const rows = curve.filter((c) => c.blocks);
  if (!rows.length) return svg;
  const X = (i) => pl + (rows.length === 1 ? 0 : ((W - pl - pr) * i) / (rows.length - 1));
  const Y = (v) => pt + (H - pt - pb) * (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo || 1));
  KEYS.forEach((k) => svg.append(s('polyline', { points: rows.map((c, i) => `${X(i)},${Y(c.blocks[k])}`).join(' '), class: 'ev-line', stroke: colorOf(k), 'stroke-width': 2.2 })));
  rows.forEach((c, i) => svg.append(s('text', { x: X(i), y: H - 6, 'text-anchor': 'middle', class: 'ev-t' }, `R${c.round}`)));
  return svg;
}
