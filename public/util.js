// Utilidades sin innerHTML: todo el DOM se construye con h() y textContent.
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'vars') for (const [n, val] of Object.entries(v)) e.style.setProperty(n, val);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) { if (kid == null || kid === false) continue; e.append(kid.nodeType ? kid : document.createTextNode(String(kid))); }
  return e;
}
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
let tw = null; const pend = new Map(); let tid = 0;
try { tw = new Worker('./timer-worker.js'); tw.onmessage = (e) => { const r = pend.get(e.data); if (r) { pend.delete(e.data); r(); } }; } catch { tw = null; }
// Usa un hilo aparte para que el temporizador no se frene con la pestaña oculta.
export const sleep = (ms) => new Promise((r) => { if (!tw) return setTimeout(r, ms); const id = ++tid; pend.set(id, r); tw.postMessage({ id, ms }); });
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const round1 = (n) => Math.round(n * 10) / 10;
export const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const fmt1 = (n) => (Math.round(n * 10) / 10).toFixed(1);

export function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64urlDecode(tok) {
  const s = atob(String(tok).replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
}
export function download(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* alternativa */ }
  const t = h('textarea', { 'aria-hidden': 'true' });
  t.value = text;
  t.style.position = 'fixed';
  t.style.opacity = '0';
  document.body.append(t);
  t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  return ok;
}
let toastTimer;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* nada */ } },
};
