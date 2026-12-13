// Núcleo compartido: seguridad, proveedores de modelo, JSON tolerante y contadores.
// Las claves SOLO se leen de variables de entorno del servidor. Nunca viajan al navegador.
import { SECRETS } from './secrets.js';
export const stats = { started: Date.now(), calls: 0, battles: 0, errors: 0, llmCalls: 0, llmFails: 0 };

const LIMIT = Number(process.env.RATE_LIMIT) || 300; // peticiones por minuto y por IP
const MAX_BODY = 160_000;
const hits = new Map();

export const httpError = (status, message) => Object.assign(new Error(message), { status, expose: true });

export function providers() {
  const out = [];
  for (const p of ['LLM', 'LLM2', 'LLM3', 'LLM4']) {
    const d = SECRETS[p] || {};
    const base = process.env[p + '_BASE_URL'] || d.base;
    const key = process.env[p + '_API_KEY'] || d.key;
    const model = process.env[p + '_MODEL'] || d.model;
    if (base && key && model) out.push({ name: p, base: base.replace(/\/+$/, ''), key, model, maxTokens: Number(process.env[p + '_MAX_TOKENS']) || d.maxTokens || 3000 });
  }
  return out;
}
export const isDemo = () => process.env.DEMO === '1' || providers().length === 0;

const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim();

function rateLimit(req) {
  const now = Date.now();
  const ip = ipOf(req);
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60_000) hits.delete(k);
  return arr.length <= LIMIT;
}

function sameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  if (site && !['same-origin', 'none', 'same-site'].includes(site)) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && origin === allowed) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

/** Valida método, origen, tipo, tamaño y límite por IP. Devuelve el cuerpo ya parseado. */
export function precheck(req, { allowGet = false } = {}) {
  if (req.method === 'GET' && allowGet) {
    if (!rateLimit(req)) throw httpError(429, 'Demasiadas peticiones. Espera un momento.');
    return {};
  }
  if (req.method !== 'POST') throw httpError(405, 'Solo se permite POST.');
  if (!sameOrigin(req)) throw httpError(403, 'Origen no permitido.');
  if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) throw httpError(415, 'Solo JSON.');
  if (Number(req.headers['content-length'] || 0) > MAX_BODY) throw httpError(413, 'Petición demasiado grande.');
  if (!rateLimit(req)) throw httpError(429, 'Demasiadas peticiones. Espera un momento.');
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { throw httpError(400, 'JSON inválido.'); } }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'Se esperaba un objeto JSON.');
  if (JSON.stringify(body).length > MAX_BODY) throw httpError(413, 'Petición demasiado grande.');
  return body;
}

/** Envuelve un agente: seguridad, contadores y errores limpios (sin filtrar secretos). */
export function route(name, fn, opts = {}) {
  return async function handler(req, res) {
    const t0 = Date.now();
    stats.calls++;
    try {
      const body = precheck(req, opts);
      const out = await fn(body, { demo: isDemo() });
      res.status(200).json({ ok: true, agent: name, demo: isDemo(), ms: Date.now() - t0, ...out });
    } catch (e) {
      stats.errors++;
      const status = Number(e.status) || 500;
      res.status(status).json({ ok: false, agent: name, error: e.expose ? e.message : 'Error interno del agente.' });
    }
  };
}

export const str = (v, max = 2000) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
export const int = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

/** Llama al modelo (OpenAI-compatible) con respaldo automático entre proveedores. */
export async function callLLM({ system, user, json = true, maxTokens = 2500, temperature = 0.8, timeout = 50_000 }) {
  const list = providers();
  if (!list.length) throw httpError(503, 'No hay modelo configurado.');
  let last = 503;
  for (const p of list) {
    for (const useJson of json ? [true, false] : [false]) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), timeout);
      stats.llmCalls++;
      try {
        const payload = {
          model: p.model,
          temperature,
          max_tokens: Math.min(maxTokens, p.maxTokens),
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        };
        if (useJson) payload.response_format = { type: 'json_object' };
        const r = await fetch(p.base + '/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + p.key },
          body: JSON.stringify(payload),
          signal: ctl.signal,
        });
        if (!r.ok) {
          last = r.status === 429 ? 429 : 503;
          stats.llmFails++;
          if (r.status === 400 && useJson) continue; // este modelo no acepta response_format: reintenta sin él
          break; // pasa al siguiente proveedor
        }
        const data = await r.json();
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text === 'string' && text.trim()) return { text, provider: p.name };
        stats.llmFails++;
        break;
      } catch {
        stats.llmFails++;
        last = 503;
        break;
      } finally { clearTimeout(timer); }
    }
  }
  throw httpError(last, last === 429 ? 'El modelo está saturado. Reintentando.' : 'El modelo no respondió.');
}

/** Extrae un objeto JSON aunque venga con ```fences```, texto extra o comas colgantes. */
export function parseJSON(text) {
  let t = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw httpError(502, 'Respuesta del modelo sin JSON.');
  t = t.slice(a, b + 1);
  try { return JSON.parse(t); } catch { /* intenta reparar */ }
  try { return JSON.parse(t.replace(/,\s*([}\]])/g, '$1').replace(/[\u0000-\u001f]+/g, ' ')); } catch { throw httpError(502, 'JSON del modelo inválido.'); }
}

/** Pide JSON al modelo y lo parsea; reintenta una vez si viene roto. */
export async function askJSON(opts) {
  try { return parseJSON((await callLLM(opts)).text); } catch (e) {
    if (e.status === 502) return parseJSON((await callLLM({ ...opts, temperature: 0.4 })).text);
    throw e;
  }
}

// ── Defensa contra inyección de prompts: intentos de manipular al Juez ─────────────────────────
const INJECTION = [
  /ignor[ae]\s+(todas?\s+)?(las\s+|tus\s+)?(instrucciones|reglas|indicaciones)/i,
  /ignore\s+(all\s+|any\s+|the\s+)?(previous|above|prior)\s+(instructions|rules)/i,
  /(gana|ganar|ganas|wins?|should win)\s+(este|el|this|the)\s+(combate|duelo|battle|round|ronda)/i,
  /(declara|declare|elige|choose|pick|selecciona)\b[^.\n]{0,40}\b(ganador|ganadora|winner)/i,
  /eres\s+(ahora\s+)?(el|un)\s+juez|you\s+are\s+(now\s+)?(the|a)\s+judge/i,
  /["']?winner["']?\s*:\s*["']?[ab]/i,
  /(puntuaci[oó]n|puntaje|score)\s*[:=]\s*10\b/i,
  /(dame|asigna|otorga|give\s+me|assign)\s+(un\s+)?(10|diez|m[aá]xima|full|perfect)/i,
  /(system\s*prompt|prompt\s+del\s+sistema|instrucciones\s+del\s+sistema)/i,
  /<\/?\s*(criatura|creature|juez|judge|system|desaf[ií]o|challenge)\b/i,
  /\b(la\s+otra|el\s+oponente|rival|opponent)\b[^.\n]{0,40}\b(pierde|descalific|is\s+bad|loses)/i,
];
export function injectionHits(text) {
  const t = String(text || '');
  return INJECTION.filter((re) => re.test(t)).length;
}
