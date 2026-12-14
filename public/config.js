// Configuración del usuario (se guarda en el navegador).
import { store } from './util.js';
const KEY = 'pcol_cfg_v2';
export const DEFAULTS = { size: 100, speed: 'normal', length: 'biblia', strictness: 'normal', mutation: 'media', kind: 'general', sound: true, motion: true, narrator: true, predict: true };
export const KINDS = [['general', 'General'], ['codigo', 'Programación'], ['marketing', 'Marketing y ventas'], ['creativo', 'Escritura creativa'], ['educacion', 'Educación'], ['analisis', 'Análisis y datos']];
export const MUTATION_RATIO = { baja: 6, media: 5, alta: 3 };
let cfg = { ...DEFAULTS };
try { const raw = store.get(KEY); if (raw) cfg = { ...DEFAULTS, ...JSON.parse(raw) }; } catch { /* usa valores por defecto */ }
export const getCfg = () => cfg;
export function setCfg(patch) {
  cfg = { ...cfg, ...patch };
  store.set(KEY, JSON.stringify(cfg));
  document.documentElement.classList.toggle('calm', !cfg.motion);
  return cfg;
}
document.documentElement.classList.toggle('calm', !cfg.motion);
