// Sistemas de juego del Coliseo: logros, predicciones y salón de la fama (persistente entre guerras).
import { h, $, clear, toast, store, fmt1 } from './util.js';
import { icon } from './icons.js';
import { sfx } from './sfx.js';
import { getCfg } from './config.js';

// ── Logros ──
export const ACHIEVEMENTS = [
  ['first', 'Primera sangre', 'Se juega el primer combate', 'swords'],
  ['streak', 'Imparable', 'Una criatura gana 5 combates seguidos', 'flame'],
  ['upset', 'David contra Goliat', 'Gana una criatura que nació mucho más débil', 'bolt'],
  ['trap', 'Cazatrampas', 'El Juez descalifica un intento de trampa', 'skull'],
  ['legend', 'Nace una leyenda', 'Una criatura alcanza 8/10 de fuerza', 'star'],
  ['kid', 'Primer hijo', 'Nace la primera criatura cruzada', 'dna'],
  ['super', 'Superó a sus padres', 'Un hijo nace más fuerte que papá y mamá', 'merge'],
  ['final', 'Los 4 finalistas', 'Quedan solo 4 criaturas vivas', 'shield'],
  ['champ', 'Campeón', 'La guerra termina con un campeón', 'trophy'],
];
export function mountAchievements(war) {
  const box = () => $('#achv');
  const have = () => new Set((war.state && war.state.achv) || []);
  function draw() {
    const b = clear(box()), got = have();
    for (const [k, name, desc, ic] of ACHIEVEMENTS) b.append(h('div', { class: 'ach' + (got.has(k) ? ' on' : ''), title: desc }, h('span', { class: 'ach-ic' }, icon(ic, 18)), h('span', {}, h('b', { text: name }), h('small', { text: desc }))));
  }
  function unlock(k) {
    const s = war.state;
    if (!s) return;
    s.achv = s.achv || [];
    if (s.achv.includes(k)) return;
    s.achv.push(k);
    const a = ACHIEVEMENTS.find((x) => x[0] === k);
    toast(`Logro: ${a[1]}`);
    sfx.win();
    draw();
  }
  war.on((type, d) => {
    const s = war.state;
    if (type === 'init' || type === 'reset') draw();
    if (!s) return;
    if (type === 'battle') {
      unlock('first');
      if (d.streak >= 5) unlock('streak');
      if (d.cheat) unlock('trap');
      const wStart = d.winnerId === d.aId ? d.startA : d.startB, lStart = d.winnerId === d.aId ? d.startB : d.startA;
      if (wStart + 2 < lStart) unlock('upset');
      if (s.creatures.some((c) => c.score >= 8)) unlock('legend');
      if (s.creatures.filter((c) => c.alive).length <= 4) unlock('final');
    }
    if (type === 'cross') {
      unlock('kid');
      const c = war.getCreature(d.id);
      if (c && c.parents) { const ps = c.parents.map((id) => war.getCreature(id)).filter(Boolean); if (ps.length === 2 && ps.every((p) => c.score > p.score)) unlock('super'); }
    }
    if (type === 'done') unlock('champ');
  });
}

// ── Predicciones ──
const PKEY = 'pcol_pred';
export function mountPredictions(war) {
  let pick = null; // {a, b, id}
  const load = () => { try { return JSON.parse(store.get(PKEY) || '') || { hit: 0, total: 0, streak: 0 }; } catch { return { hit: 0, total: 0, streak: 0 }; } };
  let rec = load();
  const bar = () => $('#predBar');
  const score = () => `Tu olfato: ${rec.hit}/${rec.total}${rec.streak >= 2 ? ` · racha ${rec.streak}` : ''}`;
  function showPick(a, b) {
    const el = clear(bar());
    el.hidden = false;
    el.append(h('span', { class: 'pb-q' }, icon('target', 18), '¿Quién gana?'),
      ...[a, b].map((c) => h('button', { type: 'button', class: 'btn pb-btn', onclick: (ev) => { pick = { a: a.id, b: b.id, id: c.id }; const me = ev.currentTarget; el.querySelectorAll('button').forEach((x) => { x.disabled = true; x.classList.toggle('chosen', x === me); }); war.predicted(); sfx.hit(); } }, `#${c.id}`)),
      h('span', { class: 'pb-s', text: score() }));
  }
  war.on((type, d) => {
    if (type === 'reset' || type === 'init') { bar().hidden = true; pick = null; }
    if (type === 'pending' && getCfg().predict && war.state.speed !== 'turbo') { pick = null; showPick(war.getCreature(d.pair[0]), war.getCreature(d.pair[1])); }
    if (type === 'pending' && (!getCfg().predict || war.state.speed === 'turbo')) bar().hidden = true;
    if (type === 'battle' && pick && ((pick.a === d.aId && pick.b === d.bId))) {
      const ok = pick.id === d.winnerId;
      rec.total++; if (ok) { rec.hit++; rec.streak++; } else rec.streak = 0;
      store.set(PKEY, JSON.stringify(rec));
      const el = clear(bar());
      el.hidden = false;
      el.append(h('span', { class: 'pb-q ' + (ok ? 'good' : 'bad') }, icon(ok ? 'check' : 'x', 18), ok ? '¡Acertaste!' : 'Fallaste'), h('span', { class: 'pb-s', text: score() }));
      pick = null;
    }
  });
}

// ── Salón de la fama (guardado en el navegador) ──
const HKEY = 'pcol_hof';
export const hofList = () => { try { return JSON.parse(store.get(HKEY) || '[]'); } catch { return []; } };
export function saveToHof(entry) {
  const list = hofList().filter((e) => e.date !== entry.date);
  list.unshift(entry);
  while (list.length > 10) list.pop();
  while (list.length > 1 && JSON.stringify(list).length > 1_800_000) list.pop();
  store.set(HKEY, JSON.stringify(list));
}
export function drawHof(onOpen) {
  const box = clear($('#famaList'));
  const list = hofList();
  if (!list.length) { box.append(h('p', { class: 'empty', text: 'Aquí quedan guardados tus campeones de todas las guerras. Todavía no hay ninguno.' })); return; }
  for (const e of list) box.append(h('button', { type: 'button', class: 'hof', onclick: () => onOpen(e) },
    h('span', { class: 'hof-ic' }, icon('trophy', 22)),
    h('span', { class: 'hof-t' }, h('b', { text: `Campeón #${e.id} · ${fmt1(e.score)}/10` }), h('small', { text: e.idea.length > 70 ? e.idea.slice(0, 68) + '…' : e.idea }), h('small', { text: `${e.words} palabras · ${new Date(e.date).toLocaleDateString('es')}` }))));
}
