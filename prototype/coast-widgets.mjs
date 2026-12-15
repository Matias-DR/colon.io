// The shell is replaced on language changes, but positions belong to the match.
export function createCoastWidgets(root) {
  const positions = new Map();
  const folded = new Map();
  let drag;

  function place(widget, x, y) {
    const box = widget.getBoundingClientRect();
    x = Math.max(0, Math.min(x, root.clientWidth - box.width));
    y = Math.max(0, Math.min(y, root.clientHeight - box.height));
    positions.set(widget.dataset.widget, { x, y });
    widget.style.setProperty('--x', x + 'px');
    widget.style.setProperty('--y', y + 'px');
  }

  function reset(widget) {
    positions.delete(widget.dataset.widget);
    widget.style.removeProperty('--x');
    widget.style.removeProperty('--y');
  }

  function restore() {
    for (const widget of root.querySelectorAll('[data-widget]')) {
      const key = widget.dataset.widget;
      const toggle = widget.querySelector('.ac-fold');
      if (toggle) {
        const compactLog = key === 'log' && matchMedia('(max-width: 760px), (max-height: 540px)').matches;
        toggle.setAttribute('aria-expanded', String(!(folded.get(key) ?? compactLog)));
      }
      const position = positions.get(key);
      if (position) place(widget, position.x, position.y);
    }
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
  });
  function release(event) {
    if (event && event.pointerId !== drag?.id) return;
    drag?.widget.classList.remove('is-dragging');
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
  });
  root.addEventListener('dblclick', event => {
    if (event.target.closest('.ac-grip')) root.querySelectorAll('[data-widget]').forEach(reset);
  });
  root.addEventListener('keydown', event => {
    if (!event.target.matches('.ac-grip')) return;
    const widget = event.target.closest('[data-widget]');
    const step = event.shiftKey ? 1 : 12;
    const delta = { ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowUp:[0,-step], ArrowDown:[0,step] }[event.key];
    if (delta) {
      const { x, y } = widget.getBoundingClientRect();
      place(widget, x + delta[0], y + delta[1]);
    } else if (event.key === 'Home') reset(widget);
    else return;
    event.preventDefault();
  });

  return {
    restore,
    newFrame(newMatch) {
      release();
      if (newMatch) { positions.clear(); folded.clear(); }
      restore();
    },
  };
}
