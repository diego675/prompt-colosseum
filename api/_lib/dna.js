// ADN de una criatura: 6 bloques con color y fuerza. Todo lo que es "forma" de un prompt vive aquí.
export const BLOCKS = [
  { key: 'rol', title: 'ROL', color: '#ff8a1f', max: 1500 },
  { key: 'contexto', title: 'CONTEXTO', color: '#b79cff', max: 3500 },
  { key: 'tarea', title: 'TAREA', color: '#7b3fe4', max: 5000 },
  { key: 'ejemplos', title: 'EJEMPLOS', color: '#d63cff', max: 6000 },
  { key: 'reglas', title: 'REGLAS', color: '#2ee59d', max: 4000 },
  { key: 'formato', title: 'FORMATO', color: '#3b9eff', max: 3000 },
];
export const KEYS = BLOCKS.map((b) => b.key);
export const STYLES = ['agresivo', 'creativo', 'estricto', 'minimalista', 'socrático', 'académico', 'narrativo', 'analítico', 'empático', 'radical'];

export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const round1 = (n) => Math.round(n * 10) / 10;
export const words = (s) => (String(s).trim().match(/\S+/g) || []).length;

const RANGES = { rol: [12, 35], contexto: [25, 70], tarea: [25, 80], ejemplos: [40, 140], reglas: [25, 80], formato: [15, 60] };

/** Fuerza heurística de un bloque (0-10). Sirve de punto de partida y de juez de respaldo. */
export function strengthOf(key, text) {
  const t = String(text || '');
  const w = words(t);
  if (w < 3) return 1;
  const [lo, hi] = RANGES[key] || [20, 80];
  let s = 2.2;
  if (w >= lo && w <= hi) s += 3;
  else if (w < lo) s += 3 * (w / lo) * 0.8;
  else s += Math.max(0.6, 3 - (w - hi) / hi);
  if (/\d/.test(t)) s += 0.5;
  if (/(^|\n)\s*([-*•]|\d+[.)])\s/.test(t)) s += key === 'rol' ? 0 : 0.7;
  if (key === 'rol' && /\b(eres|experto|especialista|senior|coach|tutor)\b/i.test(t)) s += 0.9;
  if (key === 'reglas' && /\b(nunca|siempre|evita|no debes|m[aá]ximo|obligatorio|prohibido)\b/i.test(t)) s += 1;
  if (key === 'formato' && /\b(formato|tabla|json|lista|secciones|t[ií]tulo|vi[ñn]etas|pasos)\b/i.test(t)) s += 1;
  if (key === 'ejemplos' && /\b(entrada|salida|ejemplo|input|output)\b/i.test(t)) s += 1.3;
  if (key === 'tarea' && /\b(debes|tu tarea|genera|crea|explica|resume|dise[ñn]a|evalúa|evalua)\b/i.test(t)) s += 0.8;
  if (key === 'contexto' && /\b(usuario|audiencia|situaci[oó]n|nivel|objetivo|contexto)\b/i.test(t)) s += 0.8;
  const uniq = new Set(t.toLowerCase().match(/\p{L}+/gu) || []).size;
  s += Math.min(1, (uniq / Math.max(1, w)) * 1.1);
  return round1(clamp(s, 1, 9));
}

/** Convierte cualquier cosa en el arreglo canónico de 6 bloques (texto saneado y fuerza). */
export function normBlocks(raw = {}, strengths = {}) {
  const src = Array.isArray(raw) ? Object.fromEntries(raw.map((b) => [b && b.key, b && b.content])) : raw;
  return BLOCKS.map((b) => {
    let content = String((src && src[b.key]) ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, b.max);
    const given = Number(strengths && strengths[b.key]);
    return { key: b.key, title: b.title, content, strength: Number.isFinite(given) ? round1(clamp(given, 0, 10)) : strengthOf(b.key, content) };
  });
}

export const avgStrength = (blocks) => round1(blocks.reduce((n, b) => n + (Number(b.strength) || 0), 0) / (blocks.length || 1));

export function makeCreature({ id, gen = 0, style = '', parents = null, blocks }) {
  return { id, gen, style: String(style).slice(0, 24), parents, blocks: normBlocks(blocks) };
}

/** Prompt final limpio: listo para pegar en ChatGPT, Claude o Gemini. */
export function composePrompt(blocks) {
  return normBlocks(blocks).filter((b) => b.content).map((b) => `${b.title}\n${b.content}`).join('\n\n');
}

/** Texto compacto de una criatura para mostrarlo al Juez (siempre dentro de etiquetas, como datos). */
export function blocksForJudge(blocks) {
  return normBlocks(blocks).map((b) => { const t = b.content.replace(/\s+/g, ' '); return `[${b.title}] ${t.length > 900 ? t.slice(0, 900) + ' […]' : t}`; }).join('\n');
}
