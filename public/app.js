import { $, h, clear, toast, store } from './util.js';
import { call, agentStatus, setNoticeHandler } from './api.js';
import { createWar, SPEEDS, SIZES } from './war.js';
import { mountUI } from './ui.js';
import { keepAlive } from './keepalive.js';
import { initViewer } from './viewer.js';
import { icon, hydrateIcons } from './icons.js';
import { getCfg, setCfg } from './config.js';
import { openSettings } from './settings.js';
import { sfx } from './sfx.js';
import { mountAchievements, mountPredictions, saveToHof, drawHof } from './systems.js';
import { sleep } from './util.js';
import { showChampion, fromWar, fromToken } from './champion.js';

hydrateIcons();
const war = createWar();
keepAlive(war);
const ui = mountUI(war);
initViewer();
setNoticeHandler((m) => ui.notice(m, false));

const EXAMPLES = ['Quiero vender zapatos por Instagram', 'Ayúdame a aprender inglés en 3 meses', 'Resumir contratos legales para no abogados'];
let size = Number(getCfg().size) || 100;
let speed = getCfg().speed || 'normal';
if (!SIZES.includes(size)) size = 100;
if (!SPEEDS[speed]) speed = 'normal';

function seg(el, items, current, onPick) {
  clear(el);
  for (const [val, label] of items) el.append(h('button', { type: 'button', 'aria-pressed': String(val === current()), text: label, onclick: () => { onPick(val); [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(items[i][0] === current()))); } }));
}
const sizeItems = SIZES.map((n) => [n, String(n)]);
const speedItems = Object.entries(SPEEDS).map(([k, v]) => [k, v.name]);
const hintText = () => { const mins = { epico: 1.7, normal: 0.9, turbo: 0.3 }[speed] * size / 20; return `Dura unos ${Math.max(1, Math.round(mins))} min con velocidad ${SPEEDS[speed].name}. Se guarda solo: puedes pausar o cerrar y reanudar.`; };
function drawControls() {
  seg($('#segSize'), sizeItems, () => size, (v) => { size = v; setCfg({ size: v }); });
  seg($('#segSpeed'), speedItems, () => speed, (v) => { speed = v; setCfg({ speed: v }); $('#goHint').textContent = hintText(); if (war.state) war.setSpeed(v); drawHudSpeed(); });
  $('#goHint').textContent = hintText();
}
function drawHudSpeed() { seg($('#segSpeed2'), speedItems, () => (war.state ? war.state.speed : speed), (v) => { speed = v; setCfg({ speed: v }); war.setSpeed(v); drawControls(); }); }
drawControls(); drawHudSpeed();

const ex = $('#examples');
EXAMPLES.forEach((t) => ex.append(h('button', { type: 'button', class: 'chip', text: t, onclick: () => { $('#idea').value = t; $('#idea').focus(); } })));

$('#goBtn').addEventListener('click', () => {
  const idea = $('#idea').value.trim();
  if (idea.length < 3) { $('#goHint').textContent = 'Escribe primero tu idea (aunque sea mala).'; $('#idea').focus(); return; }
  if (war.running && !confirm('Ya hay una guerra en marcha. ¿Empezar otra?')) return;
  lock(true);
  drawHudSpeed();
  war.start(idea, size, speed, getCfg());
  setTimeout(() => $('#hud').scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
});
function lock(on) { $('#idea').disabled = on; $('#goBtn').disabled = on; }

$('#cfgBtn').addEventListener('click', () => openSettings({ onClear: () => { war.reset(); lock(false); toast('Guerra guardada borrada'); } }));
$('#pauseBtn').addEventListener('click', () => {
  const st = war.state;
  if (!st) return;
  if (!war.running) war.resume();
  else if (war.paused) war.unpause();
  else war.pause();
});
$('#resetBtn').addEventListener('click', () => { if (!war.state || war.state.phase === 'done' || confirm('¿Cancelar esta guerra y empezar de nuevo?')) { war.reset(); lock(false); $('#idea').focus(); } });

const filters = [['todas', 'Todas'], ['vivas', 'Vivas'], ['caidas', 'Caídas']];
let flt = 'todas';
seg($('#segFilter'), filters, () => flt, (v) => { flt = v; ui.setFilter(v); });

war.on((type) => {
  if (type === 'init') { const st = war.state; if (st) { $('#idea').value = st.idea; lock(true); size = st.size; } }
  if (type === 'reset') { $('#campeon').hidden = true; lock(false); }
  if (type === 'done') finish();
});

// ── Estado del sistema ──
let ms = null, health = null;
function tile(label, value) { return h('div', { class: 'tile' }, h('b', { text: value }), h('span', { text: label })); }
function modelsTile() {
  const ms2 = health && health.models ? health.models : [];
  const box = h('div', { class: 'chips' });
  if (!ms2.length) box.append(h('span', { class: 'chip', text: health ? 'Ninguno (modo demo)' : '—' }));
  for (const m of ms2) box.append(h('span', { class: 'chip' }, m.model, h('small', { text: m.role || '' })));
  return h('div', { class: 'tile wide' }, box, h('span', { text: 'Modelos conectados' }));
}
const AGENTS = [['analyst', 'Reclutador'], ['architect', 'Creador'], ['examples', 'Entrenador'], ['critic', 'Juez'], ['optimizer', 'Cruzador'], ['spawner', 'Nacimientos'], ['battle', 'Batalla'], ['champion', 'Campeón'], ['health', 'Árbitro']];
function drawStatus() {
  const st = war.state;
  const t = clear($('#tiles'));
  const online = health && health.status === 'online';
  t.append(
    tile('Sistema', health ? (online ? 'En línea' : 'Caído') : 'Comprobando…'),
    tile('Modo', health ? (health.mode === 'demo' ? 'Demostración' : 'En vivo') : '—'),
    modelsTile(),
    tile('Respuesta', ms == null ? '—' : `${ms} ms`),
    tile('Batallas', String(st ? st.battles : 0)),
    tile('Criaturas vivas', st ? String(st.creatures.filter((c) => c.alive).length) : '0'),
    tile('Juez en uso', st && st.judge ? ({ llm: 'Modelo', demo: 'Simulado', respaldo: 'Respaldo' }[st.judge] || st.judge) : '—'),
    tile('Región', health ? health.region : '—'));
  const a = clear($('#agents'));
  for (const [k, name] of AGENTS) {
    const s = agentStatus[k];
    a.append(h('div', { class: 'ag ' + (s ? (s.ok ? 'ok' : 'bad') : '') }, h('span', { class: 'ag-ic' }, icon(k, 18)), name, h('small', { text: s ? (s.ok ? `${s.ms} ms` : 'falló') : 'sin usar' })));
  }
  const pill = $('#topPill');
  pill.querySelector('.dot').className = 'dot ' + (health ? (online ? (health.mode === 'demo' ? 'demo' : 'on') : 'off') : '');
  $('#topPillText').textContent = health ? (online ? (health.mode === 'demo' ? 'Modo demostración' : 'En línea') : 'Sin conexión') : '…';
}
async function ping() {
  try { const r = await call('health', {}, { method: 'GET', retry: false }); ms = r.latency; health = r; } catch { health = { status: 'offline', models: [], region: '—', mode: 'live' }; ms = null; }
  drawStatus();
}
$('#pingBtn').addEventListener('click', ping);
war.on((type) => { if (['battle', 'spawn', 'init', 'reset', 'done'].includes(type)) drawStatus(); });
ping();
setInterval(() => { if (!document.hidden) ping(); }, 25000);

// ── Arranque: enlace compartido o guerra guardada ──
function route() {
  const m = location.hash.match(/^#\/c\/([A-Za-z0-9_-]+)$/);
  document.body.classList.toggle('shared', !!m);
  if (m) {
    try { showChampion(fromToken(m[1]), { shared: true, celebrate: false }); return true; } catch { toast('Enlace de campeón inválido'); }
  }
  return false;
}
if (!route()) {
  const saved = war.saved();
  if (saved) {
    war.load(saved);
    if (saved.phase !== 'done') ui.notice('Hay una guerra guardada. Pulsa «Reanudar» para seguir donde la dejaste.', false);
  }
}
addEventListener('hashchange', () => { if (!route()) $('#campeon').hidden = !(war.state && war.state.phase === 'done'); });

mountAchievements(war);
mountPredictions(war);

async function finish() {
  const st = war.state, c = war.getCreature(st.final.id);
  const fresh = !st._seen;
  st._seen = true;
  lock(false);
  if (fresh) {
    saveToHof({ date: st.startedAt, idea: st.idea, id: c.id, score: st.final.score, words: st.final.words || 0, startScore: c.startScore, wins: c.wins, gen: c.gen, blocks: c.blocks.map((b) => ({ key: b.key, content: b.content, strength: b.strength })), txt: st.pack.txt, json: st.pack.json, md: st.pack.md, token: st.pack.token });
    drawHof(openEntry);
    if (getCfg().motion && st.speed !== 'turbo') await reveal(c.id, st.final.score);
    sfx.win();
  }
  showChampion(fromWar(st, c), { celebrate: fresh, getCreature: war.getCreature });
}

async function reveal(id, score) {
  const ov = $('#reveal'), n = $('#rvN'), t = $('#rvT');
  ov.hidden = false; ov.classList.add('on');
  t.textContent = 'EL CAMPEÓN ES…';
  for (const k of ['3', '2', '1']) { n.textContent = k; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); sfx.hit(); await sleep(650); }
  n.textContent = `#${id}`; t.textContent = `${score.toFixed(1)} / 10`; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop', 'big'); sfx.win();
  await sleep(1500);
  ov.classList.remove('on'); await sleep(350); ov.hidden = true; n.classList.remove('big');
}

function openEntry(e) {
  showChampion({ id: e.id, score: e.score, startScore: e.startScore, wins: e.wins, gen: e.gen, parents: null, idea: e.idea, blocks: e.blocks, txt: e.txt, json: e.json, md: e.md, token: e.token, words: e.words }, { celebrate: true });
}
drawHof(openEntry);

// Título con entrada letra a letra y secciones que aparecen al hacer scroll
(() => {
  const t = $('.title');
  if (t && !getCfg().motion === false) {
    t.setAttribute('aria-label', 'PROMPT COLOSSEUM');
    let i = 0;
    [...t.childNodes].forEach((nd) => {
      if (nd.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      [...nd.textContent].forEach((ch) => { frag.append(h('span', { class: 'ch', 'aria-hidden': 'true', vars: { '--i': String(i++) }, text: ch })); });
      nd.replaceWith(frag);
    });
  }
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.05 });
  document.querySelectorAll('.sec').forEach((el) => io.observe(el));
})();

// Inclinación suave del duelo del héroe al mover el puntero
(() => {
  const d = $('.duel');
  if (!d || matchMedia('(pointer: coarse)').matches || !getCfg().motion) return;
  const hero = $('#inicio');
  hero.addEventListener('pointermove', (e) => { const r = d.getBoundingClientRect(); const x = (e.clientX - (r.left + r.width / 2)) / innerWidth, y = (e.clientY - (r.top + r.height / 2)) / innerHeight; d.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`); d.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`); });
  hero.addEventListener('pointerleave', () => { d.style.setProperty('--ry', '0deg'); d.style.setProperty('--rx', '0deg'); });
})();
