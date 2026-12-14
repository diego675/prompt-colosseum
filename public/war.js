// Motor de la guerra. El estado vive en el navegador (el servidor es sin estado) y se guarda para poder reanudar.
import { call, setFast } from './api.js';
import { avg, slim, KEYS } from './dna.js';
import { sleep, shuffle, round1, clamp, store } from './util.js';
import { MUTATION_RATIO } from './config.js';

const SAVE_KEY = 'pcolosseum_war_v1';
export const SPEEDS = { epico: { name: 'Épico', dwell: 1800 }, normal: { name: 'Normal', dwell: 750 }, turbo: { name: 'Turbo', dwell: 40 } };
export const SIZES = [100, 48, 24];
const LEVELS = ['fácil', 'medio', 'difícil', 'trampa'];

export function createWar() {
  let predRes = null;
  let s = null, running = false, paused = false, gen = 0;
  const subs = new Set();
  const emit = (type, data) => subs.forEach((f) => { try { f(type, data); } catch (e) { console.error(e); } });
  let lastSave = 0;
  const persist = (force) => { const n = Date.now(); if (force || n - lastSave > 900) { lastSave = n; store.set(SAVE_KEY, JSON.stringify(s)); } };
  const get = (id) => s.creatures.find((c) => c.id === id);
  const alive = () => s.creatures.filter((c) => c.alive);
  const dwell = () => (SPEEDS[s.speed] || SPEEDS.normal).dwell;
  const gate = async () => { while (paused) await sleep(150); };
  const wait = async (ms) => { await sleep(ms); await gate(); };

  function addCreature(c, extra = {}) {
    const score = avg(c.blocks);
    s.creatures.push({ id: c.id, gen: 0, style: c.style || '', parents: null, blocks: c.blocks, score, startScore: score, wins: 0, losses: 0, alive: true, history: [], fallback: !!c.fallback, ...extra });
  }

  async function doAnalyst() {
    const r = await call('analyst', { idea: s.idea, kind: s.cfg.kind });
    s.analysis = r.analysis;
    s.demo = !!r.demo;
    s.phase = 'spawn';
    persist(true);
    emit('analysis');
  }

  async function doSpawn() {
    while (s.creatures.length < s.size) {
      await gate();
      const need = s.size - s.creatures.length;
      const batches = [];
      let id = s.nextId;
      for (let i = 0; i < 2 && need - i * 5 > 0; i++) { const n = Math.min(5, need - i * 5); batches.push({ startId: id, count: n }); id += n; }
      const res = await Promise.allSettled(batches.map((b) => call('spawner', { idea: s.idea, analysis: s.analysis, startId: b.startId, count: b.count, kind: s.cfg.kind })));
      s.nextId = id;
      let bad = null;
      for (const r of res) {
        if (r.status === 'fulfilled') r.value.creatures.forEach((c) => { if (!get(c.id)) addCreature(c); });
        else bad = r.reason;
      }
      persist(true);
      emit('spawn');
      if (bad && !res.some((r) => r.status === 'fulfilled')) throw bad;
      await wait(s.speed === 'turbo' ? 0 : Math.min(500, dwell() / 3));
    }
    s.phase = 'fight';
    persist(true);
    emit('phase');
  }

  function levelFor(n) {
    const p = 1 - n / Math.max(s.size, n);
    const i = p < 0.3 ? 0 : p < 0.6 ? 1 : p < 0.85 ? 2 : 3;
    return s.analysis.challenges.find((c) => c.level === LEVELS[i]) || s.analysis.challenges[i];
  }

  function applyResult(r, round, level) {
    const a = get(r.aId), b = get(r.bId);
    const before = { a: avg(a.blocks), b: avg(b.blocks), aBlocks: a.blocks.map((x) => ({ key: x.key, strength: x.strength })), bBlocks: b.blocks.map((x) => ({ key: x.key, strength: x.strength })) };
    const win = r.winner === 'A' ? a : b, lose = r.winner === 'A' ? b : a;
    const upd = (c, blockScores, cheat) => {
      if (!cheat) c.blocks.forEach((bl) => { const v = blockScores && Number(blockScores[bl.key]); if (Number.isFinite(v)) bl.strength = round1(clamp(0.5 * bl.strength + 0.5 * v, 0, 10)); });
      c.score = avg(c.blocks);
    };
    upd(a, r.blocksA, r.cheatA);
    upd(b, r.blocksB, r.cheatB);
    const sw = r.winner === 'A' ? r.scoreA : r.scoreB, sl = r.winner === 'A' ? r.scoreB : r.scoreA;
    win.wins++; lose.losses++; lose.alive = false; lose.diedRound = round;
    win.history.push({ round, vs: lose.id, won: true, score: sw, reason: r.reason, level });
    lose.history.push({ round, vs: win.id, won: false, score: sl, reason: r.reason, level });
    s.winners.push(win.id);
    s.battles++;
    const ev = { round, aId: a.id, bId: b.id, scoreA: r.scoreA, scoreB: r.scoreB, blocksA: r.blocksA, blocksB: r.blocksB, before, streak: win.wins, startA: a.startScore, startB: b.startScore, winnerId: win.id, loserId: lose.id, reason: r.reason, cheat: !!(r.cheatA || r.cheatB), judge: r.judge, level };
    s.feed.unshift({ round, win: win.id, lose: lose.id, reason: r.reason, level, cheat: ev.cheat });
    if (s.feed.length > 40) s.feed.length = 40;
    return ev;
  }

  async function doBreed() {
    const ws = s.winners.map(get).filter(Boolean);
    const k = Math.min(8, Math.floor(ws.length / (MUTATION_RATIO[s.cfg.mutation] || 5)));
    if (k < 1) return;
    const top = ws.slice().sort((x, y) => y.score - x.score).slice(0, k * 2);
    const mix = shuffle(top);
    const kids = [];
    for (let i = 0; i < k; i++) kids.push({ childId: s.nextId++, father: slim(mix[2 * i]), mother: slim(mix[2 * i + 1]) });
    s.phaseDetail = 'cross';
    emit('phase');
    try {
      for (let i = 0; i < kids.length; i += 4) {
        const r = await call('optimizer', { mode: 'cross', idea: s.idea, pairs: kids.slice(i, i + 4) });
        for (const ch of r.children) {
          const f = get(ch.parents[0]), m = get(ch.parents[1]);
          addCreature({ id: ch.id, style: 'híbrido', blocks: ch.blocks }, { gen: Math.max(f?.gen || 0, m?.gen || 0) + 1, parents: ch.parents });
          s.crossings.unshift({ round: s.round, childId: ch.id, parents: ch.parents, blocks: ch.blocks.map((b) => ({ key: b.key, from: b.from, strength: b.strength })) });
          s.winners.push(ch.id);
          emit('cross', { id: ch.id });
          await wait(dwell() / 2);
        }
      }
      if (s.crossings.length > 40) s.crossings.length = 40;
    } catch (e) { emit('notice', 'No se pudo hacer el cruce de esta ronda; la guerra sigue.'); }
  }

  async function doFight() {
    for (;;) {
      await gate();
      const al = alive();
      if (!s.queue) {
        if (al.length <= 1) return;
        s.round++;
        const order = shuffle(al.map((c) => c.id));
        s.bye = order.length % 2 ? order.pop() : null;
        s.queue = [];
        for (let i = 0; i < order.length; i += 2) s.queue.push([order[i], order[i + 1]]);
        s.winners = s.bye ? [s.bye] : [];
        s.roundTotal = s.queue.length;
        s.challenge = levelFor(al.length);
        s.phaseDetail = '';
        emit('round');
      }
      while (s.queue.length) {
        await gate();
        const batch = s.queue.slice(0, 3);
        emit('pending', { pair: batch[0], challenge: s.challenge });
        if (s.cfg.predict && s.speed !== 'turbo') await new Promise((r) => { predRes = r; setTimeout(r, s.speed === 'epico' ? 4500 : 2600); });
        predRes = null;
        await gate();
        const res = await call('battle', { idea: s.idea, challenge: s.challenge, round: s.round, strictness: s.cfg.strictness, pairs: batch.map(([a, b]) => ({ a: slim(get(a)), b: slim(get(b)) })) });
        s.judge = res.judge;
        s.queue.splice(0, batch.length);
        const events = res.results.map((r) => applyResult(r, s.round, s.challenge.level));
        persist(true);
        for (const ev of events) { emit('battle', ev); await wait(dwell()); }
      }
      await doBreed();
      s.queue = null;
      persist(true);
      const aliveNow = alive();
      const avgBlocks = Object.fromEntries(KEYS.map((k) => [k, round1(aliveNow.reduce((n, c) => n + (c.blocks.find((b) => b.key === k)?.strength || 0), 0) / aliveNow.length)]));
      s.curve.push({ blocks: avgBlocks, round: s.round, best: Math.max(...aliveNow.map((c) => c.score)), avg: round1(aliveNow.reduce((n, c) => n + c.score, 0) / aliveNow.length), alive: aliveNow.length });
      emit('roundEnd');
    }
  }

  async function doPolish() {
    const champ = alive()[0];
    s.phase = 'polish';
    s.phaseDetail = '';
    emit('phase');
    const pol = await call('optimizer', { mode: 'polish', idea: s.idea, creature: slim(champ), length: s.cfg.length, kind: s.cfg.kind });
    const POL_ID = 50000 + champ.id;
    const exam = await call('battle', {
      idea: s.idea, round: 99, strictness: s.cfg.strictness, challenge: s.analysis.challenges[3],
      pairs: [{ a: slim(champ), b: { id: POL_ID, style: champ.style, blocks: pol.blocks.map((b) => ({ key: b.key, content: b.content, strength: b.strength })) } }],
    });
    const r = exam.results[0];
    // La Biblia siempre es el entregable cuando se pidió Largo/Biblia; la puntuación es la que el Juez le dio.
    const polWon = r.winner === 'B' || s.cfg.length !== 'estandar';
    const sc = polWon ? r.scoreB : r.scoreA;
    const fix = (t) => String(t || '').replaceAll('#' + POL_ID, `#${champ.id} pulido`);
    champ.history.push({ round: 99, vs: champ.id, won: polWon, score: sc, reason: 'Examen final: ' + fix(r.reason), level: 'trampa' });
    if (polWon) champ.blocks = pol.blocks.map((b) => ({ key: b.key, title: b.title, content: b.content, strength: b.strength }));
    s.final = { id: champ.id, score: round1(clamp(sc, 0, 10)), polished: polWon, changes: pol.changes || [], words: pol.words || 0 };
    champ.score = s.final.score;
    s.battles++;
    persist(true);
    emit('exam', { polWon, score: s.final.score, reason: fix(r.reason) });
    await wait(dwell());
    const pack = await call('champion', {
      idea: s.idea,
      creature: { id: champ.id, gen: champ.gen, parents: champ.parents, blocks: champ.blocks, score: s.final.score, startScore: champ.startScore, wins: champ.wins },
      stats: { total: s.size, battles: s.battles },
      history: champ.history,
    });
    s.pack = { txt: pack.txt, json: pack.json, md: pack.md, token: pack.token };
    s.phase = 'done';
    persist(true);
    emit('done');
  }

  async function run() {
    if (running) return;
    running = true;
    const my = ++gen;
    try {
      for (;;) {
        if (my !== gen) return;
        await gate();
        setFast(s.speed === 'turbo');
        if (s.phase === 'analyst') { emit('phase'); await doAnalyst(); }
        else if (s.phase === 'spawn') { emit('phase'); await doSpawn(); }
        else if (s.phase === 'fight') { emit('phase'); await doFight(); if (my !== gen) return; s.phase = 'polish'; persist(true); }
        else if (s.phase === 'polish') await doPolish();
        else return;
      }
    } catch (e) {
      if (my !== gen) return;
      paused = true;
      s.error = e.message || 'Error inesperado';
      persist(true);
      emit('error', s.error);
    } finally { if (my === gen) running = false; }
  }

  return {
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    get state() { return s; },
    get paused() { return paused; },
    get running() { return running; },
    getCreature: (id) => (s ? get(id) : null),
    predicted() { if (predRes) predRes(); },
    start(idea, size, speed, cfg = {}) {
      gen++; running = false; paused = false;
      s = { v: 2, cfg: { length: 'biblia', strictness: 'normal', mutation: 'media', kind: 'general', ...cfg }, curve: [], idea, size, speed, phase: 'analyst', phaseDetail: '', analysis: null, creatures: [], nextId: 1, round: 0, queue: null, bye: null, winners: [], challenge: null, roundTotal: 0, crossings: [], feed: [], battles: 0, judge: '', demo: false, final: null, pack: null, error: '', startedAt: Date.now() };
      persist(true);
      emit('init');
      return run();
    },
    saved() {
      try { const raw = store.get(SAVE_KEY); const o = raw && JSON.parse(raw); return o && o.v === 2 && o.phase && o.creatures ? o : null; } catch { return null; }
    },
    load(o) { gen++; running = false; paused = false; s = o; s.error = ''; emit('init'); if (s.phase === 'done') emit('done'); },
    resume() { if (!s || s.phase === 'done') return; s.error = ''; paused = false; emit('resumed'); return run(); },
    pause() { paused = true; emit('paused'); },
    unpause() { paused = false; s.error = ''; emit('resumed'); if (!running) run(); },
    setSpeed(v) { if (s) { s.speed = v; setFast(v === 'turbo'); persist(true); emit('speed'); } },
    reset() { gen++; running = false; paused = false; s = null; store.del(SAVE_KEY); emit('reset'); },
  };
}
export { KEYS };
