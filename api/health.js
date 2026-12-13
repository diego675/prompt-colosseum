// ÁRBITRO: estado del sistema. Los contadores son de esta instancia del servidor (en Vercel pueden reiniciarse).
import { route, stats, providers, isDemo } from './_lib/core.js';

const host = (u) => { try { return new URL(u).host; } catch { return ''; } };

export async function run() {
  return {
    status: 'online',
    time: new Date().toISOString(),
    region: process.env.VERCEL_REGION || 'local',
    uptimeSec: Math.round((Date.now() - stats.started) / 1000),
    mode: isDemo() ? 'demo' : 'live',
    models: providers().map((p, i) => ({ role: i === 0 ? 'principal' : 'respaldo', model: p.model, host: host(p.base) })),
    counters: { battles: stats.battles, calls: stats.calls, errors: stats.errors, llmCalls: stats.llmCalls, llmFails: stats.llmFails },
    agents: ['analyst', 'architect', 'examples', 'critic', 'optimizer', 'spawner', 'battle', 'champion', 'health'],
  };
}
export default route('health', run, { allowGet: true });
