// Interfaz en vivo: arena, batalla por bloques (radar, barras de vida, narrador), cruces, historial y cementerio.
import { h, $, clear, fmt1, sleep, clamp } from './util.js';
import { BLOCKS, colorOf, rarity, titleOf } from './dna.js';
import { openViewer } from './viewer.js';
import { icon } from './icons.js';
import { radar, evolution, blockEvolution } from './charts.js';
import { getCfg } from './config.js';
import { sfx } from './sfx.js';

export function mountUI(war) {
  const dead = new Set();
  const cards = new Map();
  let filter = 'todas';
  let token = 0; // invalida animaciones de batallas anteriores
  const S = () => war.state;
  const open = (id) => { const c = war.getCreature(id); if (c) openViewer(c, war.getCreature); };
  const RC = (score) => `r${rarity(score).tier}`;

  function dna(blocks) {
    return h('span', { class: 'dna' }, blocks.map((b) => h('i', { vars: { '--c': colorOf(b.key), '--h': `${Math.max(8, b.strength * 10)}%` } })));
  }
  function card(c) {
    const el = h('button', { type: 'button', class: `cr ${RC(c.score)}` + (c.parents ? ' kid' : ''), 'data-id': c.id, 'aria-label': `Criatura ${c.id}`, onclick: () => open(c.id) },
      h('span', { class: 'cr-top' }, h('span', { class: 'cr-id', text: `#${c.id}` }), h('span', { class: 'cr-sc', text: fmt1(c.score) })),
      dna(c.blocks),
      h('span', { class: 'cr-meta', text: `${rarity(c.score).name} · ${c.style || 'híbrido'}` }));
    cards.set(c.id, el);
    if (dead.has(c.id)) el.classList.add('dead');
    return el;
  }
  function refreshCard(c) {
    const el = cards.get(c.id);
    if (!el) return;
    el.querySelector('.cr-sc').textContent = fmt1(c.score);
    el.querySelector('.dna').replaceWith(dna(c.blocks));
    el.querySelector('.cr-meta').textContent = `${rarity(c.score).name} · ${c.style || 'híbrido'}`;
    el.className = el.className.replace(/\br\d\b/, RC(c.score));
    el.setAttribute('aria-label', `Criatura ${c.id}${dead.has(c.id) ? ' caída' : ''}`);
  }
  function applyFilter() { for (const [id, el] of cards) el.hidden = filter === 'vivas' ? dead.has(id) : filter === 'caidas' ? !dead.has(id) : false; }
  function syncGrid() {
    const g = $('#grid'), st = S();
    if (!st || !st.creatures.length) { cards.clear(); clear(g).append(h('p', { class: 'empty', text: 'Todavía no ha nacido nadie.' })); return; }
    if (g.querySelector('.empty')) clear(g);
    let born = false;
    for (const c of st.creatures) if (!cards.has(c.id)) { g.append(card(c)); born = true; }
    if (born) sfx.born();
    applyFilter();
  }
  function count() {
    const st = S();
    const total = st ? st.creatures.length : 0;
    const nowN = String(total - dead.size), cn = $('#countN');
    if (cn.textContent !== nowN) { cn.textContent = nowN; cn.classList.remove('tick'); void cn.offsetWidth; cn.classList.add('tick'); }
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
  const PHASES = { analyst: 'El Reclutador estudia tu idea…', spawn: 'El Creador y el Entrenador hacen nacer a las criaturas…', fight: 'Guerra en marcha', polish: 'El Doctor escribe la Biblia del campeón y lo examina…', done: '¡Tenemos campeón!' };
  const PHASE_IC = { analyst: 'search', spawn: 'egg', fight: 'swords', polish: 'book', done: 'trophy' };
  function phase() {
    const st = S();
    if (!st) return;
    let t = PHASES[st.phase] || '';
    if (st.phase === 'fight') t = st.phaseDetail === 'cross' ? `Ronda ${st.round}: los ganadores se cruzan…` : `Ronda ${st.round} · desafío ${st.challenge ? st.challenge.level : ''}`;
    $('#phaseText').textContent = t;
    $('#hud').classList.toggle('fin', st.phase === 'done');
    clear($('#phaseIc')).append(icon(st.phaseDetail === 'cross' && st.phase === 'fight' ? 'merge' : PHASE_IC[st.phase] || 'bolt', 18));
    const bits = [];
    if (st.analysis) bits.push(st.analysis.battleType);
    bits.push(`${st.battles} batallas`);
    $('#hudMeta').textContent = bits.join(' · ');
    count();
    pauseBtn();
  }
  function pauseBtn() {
    const st = S(), b = $('#pauseBtn');
    if (!st) return;
    b.hidden = st.phase === 'done';
    const resume = !war.running || war.paused;
    clear(b).append(icon(resume ? 'play' : 'pause', 18), !war.running ? 'Reanudar' : war.paused ? 'Continuar' : 'Pausar');
  }

  // ── Escenario de batalla ──
  function fighter(c, side, score) {
    const r = rarity(c.score);
    return h('div', { class: `fighter ${RC(c.score)}` + (side === 'B' ? ' b' : ''), 'data-side': side },
      h('div', { class: 'f-head' }, h('span', { class: 'f-id', text: `#${c.id}` }), h('span', { class: 'f-sc', text: score == null ? '…' : fmt1(score) })),
      h('div', { class: 'f-rar' }, icon('star', 12), h('span', { text: r.name }), h('span', { class: 'f-style', text: c.parents ? `híbrido #${c.parents[0]}+#${c.parents[1]}` : c.style || '' })),
      h('div', { class: 'hp' }, h('i')),
      h('div', { class: 'mark' }));
  }
  function panel(a, b) {
    const rows = BLOCKS.map((bl) => h('div', { class: 'tug', 'data-k': bl.key, vars: { '--c': bl.color } },
      h('span', { class: 'tv a', text: '' }),
      h('span', { class: 'tb a' }, h('i')),
      h('span', { class: 'ti', title: bl.title }, icon(bl.key, 16)),
      h('span', { class: 'tb b' }, h('i')),
      h('span', { class: 'tv b', text: '' })));
    return h('div', { class: 'panel' },
      h('div', { class: 'rd-wrap' }, radar([{ blocks: a.blocks, cls: 'a' }, { blocks: b.blocks, cls: 'b' }], { labels: false }), h('div', { class: 'rd-key' }, h('span', { class: 'ka', text: `#${a.id}` }), h('span', { class: 'kb', text: `#${b.id}` }))),
      h('div', { class: 'tugs' }, rows));
  }
  function stage(a, b, scoreA, scoreB, tag, finished) {
    const st = clear($('#stage'));
    st.classList.toggle('done', !!finished);
    st.append(h('div', { class: 'tag', text: tag }), fighter(a, 'A', scoreA), fighter(b, 'B', scoreB), h('div', { class: 'vs', text: 'VS' }), panel(a, b));
    return st;
  }
  const narr = (text, kind = '') => {
    const n = $('#narr');
    if (!getCfg().narrator || !text) { n.hidden = true; return; }
    n.hidden = false; n.className = `narr ${kind}`;
    clear(n).append(icon('megaphone', 18), h('span', { text }));
  };

  function onPending({ pair, challenge }) {
    token++;
    const a = war.getCreature(pair[0]), b = war.getCreature(pair[1]);
    stage(a, b, null, null, `Ronda ${S().round} · ${challenge.level}`, false);
    cards.get(a.id)?.classList.add('hot'); cards.get(b.id)?.classList.add('hot');
    const v = $('#verdict');
    v.hidden = false;
    clear(v).append(h('div', { class: 'v-title' }, icon('scale', 20), h('span', { text: 'El Juez está deliberando…' }), h('span', { class: `badge l-${challenge.level}`, text: challenge.level })), h('p', { class: 'v-ch', text: challenge.text }));
    narr(`Se enfrentan la #${a.id} y la #${b.id}. Desafío ${challenge.level}.`);
    sfx.hit();
  }

  function commentary(ev, a, b) {
    const w = ev.winnerId === a.id ? a : b, l = ev.winnerId === a.id ? b : a;
    const ws = ev.winnerId === a.id ? ev.scoreA : ev.scoreB, ls = ev.winnerId === a.id ? ev.scoreB : ev.scoreA;
    if (ev.cheat) return [`¡Trampa detectada! La #${l.id} intentó manipular al Juez y queda descalificada.`, 'bad'];
    const best = BLOCKS.map((bl) => ({ k: bl.key, d: Math.abs((ev.blocksA?.[bl.key] ?? 0) - (ev.blocksB?.[bl.key] ?? 0)) })).sort((x, y) => y.d - x.d)[0];
    if (ev.streak >= 4) return [`¡Racha de ${ev.streak} victorias para la #${w.id}! Nadie la detiene.`, 'hot'];
    if (Math.abs(ws - ls) < 0.4) return [`¡Por un pelo! La #${w.id} se lleva el combate por solo ${fmt1(ws - ls)} puntos.`, 'hot'];
    const wStart = ev.winnerId === a.id ? ev.startA : ev.startB, lStart = ev.winnerId === a.id ? ev.startB : ev.startA;
    if (wStart + 1.2 < lStart) return [`¡Sorpresa! La #${w.id} nació más débil y derrota a la #${l.id}.`, 'hot'];
    if (best && best.d >= 2) return [`¡Golpe crítico de ${titleOf(best.k)}! (+${fmt1(best.d)}) decide el combate: gana la #${w.id}.`, 'hot'];
    return [`La #${w.id} gana ${fmt1(ws)} a ${fmt1(ls)} y la #${l.id} cae.`, ''];
  }

  async function onBattle(ev) {
    const my = ++token;
    const a = war.getCreature(ev.aId), b = war.getCreature(ev.bId);
    const st = stage(a, b, null, null, `Ronda ${ev.round} · ${ev.level}`, false);
    const [wSide, lSide] = ev.winnerId === a.id ? ['A', 'B'] : ['B', 'A'];
    const el = (side) => st.querySelector(`[data-side="${side}"]`);
    const w = el(wSide), l = el(lSide);
    const dwell = ({ epico: 1800, normal: 750, turbo: 40 }[S().speed]) || 750;
    const step = dwell <= 60 ? 0 : clamp(dwell / 9, 30, 220);
    const rows = [...st.querySelectorAll('.tug')];
    const hp = { A: el('A').querySelector('.hp i'), B: el('B').querySelector('.hp i') };
    const wScore = wSide === 'A' ? ev.scoreA : ev.scoreB, lScore = wSide === 'A' ? ev.scoreB : ev.scoreA;
    const wFinal = clamp(55 + (wScore - lScore) * 4, 40, 100);
    const show = (row, i) => {
      const k = row.dataset.k;
      const va = Number(ev.blocksA?.[k] ?? 0), vb = Number(ev.blocksB?.[k] ?? 0);
      row.querySelector('.tb.a i').style.setProperty('--w', `${va * 10}%`);
      row.querySelector('.tb.b i').style.setProperty('--w', `${vb * 10}%`);
      row.querySelector('.tv.a').textContent = fmt1(va);
      row.querySelector('.tv.b').textContent = fmt1(vb);
      row.classList.add(va >= vb ? 'lead-a' : 'lead-b', 'shown');
      if (Math.abs(va - vb) >= 2) { row.classList.add('crit'); sfx.hit(); }
      const t = (i + 1) / rows.length;
      hp[wSide].style.setProperty('--w', `${100 - (100 - wFinal) * t}%`);
      hp[lSide].style.setProperty('--w', `${100 - 100 * t}%`);
    };
    sfx.clash();
    if (step) for (let i = 0; i < rows.length; i++) { await sleep(step); if (my !== token) return; show(rows[i], i); }
    else rows.forEach(show);
    if (my !== token) return;
    // Resultado
    st.classList.add('done');
    st.querySelectorAll('.f-sc').forEach((n, i) => { n.textContent = fmt1(i === 0 ? ev.scoreA : ev.scoreB); });
    w.classList.add('win'); l.classList.add('lose');
    st.append(h('div', { class: 'ko', text: ev.cheat ? 'DESCALIFICADA' : 'K.O.' }));
    st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake');
    w.querySelector('.mark').append(icon('trophy', 16), 'GANA');
    l.querySelector('.mark').append(icon('skull', 16), 'MUERE');
    sfx.ko();
    const [text, kind] = commentary(ev, a, b);
    narr(text, kind);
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
    refreshCard(war.getCreature(ev.winnerId)); refreshCard(war.getCreature(ev.loserId));
    applyFilter(); count(); lists();
  }

  // ── Cruces, listas, curva, cementerio ──
  function chips(blocks, pick, dimIf) {
    return h('div', { class: 'chips6' }, blocks.map((b) => h('div', { class: 'cb' + (dimIf(b) ? ' dim' : '') + (pick && b.from === 'mut' ? ' mut' : ''), vars: { '--c': colorOf(b.key) }, title: titleOf(b.key), text: pick ? (b.from === 'A' ? 'P' : b.from === 'B' ? 'M' : '✦') : fmt1(b.strength) })));
  }
  function crossings() {
    const box = $('#crossList'), st = S();
    clear(box);
    if (!st || !st.crossings.length) { box.append(h('p', { class: 'empty', text: 'Cuando una ronda deja varios ganadores, se cruzan y nacen hijos con bloques de papá y mamá.' })); return; }
    for (const x of st.crossings.slice(0, 8)) {
      const f = war.getCreature(x.parents[0]), m = war.getCreature(x.parents[1]);
      box.append(h('div', { class: 'cross' },
        h('h4', {}, icon('merge', 18), 'Hijo de ', h('b', { text: `#${x.parents[0]} + #${x.parents[1]}` }), ` → #${x.childId}`),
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
    for (const c of top) rank.append(h('li', {}, h('button', { type: 'button', class: RC(c.score), onclick: () => open(c.id) },
      h('b', { text: `Criatura #${c.id}` }), ` (${rarity(c.score).name}): empezó en ${fmt1(c.startScore)}/10, ganó ${c.wins} ${c.wins === 1 ? 'batalla' : 'batallas'}, ahora va en `, h('b', { text: `${fmt1(c.score)}/10` }))));
    if (!st.feed.length) feed.append(h('li', { class: 'empty', text: 'Sin combates todavía.' }));
    for (const f of st.feed.slice(0, 12)) feed.append(h('li', {}, h('span', { class: 'w', text: `#${f.win}` }), ` venció a #${f.lose} (ronda ${f.round}). ${f.reason}`));
  }
  function evo() {
    const st = S(), box = clear($('#evo'));
    if (!st || !st.curve || !st.curve.length) { clear($('#evo2')); box.append(h('p', { class: 'empty', text: 'La curva aparece cuando termina la primera ronda.' })); return; }
    box.append(evolution(st.curve), h('div', { class: 'ev-key' }, h('span', { class: 'k1', text: 'Mejor criatura' }), h('span', { class: 'k2', text: 'Media de las vivas' })));
    const b2 = clear($('#evo2'));
    b2.append(blockEvolution(st.curve), h('div', { class: 'ev-key wrap' }, BLOCKS.map((bl) => h('span', { class: 'kb', vars: { '--c': bl.color } }, bl.title))));
  }
  function tombs() {
    const st = S(), box = clear($('#tombs'));
    const gone = st ? st.creatures.filter((c) => !c.alive).sort((a, b) => (b.diedRound || 0) - (a.diedRound || 0)).slice(0, 24) : [];
    if (!gone.length) { box.append(h('p', { class: 'empty', text: 'Nadie ha caído todavía.' })); return; }
    for (const c of gone) {
      const last = c.history[c.history.length - 1];
      box.append(h('button', { type: 'button', class: 'tomb', onclick: () => open(c.id) },
        h('span', { class: 'tomb-ic' }, icon('tomb', 22)),
        h('b', { text: `#${c.id}` }), h('small', { text: `${c.style || 'híbrido'} · ronda ${c.diedRound ?? '?'} · ${c.wins}V` }),
        h('span', { class: 'epi', text: last ? `«${last.reason.length > 90 ? last.reason.slice(0, 88) + '…' : last.reason}»` : '' })));
    }
  }

  function full() {
    const st = S();
    token++;
    cards.clear(); dead.clear(); clear($('#grid'));
    $('#hud').hidden = !st;
    if (!st) {
      $('#grid').append(h('p', { class: 'empty', text: 'Todavía no ha nacido nadie.' }));
      clear($('#stage')).append(h('div', { class: 'stage-empty', id: 'stageEmpty' }, icon('swords', 34), h('p', { text: 'Aquí pelean las criaturas. Pulsa «¡Que empiece la guerra!».' })));
      $('#verdict').hidden = true; $('#campeon').hidden = true; $('#narr').hidden = true;
      crossings(); lists(); evo(); tombs();
      return;
    }
    for (const c of st.creatures) if (!c.alive) dead.add(c.id);
    syncGrid(); crossings(); lists(); evo(); tombs(); phase();
    $('#notice').hidden = true;
  }

  war.on((type, d) => {
    if (type === 'init' || type === 'reset') full();
    else if (type === 'phase' || type === 'round' || type === 'analysis' || type === 'speed') phase();
    else if (type === 'roundEnd') { phase(); lists(); evo(); tombs(); }
    else if (type === 'spawn') { syncGrid(); count(); phase(); }
    else if (type === 'pending') onPending(d);
    else if (type === 'battle') onBattle(d);
    else if (type === 'cross') { syncGrid(); count(); crossings(); sfx.cross(); phase(); }
    else if (type === 'paused' || type === 'resumed') { $('#notice').hidden = true; pauseBtn(); }
    else if (type === 'notice') notice(d, false);
    else if (type === 'error') { notice(`Se detuvo: ${d}. Tu guerra está guardada: pulsa «Reanudar».`, true); pauseBtn(); }
    else if (type === 'exam') { const v = clear($('#verdict')); v.hidden = false; v.append(h('div', { class: 'v-title' }, icon('book', 20), 'Examen final: la Biblia contra el original'), h('p', { text: d.reason })); narr(d.polWon ? 'El Doctor lo logró: la versión Biblia derrota al original.' : 'El original resistió al examen final.', 'hot'); count(); }
    else if (type === 'done') { count(); phase(); tombs(); evo(); }
  });
  function notice(msg, err) { const n = $('#notice'); n.hidden = !msg; n.textContent = msg || ''; n.classList.toggle('err', !!err); }

  return { setFilter(f) { filter = f; applyFilter(); }, notice, refresh: full };
}
