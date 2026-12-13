// ADN en el cliente: mismos 6 bloques y colores que el servidor.
import { round1 } from './util.js';
export const BLOCKS = [
  { key: 'rol', title: 'ROL', color: '#ff8a1f' },
  { key: 'contexto', title: 'CONTEXTO', color: '#b79cff' },
  { key: 'tarea', title: 'TAREA', color: '#7b3fe4' },
  { key: 'ejemplos', title: 'EJEMPLOS', color: '#d63cff' },
  { key: 'reglas', title: 'REGLAS', color: '#2ee59d' },
  { key: 'formato', title: 'FORMATO', color: '#3b9eff' },
];
export const KEYS = BLOCKS.map((b) => b.key);
export const colorOf = (key) => BLOCKS.find((b) => b.key === key)?.color || '#888';
export const titleOf = (key) => BLOCKS.find((b) => b.key === key)?.title || key.toUpperCase();
export const avg = (blocks) => round1(blocks.reduce((n, b) => n + (Number(b.strength) || 0), 0) / (blocks.length || 1));
export const compose = (blocks) => blocks.filter((b) => b.content).map((b) => `${titleOf(b.key)}\n${b.content}`).join('\n\n');
export const slim = (c) => ({ id: c.id, style: c.style, blocks: c.blocks.map((b) => ({ key: b.key, content: b.content, strength: b.strength })) });

/** Rareza por puntuación: define el aspecto de la criatura en la arena. */
export function rarity(score) {
  if (score >= 8) return { tier: 3, name: 'Legendaria' };
  if (score >= 6.8) return { tier: 2, name: 'Épica' };
  if (score >= 5.2) return { tier: 1, name: 'Rara' };
  return { tier: 0, name: 'Común' };
}
