const DRAG_THRESHOLD = 4;

export function createCoastPan(wrap, surface) {
  let offsetX = 0;
  let offsetY = 0;
  let pointer = null;
  let dragged = false;

  function paint() {
    surface.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
  }

  function reset(zoom) {
    offsetX = 0;
    offsetY = 0;
    pointer = null;
    wrap.classList.toggle('is-fit', zoom === 1);
    surface.classList.remove('is-panning');
    paint();
  }

  wrap.addEventListener('pointerdown', event => {
    dragged = false;
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest?.('.ac-compass')) return;
    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      startX: offsetX, startY: offsetY,
      scrollX: wrap.scrollLeft, scrollY: wrap.scrollTop, moved: false,
    };
  });

  wrap.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    if (!(event.buttons & 1)) return finish(event);
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!pointer.moved) {
      // Capture only after a drag: a normal click must still reach the SVG site.
      pointer.moved = true;
      dragged = true;
      surface.classList.add('is-panning');
      wrap.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    if (!wrap.classList.contains('is-fit')) {
      wrap.scrollLeft = pointer.scrollX - dx;
      wrap.scrollTop = pointer.scrollY - dy;
    } else {
      const limitX = Math.min(72, wrap.clientWidth * .12);
      const limitY = Math.min(72, wrap.clientHeight * .12);
      offsetX = Math.max(-limitX, Math.min(limitX, pointer.startX + dx));
      offsetY = Math.max(-limitY, Math.min(limitY, pointer.startY + dy));
      paint();
    }
  });

  function finish(event) {
    if (!pointer || pointer.id !== event.pointerId) return;
    surface.classList.remove('is-panning');
    pointer = null;
  }

  wrap.addEventListener('pointerup', finish);
  wrap.addEventListener('pointercancel', finish);
  wrap.addEventListener('lostpointercapture', finish);

  return { reset, get dragged() { return dragged; } };
}
