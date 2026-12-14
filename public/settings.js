// Panel de configuración: longitud del campeón, severidad del Juez, mutación, tipo de prompt, sonido y animaciones.
import { h } from './util.js';
import { openSheet } from './viewer.js';
import { icon } from './icons.js';
import { getCfg, setCfg, KINDS } from './config.js';
import { sfx } from './sfx.js';

function group(title, desc, items, key, onChange) {
  const wrap = h('div', { class: 'seg seg-wrap', role: 'group', 'aria-label': title });
  const draw = () => [...wrap.children].forEach((b, i) => b.setAttribute('aria-pressed', String(items[i][0] === getCfg()[key])));
  items.forEach(([val, label]) => wrap.append(h('button', { type: 'button', text: label, onclick: () => { setCfg({ [key]: val }); draw(); if (onChange) onChange(val); } })));
  draw();
  return h('div', { class: 'cfg' }, h('div', { class: 'cfg-t' }, title), h('p', { class: 'cfg-d', text: desc }), wrap);
}
function toggle(title, desc, key) {
  const btn = h('button', { type: 'button', class: 'sw', role: 'switch' }, h('i'));
  const draw = () => btn.setAttribute('aria-checked', String(!!getCfg()[key]));
  btn.addEventListener('click', () => { setCfg({ [key]: !getCfg()[key] }); draw(); if (key === 'sound' && getCfg().sound) sfx.win(); });
  draw();
  return h('div', { class: 'cfg row' }, h('div', {}, h('div', { class: 'cfg-t', text: title }), h('p', { class: 'cfg-d', text: desc })), btn);
}

export function openSettings({ onClear } = {}) {
  openSheet('Configuración',
    h('p', { class: 's-sub', text: 'Se guarda en tu navegador y se aplica a la próxima guerra.' }),
    group('Longitud del campeón', 'Biblia: miles de palabras con proceso, ejemplos, casos límite y plantilla. Estándar: un bloque pulido y corto.', [['estandar', 'Estándar'], ['largo', 'Largo'], ['biblia', 'Biblia']], 'length'),
    group('Tipo de prompt', 'Orienta al Reclutador y al Creador sobre qué tipo de prompt construir.', KINDS, 'kind'),
    group('Severidad del Juez', 'Implacable castiga cualquier hueco; indulgente premia el potencial.', [['indulgente', 'Indulgente'], ['normal', 'Normal'], ['implacable', 'Implacable']], 'strictness'),
    group('Mutación', 'Más mutación = más cruces y más hijos por ronda, con más variación.', [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']], 'mutation'),
    toggle('Sonido', 'Choques, KO y fanfarria sintetizados en tu navegador.', 'sound'),
    toggle('Animaciones', 'Desactívalas si tu móvil va justo o prefieres calma.', 'motion'),
    toggle('Predicciones', 'Antes de cada combate eliges quién gana y llevas tu marcador de olfato.', 'predict'),
    toggle('Narrador', 'Comentarios en vivo: golpes críticos, sorpresas y rachas.', 'narrator'),
    h('div', { class: 'cfg' }, h('button', { type: 'button', class: 'btn ghost', onclick: () => { if (confirm('¿Borrar la guerra guardada en este navegador?')) onClear && onClear(); } }, icon('reset', 18), 'Borrar guerra guardada')));
}
