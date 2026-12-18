import './coast-harvest.css';
import { icon, label } from './coast-ui-kit.mjs';
import { RESOURCES } from './coast-shared.mjs';

// Flights are decorative and never hold game state or intercept input.
export function createHarvestFlights(root) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.className = 'ac-harvest-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const running = new Set();
  const clear = () => {
    for (const animation of running) animation.cancel();
    running.clear();
    layer.replaceChildren();
  };
  const onMotion = () => { if (motion.matches) clear(); };
  motion.addEventListener('change', onMotion);

  function show(receipts, lang) {
    if (motion.matches || !Array.isArray(receipts) || !receipts.length) return;
    const map = root.querySelector('.ac-mapwrap');
    if (!map || root.querySelector('dialog[open]')) return;
    clear();
    const clip = map.getBoundingClientRect();
    // On your own roll, launch as the dice touch down, not when they take off.
    const delay = root.querySelector('.ac-die.is-tossed') ? 2100 : 0;
    for (const receipt of receipts.slice(0, 24)) {
      const { tile, resource, amount } = receipt;
      if (!Number.isInteger(tile) || !RESOURCES.includes(resource) || !Number.isInteger(amount) || amount < 1) continue;
      const source = root.querySelector('[data-tile-id="' + tile + '"]');
      const target = root.querySelector('#coast-hand [data-resource="' + resource + '"]');
      if (!source || !target) continue;
      const from = source.getBoundingClientRect(), to = target.getBoundingClientRect();
      if (!from.width || !from.height || !to.width || !to.height) continue;
      // When zoomed in, enter from the map edge nearest the off-screen tile.
      const x = Math.max(clip.left, Math.min(clip.right, from.left + from.width / 2));
      const y = Math.max(clip.top, Math.min(clip.bottom, from.top + from.height / 2));
      const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
      const token = document.createElement('span');
      token.className = 'ac-harvest-token';
      token.dataset.harvestTile = String(tile);
      token.dataset.harvestResource = resource;
      token.title = label(resource, lang);
      token.innerHTML = icon(resource, 28) + (amount > 1 ? '<b>×' + amount + '</b>' : '');
      token.style.left = x + 'px';
      token.style.top = y + 'px';
      layer.append(token);
      const dx = tx - x, dy = ty - y;
      const lift = Math.min(72, Math.hypot(dx, dy) * .18);
      const pose = (progress, height, scale) =>
        `translate(-50%, -50%) translate(${dx * progress}px, ${dy * progress - height}px) scale(${scale})`;
      const animation = token.animate([
        { transform: pose(0, 0, .7), opacity: 0 },
        { transform: pose(.08, lift * .3, .9), opacity: 1, offset: .08 },
        { transform: pose(.5, lift, 1.75), opacity: 1, offset: .5 },
        { transform: pose(.92, lift * .3, .9), opacity: 1, offset: .92 },
        { transform: pose(1, 0, .7), opacity: 0 }
      ], { duration: 2100, easing: 'ease-in-out', delay, fill: 'backwards' });
      running.add(animation);
      animation.finished.catch(() => {}).finally(() => {
        running.delete(animation);
        token.remove();
      });
    }
    return delay;
  }
  function dispose() {
    clear();
    motion.removeEventListener('change', onMotion);
    layer.remove();
  }
  return { show, dispose, clear };
}
