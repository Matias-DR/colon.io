const layoutKey = 'riskon.coast.v1.layout';

export function createCoastWidgets(root) {
  const positions = new Map();
  const folded = new Map();
  let drag;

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

  function place(widget, x, y) {
    const box = widget.getBoundingClientRect();
    x = Math.max(0, Math.min(x, root.clientWidth - box.width));
    y = Math.max(0, Math.min(y, root.clientHeight - box.height));
    positions.set(widget.dataset.widget, { x, y });
    applyPosition(widget);
  }

  function restore() {
    for (const widget of root.querySelectorAll('[data-widget]')) {
      const key = widget.dataset.widget;
      const toggle = widget.querySelector('.ac-fold');
      if (toggle) {
        const compactLog = key === 'log' && matchMedia('(max-width: 760px), (max-height: 540px)').matches;
        toggle.setAttribute('aria-expanded', String(!(folded.get(key) ?? compactLog)));
      }
      applyPosition(widget);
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
    folded.set(toggle.closest('[data-widget]').dataset.widget, expanded);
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
    resetLayout() {
      folded.clear();
      resetPositions();
    },
    newFrame() {
      release();
      restore();
    },
  };
}
