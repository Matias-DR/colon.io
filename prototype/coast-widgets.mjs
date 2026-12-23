const layoutKey = 'riskon.coast.v1.layout';

export function createCoastWidgets(root) {
  const positions = new Map();
  const folded = new Map();
  const compact = matchMedia('(max-width: 960px), (max-height: 540px)');
  compact.addEventListener('change', restore);
  let drag;
  const calloutObserver = new ResizeObserver(entries => {
    for (const { target } of entries) {
      if (target.matches('.ac-hand-region')) {
        root.style.setProperty('--hand-height', Math.ceil(target.getBoundingClientRect().height) + 'px');
      }
    }
    placeCallout();
  });
  let lastCallout;

  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey));
    for (const [key, point] of Object.entries(saved?.positions ?? {})) {
      if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) {
        positions.set(key, { x: point.x, y: point.y });
      }
    }
    for (const [key, value] of Object.entries(saved?.folded ?? {})) {
      if (typeof value === 'boolean') folded.set(key, value);
    }
  } catch { /* Missing storage or invalid JSON leaves the responsive defaults in place. */ }

  function save() {
    try {
      if (!positions.size && !folded.size) localStorage.removeItem(layoutKey);
      else localStorage.setItem(layoutKey, JSON.stringify({
        positions: Object.fromEntries(positions),
        folded: Object.fromEntries(folded),
      }));
    } catch { /* The layout still works in memory if storage is blocked or full. */ }
  }

  function applyPosition(widget) {
    const point = positions.get(widget.dataset.widget);
    if (point) {
      widget.style.setProperty('--x', point.x + 'px');
      widget.style.setProperty('--y', point.y + 'px');
    } else {
      widget.style.removeProperty('--x');
      widget.style.removeProperty('--y');
    }
  }

  // The callout lives outside the scrolling list, so neither a fold nor a
  // short viewport can clip the response buttons.
  function placeCallout() {
    const box = root.querySelector('#coast-callout');
    if (!box?.firstElementChild) return;
    const panel = root.querySelector('.ac-players').getBoundingClientRect();
    const sidebar = root.querySelector('.ac-sidebar').getBoundingClientRect();
    const row = root.querySelector('#coast-seats [aria-details]').getBoundingClientRect();
    const anchor = row.height ? row : panel;
    const width = root.clientWidth, height = root.clientHeight;
    const margin = 8, gap = 12;
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    const top = sidebar.top + margin;
    const lateral = panel.left >= box.offsetWidth + gap + margin;
    box.dataset.side = lateral ? 'left' : 'below';
    const available = height - (lateral ? top : sidebar.bottom + gap) - margin;
    box.style.setProperty('--available', available + 'px');
    const w = box.offsetWidth, h = box.offsetHeight;
    const centerX = anchor.left + anchor.width / 2;
    const centerY = clamp(anchor.top + anchor.height / 2, panel.top, panel.bottom);
    const x = lateral ? panel.left - gap - w : clamp(centerX - w/2, margin, width - w - margin);
    const y = lateral ? clamp(centerY - h/2, top, height - h - margin) : sidebar.bottom + gap;
    box.style.left = x + 'px';
    box.style.top = y + 'px';
    const tip = lateral ? clamp(centerY - y, 14, h - 14) : clamp(centerX - x, 14, w - 14);
    box.style.setProperty('--tip', tip + 'px');
  }

  function showCallout(html) {
    calloutObserver.disconnect();
    const box = root.querySelector('#coast-callout');
    // A quick follow-up move (e.g. a discard on seven) need not interrupt a throw.
    if (lastCallout !== html) box.innerHTML = html;
    lastCallout = html;
    calloutObserver.observe(root.querySelector('.ac-sidebar'));
    calloutObserver.observe(root.querySelector('.ac-players'));
    calloutObserver.observe(root.querySelector('.ac-hand-region'));
    if (!html) return;
    const sender = root.querySelector('#coast-seats .s' + box.firstElementChild.dataset.from);
    sender.setAttribute('aria-details', box.id);
    sender.scrollIntoView({ block:'nearest' });
    for (const el of [root, sender, box]) calloutObserver.observe(el);
    placeCallout();
  }

  root.addEventListener('scroll', event => {
    if (event.target.id === 'coast-seats') placeCallout();
  }, true);

  function place(widget, x, y) {
    const box = widget.getBoundingClientRect();
    const chart = root.querySelector('.ac-mapwrap').getBoundingClientRect();
    x = Math.max(0, Math.min(x, chart.right - box.width));
    y = Math.max(chart.top, Math.min(y, chart.bottom - box.height));
    positions.set(widget.dataset.widget, { x, y });
    applyPosition(widget);
  }

  // A required discard temporarily overrides the saved fold, never the preference.
  function requireHand(required) {
    const toggle = root.querySelector('[aria-controls="coast-hand"]');
    toggle.disabled = required;
    toggle.setAttribute('aria-expanded', String(required || !folded.get('hand')));
  }

  function restore() {
    for (const widget of root.querySelectorAll('[data-panel]')) {
      const key = widget.dataset.panel;
      const toggle = widget.querySelector('.ac-fold');
      if (key === 'hand') {
        requireHand(toggle.disabled);
        applyPosition(widget);
      } else {
        const compactLog = key === 'log' && compact.matches;
        toggle.setAttribute('aria-expanded', String(!(folded.get(key) ?? compactLog)));
      }
    }
  }

  function resetPositions() {
    positions.clear();
    restore();
    save();
  }

  function raise(widget) {
    root.querySelector('[data-front]')?.removeAttribute('data-front');
    widget.setAttribute('data-front', '');
  }

  root.addEventListener('focusin', event => {
    const widget = event.target.closest('[data-widget]');
    if (widget) raise(widget);
  });
  root.addEventListener('pointerdown', event => {
    const widget = event.target.closest('[data-widget]');
    if (!widget || event.button !== 0 || !event.isPrimary || drag) return;
    raise(widget);
    const handle = event.target.closest('.ac-grip, .ac-widget-heading');
    if (!handle || event.target.closest('.ac-fold')) return;
    const box = widget.getBoundingClientRect();
    drag = { widget, id:event.pointerId, dx:event.clientX - box.x, dy:event.clientY - box.y };
    handle.setPointerCapture(event.pointerId);
    widget.classList.add('is-dragging');
  });
  root.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    place(drag.widget, event.clientX - drag.dx, event.clientY - drag.dy);
    drag.moved = true;
  });
  function release(event) {
    if (event && event.pointerId !== drag?.id) return;
    drag?.widget.classList.remove('is-dragging');
    if (drag?.moved) save();
    drag = null;
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    root.addEventListener(name, release);
  }

  root.addEventListener('click', event => {
    const toggle = event.target.closest('.ac-fold');
    if (!toggle) return;
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    folded.set(toggle.closest('[data-panel]').dataset.panel, expanded);
    toggle.setAttribute('aria-expanded', String(!expanded));
    save();
  });
  root.addEventListener('dblclick', event => {
    if (event.target.closest('.ac-grip')) resetPositions();
  });
  root.addEventListener('keydown', event => {
    if (!event.target.matches('.ac-grip')) return;
    const widget = event.target.closest('[data-widget]');
    const step = event.shiftKey ? 1 : 12;
    const delta = { ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowUp:[0,-step], ArrowDown:[0,step] }[event.key];
    if (delta) {
      const { x, y } = widget.getBoundingClientRect();
      place(widget, x + delta[0], y + delta[1]);
    } else if (event.key === 'Home') {
      positions.delete(widget.dataset.widget);
      applyPosition(widget);
    } else return;
    event.preventDefault();
    save();
  });

  return {
    restore,
    requireHand,
    showCallout,
    dispose() {
      compact.removeEventListener('change', restore);
      calloutObserver.disconnect();
    },
    resetLayout() {
      folded.clear();
      resetPositions();
    },
    newFrame() {
      release();
      lastCallout = undefined;
      restore();
    },
  };
}
