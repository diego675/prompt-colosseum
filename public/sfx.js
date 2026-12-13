// Efectos de sonido sintetizados con WebAudio (sin archivos). Respetan la configuración.
import { getCfg } from './config.js';
let ctx = null;
function ac() {
  if (!getCfg().sound) return null;
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; }
}
function tone(f0, f1, dur, type = 'sine', vol = 0.08, delay = 0) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.1) {
  const a = ac(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(a.destination); s.start();
}
export const sfx = {
  clash() { noise(0.12, 0.12); tone(220, 90, 0.18, 'sawtooth', 0.06); },
  ko() { tone(330, 70, 0.4, 'square', 0.05); },
  hit() { tone(520, 260, 0.08, 'triangle', 0.05); },
  born() { tone(400, 900, 0.1, 'sine', 0.04); },
  cross() { tone(300, 600, 0.15, 'triangle', 0.05); tone(450, 900, 0.18, 'triangle', 0.05, 0.12); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.28, 'triangle', 0.07, i * 0.14)); },
};
