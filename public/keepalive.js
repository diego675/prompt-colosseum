// Mantiene la guerra corriendo aunque salgas de la pestaña: pantalla encendida, audio mudo
// (el navegador no suspende una página que "reproduce") y reanudación automática al volver.

let war = null;
let lock = null, ctx = null, osc = null;

async function hold() {
  try { if ('wakeLock' in navigator && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { lock = null; }
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { ctx = new AC(); const g = ctx.createGain(); g.gain.value = 0.00001; osc = ctx.createOscillator(); osc.frequency.value = 20; osc.connect(g).connect(ctx.destination); osc.start(); }
    }
    if (ctx && ctx.state === 'suspended') await ctx.resume();
  } catch { /* sin audio: seguimos con lo demás */ }
}
function free() {
  try { if (lock) lock.release(); } catch { /* ya liberado */ }
  lock = null;
  try { if (osc) osc.stop(); if (ctx) ctx.close(); } catch { /* ya cerrado */ }
  osc = null; ctx = null;
}
const active = () => { const s = war.state; return !!s && s.phase !== 'done'; };

export function keepAlive(w) {
war = w;
war.on((type) => {
  if (['init', 'resumed'].includes(type) && active()) hold();
  if (['done', 'reset', 'paused', 'error'].includes(type)) free();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden || !active()) return;
  hold();
  // Si el sistema frenó la página y la guerra quedó detenida por un error, sigue sola.
  if (!war.running && !war.paused) setTimeout(() => { if (active() && !war.running && !war.paused) war.resume(); }, 400);
});
}
