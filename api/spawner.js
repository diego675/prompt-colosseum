// ORQUESTADOR DE NACIMIENTOS: llama al Creador y luego al Entrenador. Si el Entrenador falla, las criaturas nacen igual.
import { route, str, int } from './_lib/core.js';
import { normBlocks, strengthOf } from './_lib/dna.js';
import { run as architect } from './architect.js';
import { run as examples } from './examples.js';

export async function run(input, ctx) {
  const idea = str(input.idea, 1500);
  const made = await architect({ idea, analysis: input.analysis, startId: input.startId, count: int(input.count, 1, 8, 5), styles: input.styles, kind: str(input.kind, 30) }, ctx);
  let trained = 0;
  try {
    const ex = await examples({ idea, creatures: made.creatures }, ctx);
    for (const e of ex.examples) {
      const c = made.creatures.find((x) => x.id === e.id);
      if (!c) continue;
      c.blocks = normBlocks(c.blocks.map((b) => (b.key === 'ejemplos' ? { ...b, content: e.ejemplos } : b)));
      c.blocks.find((b) => b.key === 'ejemplos').strength = strengthOf('ejemplos', e.ejemplos);
      c.trained = true;
      trained++;
    }
  } catch { /* Entrenador caído: se sigue con los ejemplos básicos del Creador */ }
  return { creatures: made.creatures.map((c) => ({ ...c, gen: 0 })), trained, fallback: made.fallback };
}
export default route('spawner', run);
