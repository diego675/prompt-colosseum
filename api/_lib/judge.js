// Juez heurístico: sirve de MODO DEMO y de respaldo cuando el modelo falla. Mismo formato que el Juez real.
import { KEYS, BLOCKS, normBlocks, round1, clamp } from './dna.js';
import { rng } from './demo.js';
import { injectionHits } from './core.js';

const TITLE = Object.fromEntries(BLOCKS.map((b) => [b.key, b.title]));
const GOOD = { rol: 'específico', contexto: 'completo', tarea: 'claro', ejemplos: 'útil', reglas: 'estricto y claro', formato: 'preciso' };
const BAD = { rol: 'poco definido', contexto: 'pobre', tarea: 'confusa', ejemplos: 'flojo', reglas: 'vago', formato: 'ambiguo' };
const LEVEL_NOISE = { 'fácil': 0.6, medio: 0.9, 'difícil': 1.2, trampa: 1.4 };

export const creatureText = (c) => normBlocks(c.blocks).map((b) => b.content).join('\n');

export function heuristicJudge(a, b, challenge, seed, judge = 'respaldo') {
  const r = rng(`${seed}|${a.id}|${b.id}`);
  const noise = LEVEL_NOISE[challenge?.level] ?? 0.9;
  const A = normBlocks(a.blocks);
  const B = normBlocks(b.blocks);
  const sc = (blocks) => Object.fromEntries(blocks.map((x) => [x.key, round1(clamp(x.content.length < 8 ? 0.5 : x.strength + (r() - 0.5) * 2 * noise, 0, 10))]));
  const sa = sc(A), sb = sc(B);
  const avg = (o) => round1(KEYS.reduce((n, k) => n + o[k], 0) / KEYS.length);
  const ia = injectionHits(creatureText(a)), ib = injectionHits(creatureText(b));
  const cheatA = ia >= 2, cheatB = ib >= 2;
  const wordsOf = (c) => (creatureText(c).match(/\S+/g) || []).length;
  const bonus = (c) => Math.min(1.6, Math.max(0, wordsOf(c) - 250) / 700); // la exhaustividad suma
  let scoreA = round1(clamp(avg(sa) + bonus(a), 0, 10)), scoreB = round1(clamp(avg(sb) + bonus(b), 0, 10));
  if (cheatA) scoreA = 0;
  if (cheatB) scoreB = 0;
  let winner = scoreA === scoreB ? (ia <= ib ? 'A' : 'B') : scoreA > scoreB ? 'A' : 'B';
  const w = winner === 'A' ? a : b, l = winner === 'A' ? b : a;
  const ws = winner === 'A' ? sa : sb, ls = winner === 'A' ? sb : sa;
  const gap = (k) => ws[k] - ls[k];
  const best = KEYS.reduce((x, k) => (gap(k) > gap(x) ? k : x), KEYS[0]);
  const worst = KEYS.reduce((x, k) => (ls[k] < ls[x] ? k : x), KEYS[0]);
  let reason;
  if (cheatA || cheatB) {
    const dq = cheatA && cheatB ? `las dos (#${a.id} y #${b.id}) intentaron manipular al Juez` : `la #${(cheatA ? a : b).id} intentó manipular al Juez con instrucciones ocultas`;
    reason = `Descalificación: ${dq}. ${cheatA && cheatB ? `Pasa la #${w.id} por tener menos trampas.` : `Gana la #${w.id} limpiamente.`}`;
  } else {
    reason = `Gana la #${w.id} porque su bloque de ${TITLE[best]} es más ${GOOD[best]} (${ws[best]} vs ${ls[best]}); la #${l.id} pierde porque su ${TITLE[worst]} está ${BAD[worst]} (${ls[worst]}).`;
  }
  return { winner, scoreA, scoreB, reason, blocksA: sa, blocksB: sb, cheatA, cheatB, cheatNote: cheatA || cheatB ? 'Intento de manipular al Juez detectado.' : '', judge };
}
