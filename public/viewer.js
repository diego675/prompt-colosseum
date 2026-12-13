// Visor de bloques: una criatura como piezas LEGO de colores apiladas, con fuerza y origen de cada bloque.
import { h, $, clear, fmt1 } from './util.js';
import { BLOCKS, colorOf } from './dna.js';
import { icon } from './icons.js';
import { radar } from './charts.js';
import { rarity } from './dna.js';

export function pips(strength, color) {
  const on = Math.round(strength);
  return h('div', { class: 'pips', vars: { '--c': color } }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < on ? 'on' : '' })));
}

function textBlock(text) {
  const t = text || '(vacío)';
  if (t.length < 520) return h('p', { class: 'b-text', text: t });
  const p = h('p', { class: 'b-text clamp', text: t });
  const btn = h('button', { type: 'button', class: 'more', onclick: () => { const c = p.classList.toggle('clamp'); btn.textContent = c ? 'Ver completo' : 'Ver menos'; } }, 'Ver completo');
  return h('div', {}, p, btn, h('small', { class: 'wc', text: `${(t.match(/\S+/g) || []).length} palabras` }));
}

export function bricks(blocks, creature, getCreature) {
  return blocks.map((b) => {
    const color = colorOf(b.key);
    const info = BLOCKS.find((x) => x.key === b.key);
    let from = null;
    if (b.from && creature && creature.parents) {
      const [f, m] = creature.parents;
      from = b.from === 'A' ? `de papá #${f}` : b.from === 'B' ? `de mamá #${m}` : '✦ mutación';
    }
    return h('div', { class: 'brick', vars: { '--c': color } },
      h('div', { class: 'b-head' },
        h('span', { class: 'b-ic' }, icon(b.key, 18)),
        h('span', { class: 'b-title', text: info ? info.title : b.key.toUpperCase() }),
        from && h('span', { class: 'b-from', text: from }),
        h('span', { class: 'b-str', text: `${fmt1(b.strength)}/10` }),
        pips(b.strength, color)),
      textBlock(b.content));
  });
}

let lastFocus = null;
export function closeViewer() {
  $('#viewer').hidden = true;
  document.body.style.overflow = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

/** Abre la hoja inferior con cualquier contenido (la usa también Configuración). */
export function openSheet(title, ...nodes) {
  lastFocus = document.activeElement;
  const sheet = clear($('#sheet'));
  sheet.append(h('div', { class: 's-head' }, h('h3', { id: 'viewerTitle', text: title }), h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', onclick: closeViewer }, icon('x', 22))), ...nodes);
  $('#viewer').hidden = false;
  document.body.style.overflow = 'hidden';
  sheet.scrollTop = 0;
  sheet.querySelector('.x').focus();
}

export function openViewer(c, getCreature) {
  lastFocus = document.activeElement;
  const sheet = clear($('#sheet'));
  const status = c.alive ? 'viva' : `cayó en la ronda ${c.diedRound ?? '?'}`;
  const hist = c.history.slice(-14).reverse();
  sheet.append(
    h('div', { class: 's-head' },
      h('h3', { id: 'viewerTitle', text: `Criatura #${c.id}` }),
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', onclick: closeViewer }, icon('x', 22))),
    h('p', { class: 's-sub', text: `${c.style || 'sin estilo'} · ${c.parents ? `hijo de #${c.parents[0]} + #${c.parents[1]} (gen. ${c.gen})` : 'criatura original'} · ${status}` }),
    h('div', { class: 'v-radar' }, radar([{ blocks: c.blocks, cls: 'a' }], { labels: true })),
    h('p', { class: 's-sub', text: `Rareza ${rarity(c.score).name} · empezó en ${fmt1(c.startScore)}/10 · ${c.wins} ${c.wins === 1 ? 'victoria' : 'victorias'} · ahora ${fmt1(c.score)}/10` }),
    ...bricks(c.blocks, c, getCreature),
    hist.length ? h('h4', { class: 'h3', text: 'Sus combates' }) : null,
    hist.length ? h('ul', { class: 's-hist' }, hist.map((e) => h('li', {},
      h('span', { class: e.won ? 'w' : 'l', text: e.won ? 'Victoria' : 'Derrota' }),
      ` · ronda ${e.round === 99 ? 'final' : e.round} vs #${e.vs} · ${fmt1(e.score)}/10 — ${e.reason}`))) : null);
  $('#viewer').hidden = false;
  document.body.style.overflow = 'hidden';
  sheet.scrollTop = 0;
  sheet.querySelector('.x').focus();
}

export function initViewer() {
  $('#viewerBg').addEventListener('click', closeViewer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#viewer').hidden) closeViewer(); });
}
