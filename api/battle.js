// ORQUESTADOR DE BATALLA 1v1: pide veredicto al Juez; si el modelo falla, usa el juez de respaldo. Nunca deja la guerra detenida.
import { route, stats, str } from './_lib/core.js';
import { heuristicJudge } from './_lib/judge.js';
import { judgePairs, cleanCreature } from './critic.js';

export async function run({ idea, challenge, pairs, round, strictness }, { demo }) {
  const list = (Array.isArray(pairs) ? pairs : []).slice(0, 3).map((p) => ({ a: cleanCreature(p?.a), b: cleanCreature(p?.b) })).filter((p) => p.a.id && p.b.id && p.a.id !== p.b.id);
  if (!list.length) throw Object.assign(new Error('Sin combates.'), { status: 400, expose: true });
  const ch = { level: str(challenge?.level, 12), text: str(challenge?.text, 300) };
  let results, judge = demo ? 'demo' : 'llm';
  if (demo) results = list.map((p, i) => heuristicJudge(p.a, p.b, ch, `${round}|${i}`, 'demo'));
  else {
    try { results = await judgePairs({ idea, challenge: ch, pairs: list, round, strictness: str(strictness, 12) }); }
    catch { judge = 'respaldo'; results = list.map((p, i) => heuristicJudge(p.a, p.b, ch, `${round}|${i}`, 'respaldo')); }
  }
  stats.battles += list.length;
  return { judge, results: results.map((r, i) => ({ pair: i, aId: list[i].a.id, bId: list[i].b.id, ...r })) };
}
export default route('battle', run);
