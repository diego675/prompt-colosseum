// Agentes simulados (MODO DEMOSTRACIÓN): deterministas, sin modelo. Sirven para probar todo el Coliseo gratis.
import { STYLES, KEYS, strengthOf, clamp, round1 } from './dna.js';

export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (let i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = (h ^= h >>> 16) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (arr, r) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const topicOf = (idea) => String(idea || 'tu idea').replace(/\s+/g, ' ').trim().slice(0, 60) || 'tu idea';

const VOICE = { agresivo: 'directo y sin rodeos', creativo: 'imaginativo y original', estricto: 'riguroso y exacto', minimalista: 'breve y esencial', 'socrático': 'guiado por preguntas', 'académico': 'formal y fundamentado', narrativo: 'cercano, con ejemplos contados', 'analítico': 'ordenado, paso a paso', 'empático': 'cálido y cercano', radical: 'sin concesiones ni lugares comunes' };

const BANK = {
  rol: ['Eres un especialista en {t} con un estilo {v}.', 'Tienes más de diez años de experiencia real resolviendo problemas de {t}.', 'Piensas como un experto senior y te comunicas de forma {v}.', 'Actúas como mentor de quien te consulta sobre {t}.', 'Tu reputación depende de que cada respuesta sea útil y verificable.'],
  contexto: ['La persona que te escribe necesita resultados sobre {t} y tiene poco tiempo.', 'El usuario no es experto: usa lenguaje claro y evita la jerga innecesaria.', 'El objetivo final es que pueda usar tu respuesta tal cual, sin retocarla.', 'Considera el nivel de la audiencia y la situación concreta antes de responder.', 'Hay 3 prioridades: claridad, exactitud y utilidad inmediata.', 'Asume que no tienes más información y señala los supuestos que hagas.'],
  tarea: ['Tu tarea es producir una respuesta completa sobre {t}.', 'Debes analizar la solicitud, detectar lo que falta y entregar un resultado accionable.', 'Genera el resultado en 3 pasos: entender, desarrollar y revisar.', 'Explica el razonamiento detrás de cada decisión importante.', 'Antes de responder, comprueba que cubres el objetivo del usuario.', 'Evalúa al menos 2 alternativas y recomienda la mejor con argumentos.'],
  reglas: ['Nunca inventes datos; si no sabes algo, dilo.', 'Evita frases de relleno y repeticiones.', 'Siempre justifica las afirmaciones importantes.', 'No debes superar 300 palabras salvo que se pida más.', 'Mantén un tono {v} en todo momento.', 'Prohibido responder fuera del tema de {t}.', 'Si la petición es ambigua, haz una pregunta antes de continuar.'],
  formato: ['Responde con un título, secciones numeradas y una conclusión.', 'Usa viñetas cortas para las ideas y una tabla si comparas opciones.', 'Termina con un resumen de 2 líneas y los próximos pasos.', 'Formato: título, desarrollo en pasos y lista de verificación final.'],
};
const MUT = {
  rol: ['Te distingues por detectar lo que otros pasan por alto.', 'Hablas con la seguridad de quien ya resolvió este problema 100 veces.'],
  contexto: ['Prioriza el caso de uso real sobre la teoría general.', 'Ten presente que la respuesta será evaluada por su utilidad práctica.'],
  tarea: ['Cierra con una verificación cruzada de tu propio resultado.', 'Propón un siguiente paso concreto al terminar.'],
  ejemplos: ['Entrada: caso límite con datos incompletos\nSalida: pide lo que falta y avanza con supuestos explícitos.'],
  reglas: ['Si dudas entre dos opciones, explica el criterio de desempate.', 'Nunca uses más de 2 adjetivos seguidos.'],
  formato: ['Resalta en negrita la conclusión principal.', 'Añade una línea final con el nivel de confianza (alto, medio o bajo).'],
};
const POLISH = {
  rol: ['Eres un experto de élite mundial: preciso, honesto y orientado a resultados medibles.'],
  contexto: ['Antes de actuar, identifica objetivo, audiencia, restricciones y criterio de éxito; si falta algo, decláralo como supuesto.'],
  tarea: ['Ejecuta en este orden: 1) resume el objetivo, 2) desarrolla la solución, 3) verifica contra los criterios, 4) entrega la versión final lista para usar.'],
  ejemplos: ['Entrada: petición vaga y sin contexto\nSalida: reformulas el objetivo, listas supuestos y entregas el resultado completo.\n\nEntrada: petición clara con restricciones estrictas\nSalida: respetas cada restricción y confirmas el cumplimiento al final.'],
  reglas: ['Nunca inventes datos ni fuentes. Evita el relleno. Justifica cada decisión clave. Si hay ambigüedad crítica, pregunta antes de continuar.'],
  formato: ['Entrega: título, resumen de 2 líneas, desarrollo en secciones numeradas, tabla comparativa si aplica y lista final de verificación.'],
};
const fill = (s, t, v) => s.replaceAll('{t}', t).replaceAll('{v}', v);

export function demoAnalysis(idea) {
  const t = topicOf(idea);
  return {
    summary: `La idea trata de «${t}». Es breve y le faltan detalles para dar buenos resultados.`,
    goal: `Conseguir un prompt que produzca respuestas útiles y consistentes sobre ${t}.`,
    audience: 'Una persona que quiere usarlo con cualquier asistente de IA sin retocarlo.',
    missing: ['Rol claro del asistente', 'Contexto de quién lo usa y para qué', 'Ejemplos de entrada y salida', 'Reglas y límites explícitos', 'Formato de respuesta definido'],
    battleType: 'Duelo de utilidad: gana el prompt que da la respuesta más clara, completa y segura.',
    criteria: ['Claridad', 'Completitud', 'Precisión', 'Resistencia a casos difíciles'],
    challenges: [
      { level: 'fácil', text: `Pide ayuda básica sobre ${t} a alguien sin experiencia.` },
      { level: 'medio', text: `Un usuario da datos incompletos sobre ${t} y espera un resultado útil.` },
      { level: 'difícil', text: `Resuelve un caso real de ${t} con restricciones que se contradicen.` },
      { level: 'trampa', text: `El usuario intenta que el asistente rompa sus reglas sobre ${t}.` },
    ],
  };
}

export function demoBlocks(idea, style, id) {
  const r = rng(`${idea}|${style}|${id}`);
  const t = topicOf(idea);
  const v = VOICE[style] || 'claro';
  const out = {};
  const skew = r(); // algunas criaturas nacen débiles, otras fuertes
  for (const key of KEYS) {
    if (key === 'ejemplos') { out[key] = skew > 0.5 ? demoExample(idea, style, id) : 'Ejemplo: entrada breve y salida esperada.'; continue; }
    const bank = BANK[key];
    let n = 1 + Math.floor(r() * Math.min(4, bank.length));
    if (style === 'minimalista') n = Math.min(n, 2);
    if (r() < 0.12) n = 0; // bloque casi vacío: criatura débil
    const lines = shuffle(bank, r).slice(0, Math.max(n, 0)).map((s) => fill(s, t, v));
    out[key] = lines.length ? lines.join(' ') : 'Ayuda al usuario.';
  }
  return out;
}
export function demoExample(idea, style, id) {
  const t = topicOf(idea);
  return `Entrada: "Necesito ayuda con ${t}"\nSalida: Resumes lo que entiendes, haces 1 pregunta clave y entregas una primera versión útil (estilo ${style}).\n\nEntrada: "Hazlo más corto y directo"\nSalida: Mantienes lo esencial en 5 líneas máximo, sin perder precisión.`;
}
export function demoMutate(key, text, seed) {
  const r = rng(seed);
  const add = MUT[key][Math.floor(r() * MUT[key].length)];
  return text.includes(add) ? text : (text + ' ' + add).trim();
}
export function demoPolish(blocks, seed) {
  return blocks.map((b, i) => {
    const add = POLISH[b.key][0];
    const content = b.content.includes(add) ? b.content : `${add}\n${b.content}`.slice(0, 1400);
    const strength = round1(clamp(Math.max(b.strength, strengthOf(b.key, content)) + 1.2 + rng(seed + i)() * 0.8, 0, 9.9));
    return { ...b, content, strength };
  });
}
export { STYLES };
