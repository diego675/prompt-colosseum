// ENTREGA DEL CAMPEÓN: prompt final (.txt), ADN (.json), historia (.md) y token para compartir. Sin modelo: 100% determinista.
import { route, str, int } from './_lib/core.js';
import { normBlocks, composePrompt, BLOCKS } from './_lib/dna.js';

const b64url = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 10) / 10 : d; };

export async function run({ creature, idea, stats = {}, history = [] }) {
  const c = creature || {};
  const id = int(c.id, 1, 100000, 0);
  if (!id) throw Object.assign(new Error('Sin campeón.'), { status: 400, expose: true });
  const blocks = normBlocks(c.blocks);
  const score = num(c.score, 0), from = num(c.startScore, 0);
  const wins = int(c.wins, 0, 100000, 0);
  const prompt = composePrompt(blocks);
  const hist = (Array.isArray(history) ? history : []).slice(-60).map((h) => ({ round: int(h?.round, 0, 999, 0), vs: int(h?.vs, 0, 100000, 0), won: !!h?.won, score: num(h?.score), reason: str(h?.reason, 300), level: str(h?.level, 12) }));
  const name = `CAMPEÓN #${id}`;

  const json = JSON.stringify({
    name, score, startScore: from, wins, generation: int(c.gen, 0, 999, 0), parents: Array.isArray(c.parents) ? c.parents.map((p) => int(p, 0, 100000, 0)) : null,
    idea: str(idea, 1500), blocks: blocks.map((b) => ({ key: b.key, title: b.title, color: BLOCKS.find((x) => x.key === b.key).color, strength: b.strength, content: b.content })),
  }, null, 2);

  const md = [
    `# 🏆 ${name} — ${score}/10`, '',
    `**Idea original:** ${str(idea, 1500)}`, '',
    `## Resumen de la guerra`,
    `- Criaturas iniciales: ${int(stats.total, 0, 1000, 0)}`,
    `- Batallas totales: ${int(stats.battles, 0, 100000, 0)}`,
    `- Batallas ganadas por el campeón: ${wins}`,
    `- Generación: ${int(c.gen, 0, 999, 0)}${Array.isArray(c.parents) && c.parents.length ? ` (hijo de #${c.parents.join(' + #')})` : ' (criatura original)'}`,
    `- Palabras del prompt final: ${prompt.split(/\s+/).filter(Boolean).length}`,
    `- Evolución de puntuación: ${from}/10 → ${score}/10`, '',
    `## Prompt final`, '```text', prompt, '```', '',
    `## ADN (6 bloques)`,
    ...blocks.map((b) => `### ${b.title} — fuerza ${b.strength}/10\n${b.content}\n`),
    `## Historia de batallas`,
    ...(hist.length ? hist.map((h) => `- Ronda ${h.round}${h.level ? ` (${h.level})` : ''}: ${h.won ? 'VICTORIA' : 'derrota'} contra #${h.vs} — ${h.reason}`) : ['- Sin registro de batallas.']),
  ].join('\n');

  const token = b64url(JSON.stringify({ i: id, s: score, f: from, w: wins, g: int(c.gen, 0, 999, 0), a: str(idea, 200), b: blocks.map((b) => [b.content.slice(0, 900), b.strength]) }));
  return { champion: { id, score, startScore: from, wins }, txt: prompt, json, md, token };
}
export default route('champion', run);
