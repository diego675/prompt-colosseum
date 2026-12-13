// Interfaz en vivo: arena, escenario de batalla, cruces, historial. Todo con h(); sin innerHTML.
import { h, $, clear, fmt1 } from './util.js';
import { BLOCKS, colorOf } from './dna.js';
import { openViewer } from './viewer.js';
import { icon } from './icons.js';

export function mountUI(war) {
  const dead = new Set();
  const cards = new Map();
  let filter = 'todas';
  const S = () => war.state;
  const open = (id) => { const c = war.getCreature(id); if (c) openViewer(c, war.getCreature); };

  function dna(blocks) {
    return h('span', { class: 'dna' }, blocks.map((b) => h('i', { vars: { '--c': colorOf(b.key), '--h': `${Math.max(8, b.strength * 10)}%` } })));
  }
  function card(c) {
    const el = h('button', { type: 'button', class: 'cr' + (c.parents ? ' kid' : ''), 'data-id': c.id, 'aria-label': `Criatura ${c.id}`, onclick: () => open(c.id) },
      h('span', { class: 'cr-top' }, h('span', { class: 'cr-id', text: `#${c.id}` }), h('span', { class: 'cr-sc', text: fmt1(c.score) })),
      dna(c.blocks),
      h('span', { class: 'cr-meta', text: c.style || 'híbrido' }));
    cards.set(c.id, el);
    if (dead.has(c.id)) el.classList.add('dead');
    return el;
  }
  function refreshCard(c) {
    const el = cards.get(c.id);
    if (!el) return;
    el.querySelector('.cr-sc').textContent = fmt1(c.score);
    el.querySelector('.dna').replaceWith(dna(c.blocks));
    el.setAttribute('aria-label', `Criatura ${c.id}${dead.has(c.id) ? ' caída' : ''}`);
  }
  function applyFilter() {
    for (const [id, el] of cards) el.hidden = filter === 'vivas' ? dead.has(id) : filter === 'caidas' ? !dead.has(id) : false;
  }
  function syncGrid() {
    const g = $('#grid');
    const st = S();
    if (!st || !st.creatures.length) { cards.clear(); clear(g).append(h('p', { class: 'empty', text: 'Todavía no ha nacido nadie.' })); return; }
    if (g.querySelector('.empty')) clear(g);
    for (const c of st.creatures) if (!cards.has(c.id)) g.append(card(c));
    applyFilter();
  }
  function count() {
    const st = S();
    const total = st ? st.creatures.length : 0;
    $('#countN').textContent = String(total - dead.size);
    $('#countOf').textContent = `/ ${total}`;
    let p = 0;
    if (st) {
      if (st.phase === 'analyst') p = 2;
      else if (st.phase === 'spawn') p = 5 + 20 * Math.min(1, total / st.size);
      else if (st.phase === 'fight') p = 25 + 70 * (dead.size / Math.max(1, total - 1));
      else if (st.phase === 'polish') p = 97;
      else p = 100;
    }
    $('#progBar').style.width = `${Math.min(100, p)}%`;
  }
  const PHASES = { analyst: 'El Reclutador estudia tu idea…', spawn: 'El Creador y el Entrenador hacen nacer a las criaturas…', fight: 'Guerra en marcha', polish: 'El Doctor pule al campeón y lo examina…', done: '¡Tenemos campeón!' };
  const PHASE_IC = { analyst: 'search', spawn: 'egg', fight: 'swords', polish: 'pulse', done: 'trophy' };
  function phase() {
    const st = S();
    if (!st) return;
    let t = PHASES[st.phase] || '';
    if (st.phase === 'fight') t = st.phaseDetail === 'cross' ? `Ronda ${st.round}: los ganadores se cruzan…` : `Ronda ${st.round} · desafío ${st.challenge ? st.challenge.level : ''}`;
    $('#phaseText').textContent = t;
    clear($('#phaseIc')).append(icon(st.phaseDetail === 'cross' && st.phase === 'fight' ? 'merge' : PHASE_IC[st.phase] || 'bolt', 18));
    const bits = [];
    if (st.analysis) bits.push(st.analysis.battleType);
    bits.push(`${st.battles} batallas`);
    $('#hudMeta').textContent = bits.join(' · ');
    count();
    pauseBtn();
  }
  function pauseBtn() {
    const st = S();
    const b = $('#pauseBtn');
    if (!st) return;
    b.hidden = st.phase === 'done';
    const resume = !war.running || war.paused;
    clear(b).append(icon(resume ? 'play' : 'pause', 18), !war.running ? 'Reanudar' : war.paused ? 'Continuar' : 'Pausar');
  }

  function fighter(c, side, score) {
    return h('div', { class: 'fighter' + (side === 'B' ? ' b' : ''), 'data-side': side },
      h('div', { class: 'f-head' }, h('span', { class: 'f-id', text: `#${c.id}` }), h('span', { class: 'f-sc', text: score == null ? '?' : fmt1(score) })),
      h('div', { class: 'f-style', text: c.parents ? `híbrido de #${c.parents[0]} + #${c.parents[1]}` : c.style || '' }),
      c.blocks.map((b) => h('div', { class: 'f-row', vars: { '--c': colorOf(b.key), '--w': `${b.strength * 10}%` } },
        h('div', { class: 'f-lab' }, icon(b.key, 12), h('span', { text: BLOCKS.find((x) => x.key === b.key).title }), h('b', { text: fmt1(b.strength) })),
        h('div', { class: 'f-bar' }, h('i')))),
      h('div', { class: 'mark', text: '' }));
  }
  function stage(a, b, scoreA, scoreB, tag, finished) {
    const st = clear($('#stage'));
    st.classList.toggle('done', !!finished);
    st.append(h('div', { class: 'tag', text: tag }), fighter(a, 'A', scoreA), fighter(b, 'B', scoreB), h('div', { class: 'vs', text: 'VS' }));
    return st;
  }

  function onPending({ pair, challenge }) {
    const a = war.getCreature(pair[0]), b = war.getCreature(pair[1]);
    stage(a, b, null, null, `Ronda ${S().round} · ${challenge.level}`, false);
    cards.get(a.id)?.classList.add('hot');
    cards.get(b.id)?.classList.add('hot');
    const v = $('#verdict');
    v.hidden = false;
    clear(v).append(h('div', { class: 'v-title' }, icon('scale', 20), h('span', { text: 'El Juez está deliberando…' }), h('span', { class: `badge l-${challenge.level}`, text: challenge.level })), h('p', { class: 'v-ch', text: challenge.text }));
  }

  function onBattle(ev) {
    const a = war.getCreature(ev.aId), b = war.getCreature(ev.bId);
    const st = stage(a, b, ev.scoreA, ev.scoreB, `Ronda ${ev.round} · ${ev.level}`, true);
    const [wSide, lSide] = ev.winnerId === a.id ? ['A', 'B'] : ['B', 'A'];
    const w = st.querySelector(`[data-side="${wSide}"]`), l = st.querySelector(`[data-side="${lSide}"]`);
    w.classList.add('win'); l.classList.add('lose');
    w.querySelector('.mark').append(icon('trophy', 16), 'GANA');
    l.querySelector('.mark').append(icon('skull', 16), 'MUERE');
    const v = $('#verdict');
    v.hidden = false;
    const judgeBadge = ev.judge === 'demo' ? h('span', { class: 'badge warn', text: 'Modo demostración' }) : ev.judge === 'respaldo' ? h('span', { class: 'badge warn', text: 'Juez de respaldo' }) : null;
    clear(v).append(
      h('div', { class: 'v-title' }, icon('scale', 20), h('span', { text: 'Veredicto del Juez' }), h('span', { class: `badge l-${ev.level}`, text: ev.level }), ev.cheat ? h('span', { class: 'badge dq', text: 'TRAMPA DETECTADA' }) : null, judgeBadge),
      h('p', { text: ev.reason }));
    dead.add(ev.loserId);
    const lc = cards.get(ev.loserId);
    if (lc) { lc.classList.add('dead'); lc.classList.remove('hot'); }
    cards.get(ev.winnerId)?.classList.remove('hot');
    refreshCard(war.getCreature(ev.winnerId));
    refreshCard(war.getCreature(ev.loserId));
    applyFilter();
    count();
    lists();
  }

  function chips(blocks, pick, dimIf) {
    return h('div', { class: 'chips6' }, blocks.map((b) => h('div', { class: 'cb' + (dimIf(b) ? ' dim' : '') + (pick && b.from === 'mut' ? ' mut' : ''), vars: { '--c': colorOf(b.key) }, title: BLOCKS.find((x) => x.key === b.key).title, text: pick ? (b.from === 'A' ? 'P' : b.from === 'B' ? 'M' : '✦') : fmt1(b.strength) })));
  }
  function crossings() {
    const box = $('#crossList');
    const st = S();
    clear(box);
    if (!st || !st.crossings.length) { box.append(h('p', { class: 'empty', text: 'Cuando una ronda deja 5 o más ganadores, se cruzan y nacen hijos con bloques de papá y mamá.' })); return; }
    for (const x of st.crossings.slice(0, 8)) {
      const f = war.getCreature(x.parents[0]), m = war.getCreature(x.parents[1]);
      box.append(h('div', { class: 'cross' },
        h('h4', {}, 'Hijo de ', h('b', { text: `#${x.parents[0]} + #${x.parents[1]}` }), ` → #${x.childId}`),
        f ? [h('div', { class: 'row-l', text: `Papá #${f.id}` }), chips(f.blocks.map((b, i) => ({ ...b, from: x.blocks[i].from })), false, (b) => b.from !== 'A')] : null,
        m ? [h('div', { class: 'row-l', text: `Mamá #${m.id}` }), chips(m.blocks.map((b, i) => ({ ...b, from: x.blocks[i].from })), false, (b) => b.from !== 'B')] : null,
        h('div', { class: 'arrow' }, icon('down', 22)),
        h('div', { class: 'row-l', text: `Hijo #${x.childId} · P = de papá, M = de mamá, ✦ = mutación` }),
        chips(x.blocks, true, () => false),
        h('small', { text: `Ronda ${x.round}` })));
    }
  }
  function lists() {
    const st = S();
    const rank = clear($('#rank')), feed = clear($('#feed'));
    if (!st) return;
    const top = st.creatures.filter((c) => !dead.has(c.id)).sort((a, b) => b.score - a.score).slice(0, 8);
    if (!top.length) rank.append(h('li', { class: 'empty', text: 'Sin datos todavía.' }));
    for (const c of top) rank.append(h('li', {}, h('button', { type: 'button', onclick: () => open(c.id) },
      h('b', { text: `Criatura #${c.id}` }), `: empezó en ${fmt1(c.startScore)}/10, ganó ${c.wins} ${c.wins === 1 ? 'batalla' : 'batallas'}, ahora va en `, h('b', { text: `${fmt1(c.score)}/10` }))));
    if (!st.feed.length) feed.append(h('li', { class: 'empty', text: 'Sin combates todavía.' }));
    for (const f of st.feed.slice(0, 12)) feed.append(h('li', {}, h('span', { class: 'w', text: `#${f.win}` }), ` venció a #${f.lose} (ronda ${f.round}). ${f.reason}`));
  }

  function full() {
    const st = S();
    cards.clear(); dead.clear(); clear($('#grid'));
    $('#hud').hidden = !st;
    if (!st) {
      $('#grid').append(h('p', { class: 'empty', text: 'Todavía no ha nacido nadie.' }));
      clear($('#stage')).append(h('div', { class: 'stage-empty', id: 'stageEmpty', text: 'Aquí pelean las criaturas. Pulsa «¡Que empiece la guerra!».' }));
      $('#verdict').hidden = true; $('#campeon').hidden = true;
      crossings(); lists();
      return;
    }
    for (const c of st.creatures) if (!c.alive) dead.add(c.id);
    syncGrid(); crossings(); lists(); phase();
    $('#notice').hidden = true;
  }

  war.on((type, d) => {
    if (type === 'init' || type === 'reset') full();
    else if (type === 'phase' || type === 'round' || type === 'analysis' || type === 'roundEnd' || type === 'speed') { phase(); if (type === 'roundEnd') lists(); }
    else if (type === 'spawn') { syncGrid(); count(); phase(); }
    else if (type === 'pending') onPending(d);
    else if (type === 'battle') onBattle(d);
    else if (type === 'cross') { syncGrid(); count(); crossings(); phase(); }
    else if (type === 'paused' || type === 'resumed') { $('#notice').hidden = true; pauseBtn(); }
    else if (type === 'notice') notice(d, false);
    else if (type === 'error') { notice(`Se detuvo: ${d}. Tu guerra está guardada: pulsa «Reanudar».`, true); pauseBtn(); }
    else if (type === 'exam') { const v = clear($('#verdict')); v.hidden = false; v.append(h('div', { class: 'v-title' }, icon('pulse', 20), 'Examen final: pulido contra original'), h('p', { text: d.reason })); count(); }
    else if (type === 'done') { count(); phase(); }
  });
  function notice(msg, err) { const n = $('#notice'); n.hidden = !msg; n.textContent = msg || ''; n.classList.toggle('err', !!err); }

  return { setFilter(f) { filter = f; applyFilter(); }, notice, refresh: full };
}
