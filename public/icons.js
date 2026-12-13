// Iconos propios del Coliseo (SVG construidos con createElementNS; sin innerHTML ni imágenes externas).
const NS = 'http://www.w3.org/2000/svg';
const P = (d) => ['path', { d }];
const C = (cx, cy, r) => ['circle', { cx, cy, r }];
const R = (x, y, w, h, rx = 2) => ['rect', { x, y, width: w, height: h, rx }];
const L = (d) => ['path', { d }];

const ICONS = {
  swords: [P('M14.5 17.5 4 7V4h3l10.5 10.5'), P('M13 19l6-6'), P('M16 16l4 4'), P('M19 21l2-2'), P('M9.5 6.5 14 11'), P('M9.5 17.5 4 20l2.5-5.5'), P('M20 4h-3l-3 3')],
  trophy: [P('M6 9H4.5a2.5 2.5 0 0 1 0-5H6'), P('M18 9h1.5a2.5 2.5 0 0 0 0-5H18'), P('M4 22h16'), P('M10 14.7V17c0 .6-.5 1-1 1.2C7.8 18.8 7 20.2 7 22'), P('M14 14.7V17c0 .6.5 1 1 1.2 1.2.6 2 2 2 3.8'), P('M18 2H6v7a6 6 0 0 0 12 0V2z')],
  skull: [P('M9 12h.01'), P('M15 12h.01'), P('M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5'), P('M19 10a7 7 0 1 0-14 0c0 2.4 1.2 4.5 3 5.7V19a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-3.3c1.8-1.2 3-3.3 3-5.7z')],
  bricks: [R(5, 3, 14, 3.4, 1), R(3, 8, 14, 3.4, 1), R(7, 13, 14, 3.4, 1), R(4, 18, 13, 3.4, 1)],
  scale: [P('M12 3v18'), P('M7 21h10'), P('M5 7h14'), P('M5 7l-3 7a3 3 0 0 0 6 0L5 7z'), P('M19 7l-3 7a3 3 0 0 0 6 0l-3-7z')],
  egg: [P('M12 3C8 3 5 10 5 14a7 7 0 0 0 14 0c0-4-3-11-7-11z'), P('M9 14a3 3 0 0 0 3 3')],
  merge: [C(6, 5.5, 2.5), C(18, 5.5, 2.5), C(12, 19, 2.5), P('M6 8v1.5A3.5 3.5 0 0 0 9.5 13h5a3.5 3.5 0 0 0 3.5-3.5V8'), P('M12 13v3.5')],
  shield: [P('M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3z'), P('m8.5 12 2.5 2.5 5-5')],
  bolt: [P('M13 2 4 14h7l-1 8 9-12h-7l1-8z')],
  download: [P('M12 3v12'), P('m7 11 5 5 5-5'), P('M4 20h16')],
  copy: [R(9, 9, 11, 11, 2), P('M5 15V6a2 2 0 0 1 2-2h8')],
  share: [C(6, 12, 3), C(18, 5, 3), C(18, 19, 3), P('m8.6 13.5 6.8 4'), P('m15.4 6.5-6.8 4')],
  pause: [R(6, 4, 4, 16, 1), R(14, 4, 4, 16, 1)],
  play: [P('M7 4.5v15l13-7.5z')],
  reset: [P('M3 12a9 9 0 1 0 3-6.7'), P('M3 4v5h5')],
  check: [P('m5 12.5 4.5 4.5L19 7.5')],
  alert: [P('M12 3 2 20h20L12 3z'), P('M12 10v4'), P('M12 17h.01')],
  server: [R(3, 4, 18, 7, 2), R(3, 13, 18, 7, 2), P('M7 7.5h.01'), P('M7 16.5h.01')],
  clock: [C(12, 12, 9), P('M12 7v5l3 2')],
  list: [P('M8 6h12'), P('M8 12h12'), P('M8 18h12'), P('M4 6h.01'), P('M4 12h.01'), P('M4 18h.01')],
  search: [C(11, 11, 7), P('m21 21-4.3-4.3')],
  flask: [P('M9 3h6'), P('M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3'), P('M7.5 15h9')],
  pulse: [P('M3 12h4l2-6 4 12 2-6h6')],
  user: [C(12, 8, 4), P('M4 21a8 8 0 0 1 16 0')],
  layers: [P('m12 3 10 5-10 5L2 8l10-5z'), P('m2 13 10 5 10-5'), P('m2 17.5 10 5 10-5')],
  target: [C(12, 12, 9), C(12, 12, 5), C(12, 12, 1)],
  sparkles: [P('M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8L11 3z'), P('M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z')],
  layout: [R(3, 3, 18, 18, 3), P('M3 9h18'), P('M9 21V9')],
  crown: [P('M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7z')],
  cpu: [R(6, 6, 12, 12, 2), R(9.5, 9.5, 5, 5, 1), P('M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4')],
  globe: [C(12, 12, 9), P('M3 12h18'), P('M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18')],
  flame: [P('M12 2s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-8z')],
  arrow: [P('M5 12h14'), P('m13 6 6 6-6 6')],
  down: [P('M12 4v16'), P('m6 14 6 6 6-6')],
  dna: [P('M7 3c0 6 10 6 10 12s-10 6-10 6'), P('M17 3c0 6-10 6-10 12s10 6 10 6'), P('M8.5 8h7'), P('M8.5 16h7')],
  heart: [P('M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z')],
  eye: [P('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'), C(12, 12, 3)],
  x: [P('M6 6l12 12'), P('M18 6 6 18')],
  megaphone: [P('M3 11v2a1 1 0 0 0 1 1h2l7 4V6L6 10H4a1 1 0 0 0-1 1z'), P('M16 9a4 4 0 0 1 0 6'), P('M19 6.5a8 8 0 0 1 0 11')],
  gear: [C(12, 12, 7), C(12, 12, 2.5), P('M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1')],
  tomb: [P('M6 21V10a6 6 0 0 1 12 0v11z'), P('M3 21h18'), P('M12 8v6'), P('M9.5 10.5h5')],
  tree: [C(12, 4.5, 2.5), C(5.5, 19, 2.5), C(18.5, 19, 2.5), P('M12 7v4'), P('M12 11H5.5v5.5'), P('M12 11h6.5v5.5')],
  chart: [P('M3 3v18h18'), P('M7 15l4-5 3 3 5-7')],
  radar: [P('M12 3l8 6-3 10H7L4 9z'), P('M12 12V3'), P('M12 12l8-3'), P('M12 12l-5 7')],
  volume: [P('M11 5 6 9H3v6h3l5 4V5z'), P('M15.5 9a4 4 0 0 1 0 6'), P('M18.5 6.5a8 8 0 0 1 0 11')],
  mute: [P('M11 5 6 9H3v6h3l5 4V5z'), P('M16 9l5 6'), P('M21 9l-5 6')],
  book: [P('M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z'), P('M8 7h7'), P('M8 11h7')],
  star: [P('M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z')],
  sliders: [P('M4 7h10'), P('M18 7h2'), P('M4 17h2'), P('M10 17h10'), C(16, 7, 2), C(8, 17, 2)],
};
ICONS.analyst = ICONS.search; ICONS.architect = ICONS.bricks; ICONS.examples = ICONS.flask; ICONS.critic = ICONS.scale;
ICONS.optimizer = ICONS.merge; ICONS.spawner = ICONS.egg; ICONS.battle = ICONS.swords; ICONS.champion = ICONS.trophy; ICONS.health = ICONS.pulse;
ICONS.rol = ICONS.user; ICONS.contexto = ICONS.layers; ICONS.tarea = ICONS.target; ICONS.ejemplos = ICONS.sparkles; ICONS.reglas = ICONS.shield; ICONS.formato = ICONS.layout;

export function icon(name, size = 20, cls = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ic ' + cls);
  for (const [tag, attrs] of ICONS[name] || ICONS.bricks) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (tag === 'circle' || tag === 'rect' || (tag === 'path' && /z\s*$/i.test(attrs.d || '')) || (tag === 'path' && /z[^a-z]*$/i.test(attrs.d || ''))) { el.setAttribute('fill', 'currentColor'); el.setAttribute('fill-opacity', '.13'); }
    svg.append(el);
  }
  return svg;
}
/** Rellena todos los <span data-i="nombre"> del HTML con su icono. */
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-i]').forEach((el) => { if (!el.firstChild) el.append(icon(el.dataset.i, Number(el.dataset.s) || 22)); });
}
