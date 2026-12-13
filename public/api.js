// Cliente de la API con reintentos (5s, 15s, 40s) para 429/502/503/504 y errores de red.
import { sleep } from './util.js';
const WAITS = [5000, 15000, 40000];
const RETRYABLE = new Set([429, 502, 503, 504]);
export const agentStatus = {};
let onNotice = () => {};
export const setNoticeHandler = (fn) => { onNotice = fn; };
let fast = false;
export const setFast = (v) => { fast = v; };

export async function call(name, body = {}, { method = 'POST', retry = true } = {}) {
  for (let attempt = 0; ; attempt++) {
    const t0 = performance.now();
    let status = 0, data = null, netErr = false;
    try {
      const r = await fetch('/api/' + name, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body: method === 'POST' ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
      status = r.status;
      data = await r.json().catch(() => null);
    } catch { netErr = true; }
    const ms = Math.round(performance.now() - t0);
    if (!netErr && status >= 200 && status < 300 && data && data.ok) {
      agentStatus[name] = { ok: true, ms, at: Date.now() };
      onNotice('');
      return { ...data, latency: ms };
    }
    const err = (data && data.error) || (netErr ? 'Sin conexión con el servidor.' : `Error ${status}`);
    agentStatus[name] = { ok: false, ms, at: Date.now(), err };
    if (retry && attempt < WAITS.length && (netErr || RETRYABLE.has(status))) {
      const wait = fast ? Math.min(WAITS[attempt], 1500) : WAITS[attempt];
      onNotice(`El agente «${name}» está saturado. Reintento ${attempt + 1}/${WAITS.length} en ${Math.round(wait / 1000)} s…`);
      await sleep(wait);
      continue;
    }
    onNotice('');
    throw Object.assign(new Error(err), { status });
  }
}
