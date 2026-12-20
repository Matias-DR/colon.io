import './coast-sound-controls.css';
import { button } from './ui/primitives.jsx';

const key = 'riskon.coast.v1.sound';
const defaults = { volume: 0.6, muted: false };
let preference = { ...defaults };
try {
  const saved = JSON.parse(window.localStorage.getItem(key));
  if (saved && typeof saved.volume === 'number' && Number.isFinite(saved.volume)
      && saved.volume >= 0 && saved.volume <= 1 && typeof saved.muted === 'boolean') {
    preference = { volume: saved.volume, muted: saved.muted };
  }
} catch { /* Storage may be blocked or contain invalid JSON. */ }

export function getSoundLevel() {
  return preference.muted ? 0 : preference.volume;
}

const speaker = muted => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3z"/>${muted ? '<path d="m16 9 5 6m0-6-5 6"/>' : '<path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'}</svg>`;
let serial = 0;

export function soundControls(lang, variant = 'secondary') {
  const t = (en, es) => lang === 'es' ? es : en;
  const id = 'coast-sound-' + (++serial);
  const muted = preference.muted;
  const title = t('Sound settings', 'Configuración de sonido');
  return `<span class="ac-sound" data-sound lang="${lang}">
    ${button(speaker(muted), { class:'ac-sound-trigger', variant, size:'icon',
      popovertarget:id, 'aria-label':title, title })}
    <span id="${id}" class="ac-sound-panel" popover>
      <strong>${title}</strong>
      <label>${t('Volume','Volumen')} <output>${Math.round(preference.volume * 100)}%</output>
        <input aria-label="${t('Volume','Volumen')}" type="range" min="0" max="100" step="1" value="${Math.round(preference.volume * 100)}">
      </label>
      ${button(muted ? t('Unmute','Activar sonido') : t('Mute','Silenciar'),
        { class:'ac-sound-mute', variant:'secondary', 'data-sound-mute':'' })}
    </span>
  </span>`;
}

function refresh() {
  document.querySelectorAll('[data-sound]').forEach(root => {
    const es = root.lang === 'es';
    root.querySelector('.ac-sound-trigger').innerHTML = speaker(preference.muted);
    root.querySelector('input').value = String(Math.round(preference.volume * 100));
    root.querySelector('output').textContent = Math.round(preference.volume * 100) + '%';
    root.querySelector('[data-sound-mute]').textContent = preference.muted
      ? (es ? 'Activar sonido' : 'Unmute') : (es ? 'Silenciar' : 'Mute');
  });
}

function changed() {
  try { window.localStorage.setItem(key, JSON.stringify(preference)); } catch { /* Keep in memory. */ }
  refresh();
  window.dispatchEvent(new Event('coast-sound-change'));
}

if (typeof document !== 'undefined') {
  document.addEventListener('input', event => {
    if (!event.target.matches('[data-sound] input[type=range]')) return;
    preference.volume = Number(event.target.value) / 100;
    changed();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-sound-mute]')) return;
    preference.muted = !preference.muted;
    changed();
  });
}
