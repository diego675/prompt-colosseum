// Pantalla del campeón: prompt final, 3 descargas, copiar y compartir la batalla.
import { h, $, clear, fmt1, download, copyText, toast, b64urlDecode } from './util.js';
import { BLOCKS, KEYS, compose, titleOf, colorOf } from './dna.js';
import { bricks } from './viewer.js';
import { icon } from './icons.js';
import { radar, lineage } from './charts.js';

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = BLOCKS.map((b) => b.color).concat('#ffc83d');
  const nodes = Array.from({ length: 70 }, (_, i) => h('i', { class: 'confetti', vars: { '--c': cols[i % cols.length], '--t': `${2.4 + Math.random() * 2.6}s`, '--dx': `${Math.round((Math.random() - 0.5) * 240)}px`, '--rot': `${Math.round(Math.random() * 900)}deg` } }));
  nodes.forEach((n) => { n.style.left = `${Math.random() * 100}vw`; document.body.append(n); });
  setTimeout(() => nodes.forEach((n) => n.remove()), 6500);
}

/** data: {id,score,startScore,wins,gen,idea,blocks[{key,content,strength,from?}],txt,json,md,token,parents?} */
export function showChampion(data, { shared = false, celebrate = true, getCreature = null } = {}) {
  const box = clear($('#campeon'));
  const link = `${location.origin}${location.pathname}#/c/${data.token}`;
  const base = `campeon-${data.id}`;
  const card = h('div', { class: 'champ-card' }, h('div', { class: 'champ-in' },
    h('div', { class: 'trophy' }, icon('trophy', 44)),
    h('h2', { class: 'champ-title', text: `CAMPEÓN #${data.id} - ${fmt1(data.score)}/10` }),
    h('div', { class: 'stats' }, h('span', {}, icon('book', 16), `${data.words || (data.txt.match(/\S+/g) || []).length} palabras`), h('span', {}, icon('swords', 16), `${data.wins} victorias`), h('span', {}, icon('dna', 16), `generación ${data.gen}`), h('span', {}, icon('star', 16), data.score >= 8 ? 'Legendaria' : 'Épica')),
    h('p', { class: 'champ-sub', text: `Subió de ${fmt1(data.startScore)}/10 a ${fmt1(data.score)}/10 · ${data.wins} ${data.wins === 1 ? 'batalla ganada' : 'batallas ganadas'} · generación ${data.gen}` }),
    h('div', { class: 'champ-grid' },
      h('div', {},
        h('h3', { class: 'h3' }, icon('radar', 16), 'Su ADN (6 bloques)'),
        h('div', { class: 'v-radar' }, radar([{ blocks: data.blocks, cls: 'a' }], { labels: true })),
        ...bricks(data.blocks, data.parents ? { parents: data.parents } : null),
        getCreature && data.parents ? [h('h3', { class: 'h3' }, icon('tree', 16), 'Árbol genealógico'), h('div', { class: 'tree-box' }, lineage(getCreature, data.id, 3))] : null),
      h('div', {},
        h('h3', { class: 'h3', text: 'Prompt final, listo para pegar' }),
        h('pre', { class: 'prompt-box', text: data.txt }),
        h('div', { class: 'dl2' },
          h('button', { class: 'btn gold big', type: 'button', onclick: async () => toast((await copyText(data.txt)) ? 'Prompt copiado' : 'No se pudo copiar') }, icon('copy', 20), 'Copiar prompt'),
          h('button', { class: 'btn big', type: 'button', onclick: async () => {
            if (navigator.share) { try { await navigator.share({ title: `Campeón #${data.id}`, text: 'Mira este prompt campeón del Prompt Colosseum', url: link }); return; } catch { /* cancelado: copia el enlace */ } }
            toast((await copyText(link)) ? 'Enlace copiado' : link);
          } }, icon('share', 20), 'Compartir batalla')))),
    h('div', { class: 'dl' },
      h('button', { class: 'btn big', type: 'button', onclick: () => download(`${base}-prompt.txt`, data.txt, 'text/plain') }, icon('download', 20), 'Prompt Final (.txt)'),
      h('button', { class: 'btn big', type: 'button', onclick: () => download(`${base}-adn.json`, data.json, 'application/json') }, icon('dna', 20), 'ADN (.json)'),
      h('button', { class: 'btn big', type: 'button', onclick: () => download(`${base}-historia.md`, data.md, 'text/markdown') }, icon('scroll' in {} ? 'list' : 'list', 20), 'Historia completa (.md)')),
    shared ? h('div', { class: 'dl2' }, h('button', { class: 'btn gold big', type: 'button', onclick: () => { location.hash = '#inicio'; location.reload(); } }, icon('swords', 20), 'Crear mi propia guerra')) : null));
  box.append(card);
  box.hidden = false;
  if (celebrate) { confetti(); setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250); }
}

/** Convierte el estado final de la guerra en datos de pantalla. */
export function fromWar(s, c) {
  return { words: s.final.words, id: c.id, score: s.final.score, startScore: c.startScore, wins: c.wins, gen: c.gen, parents: c.parents, idea: s.idea, blocks: c.blocks, txt: s.pack.txt, json: s.pack.json, md: s.pack.md, token: s.pack.token };
}

/** Reconstruye un campeón desde el enlace compartido (#/c/<token>). */
export function fromToken(tok) {
  const o = JSON.parse(b64urlDecode(tok));
  const blocks = KEYS.map((key, i) => ({ key, title: titleOf(key), content: String(o.b?.[i]?.[0] ?? ''), strength: Number(o.b?.[i]?.[1]) || 0 }));
  const txt = compose(blocks);
  const score = Number(o.s) || 0;
  const json = JSON.stringify({ name: `CAMPEÓN #${o.i}`, score, startScore: Number(o.f) || 0, wins: Number(o.w) || 0, idea: String(o.a || ''), blocks: blocks.map((b) => ({ key: b.key, title: b.title, color: colorOf(b.key), strength: b.strength, content: b.content })) }, null, 2);
  const md = `# 🏆 CAMPEÓN #${o.i} — ${score}/10\n\n**Idea original:** ${String(o.a || '')}\n\n## Prompt final\n\n\`\`\`text\n${txt}\n\`\`\`\n`;
  return { id: Number(o.i) || 0, score, startScore: Number(o.f) || 0, wins: Number(o.w) || 0, gen: Number(o.g) || 0, parents: null, idea: String(o.a || ''), blocks, txt, json, md, token: tok };
}
