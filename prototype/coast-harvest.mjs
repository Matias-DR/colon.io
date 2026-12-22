import './coast-harvest.css';
import { icon, label } from './coast-ui-kit.mjs';
import { RESOURCES } from './coast-shared.mjs';

// Flights are decorative and never hold game state or intercept input.
export function createHarvestFlights(root) {
  const layer = document.createElement('div');
  layer.className = 'ac-harvest-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const clear = () => layer.replaceChildren();

  function show(receipts, lang, viewer) {
    if (!Array.isArray(receipts) || !receipts.length) return;
    const map = root.querySelector('.ac-mapwrap');
    // The room projects only this seat's receipts, even on a rival's roll.
    const target = root.querySelector('#coast-seats .s' + viewer + ' .ac-seat');
    if (!map || !target || root.querySelector('dialog[open]')) return;
    clear();
    const to = target.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
    const clip = map.getBoundingClientRect();
    const dice = root.querySelectorAll('.ac-die.is-tossed');
    const delay = Math.max(0, ...Array.from(dice, die => die.getAnimations()[0]?.effect.getComputedTiming().endTime ?? 0));
    layer.style.setProperty('--harvest-delay', delay + 'ms');
    for (const receipt of receipts.slice(0, 24)) {
      const { tile, resource, amount } = receipt;
      if (!Number.isInteger(tile) || !RESOURCES.includes(resource) || !Number.isInteger(amount) || amount < 1) continue;
      const source = root.querySelector('[data-tile-id="' + tile + '"]');
      if (!source) continue;
      const from = source.getBoundingClientRect();
      if (!from.width || !from.height) continue;
      // When zoomed in, enter from the map edge nearest the off-screen tile.
      const x = Math.max(clip.left, Math.min(clip.right, from.left + from.width / 2));
      const y = Math.max(clip.top, Math.min(clip.bottom, from.top + from.height / 2));
      const token = document.createElement('span');
      token.className = 'ac-harvest-token';
      token.dataset.harvestTile = String(tile);
      token.dataset.harvestResource = resource;
      token.title = label(resource, lang);
      token.innerHTML = icon(resource, 28) + (amount > 1 ? '<b>×' + amount + '</b>' : '');
      token.style.left = tx + 'px';
      token.style.top = ty + 'px';
      token.style.setProperty('--dx', x - tx + 'px');
      token.style.setProperty('--dy', y - ty + 'px');
      token.addEventListener('animationend', () => token.remove(), { once:true });
      layer.append(token);
    }
    return delay;
  }
  function dispose() {
    clear();
    layer.remove();
  }
  return { show, dispose, clear };
}
