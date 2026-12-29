import {
  Box3, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, OrthographicCamera,
  Scene, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import piecesUrl from './coast-pieces.glb?url';

// Let the browser resolve CSS Color 4 (including relative colors and mixes)
// into an sRGB pixel. Three stores material colors in linear space.
function paintReader() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently:true });
  const cache = new Map();
  return css => {
    if (cache.has(css)) return cache.get(css);
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
    cache.set(css, rgb);
    return rgb;
  };
}
const linearPaint = rgb => new Color().setRGB(...rgb.map(v => v / 255), SRGBColorSpace);

// Center the projected silhouette, not the pivot at the foot of the carving.
// These dimensions are in chart units, independent of zoom and screen density.
function miniature(source, kind, color, materials) {
  const model = source.getObjectByName(kind).clone();
  const pitch = { road:.85, troop:.29 }[kind] ?? .52;
  const yaw = { road:0, robber:-.2, city:-.43, settlement:-.55, troop:-.25 }[kind];
  model.rotation.set(pitch, yaw, 0);
  model.traverse(child => {
    if (child.material?.name !== 'Paint') return;
    if (!materials.has(color)) {
      const paint = child.material.clone();
      paint.color.copy(linearPaint(color));
      materials.set(color, paint);
    }
    child.material = materials.get(color);
  });
  const bounds = new Box3().setFromObject(model, true);
  const size = bounds.getSize(new Vector3());
  model.position.sub(bounds.getCenter(new Vector3()));
  const pivot = new Group();
  pivot.add(model);
  const span = { settlement:28, city:34, robber:30, troop:28 }[kind];
  if (kind === 'road') pivot.scale.set(1 / size.x, 8 / size.y, 8 / size.y);
  else pivot.scale.setScalar(span / Math.max(size.x, size.y));
  return pivot;
}

function haloTexture(read) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  const paper = read('--paper'), gold = read('--gold');
  light.addColorStop(0, `rgb(${paper.join(',')})`);
  light.addColorStop(.52, `rgb(${gold.join(',')})`);
  light.addColorStop(1, `rgba(${gold.join(',')},0)`);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export async function createLayer() {
  const canvas = document.createElement('canvas');
  canvas.className = 'coast-models';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('webgl2', { alpha:true, antialias:true });
  if (!context) return null;
  const { scene:source } = await new GLTFLoader().loadAsync(piecesUrl);
  if (context.isContextLost()) return null;
  const renderer = new WebGLRenderer({ canvas, context, alpha:true, antialias:true });
  const camera = new OrthographicCamera(0, 1, 1, 0, .1, 2000);
  camera.position.z = 1000;
  const scene = new Scene();
  const read = paintReader();
  // Canvas fillStyle cannot resolve var(); computed root styles can.
  const rootStyle = getComputedStyle(document.documentElement);
  const role = name => read(rootStyle.getPropertyValue(name).trim());
  const sun = new DirectionalLight(undefined, 2.15);
  sun.color.copy(linearPaint(role('--paper')));
  sun.position.set(-4, 7, 4);
  const pieces = new Group();
  const ambient = new HemisphereLight(undefined, undefined, 1.8);
  ambient.color.copy(linearPaint(role('--paper')));
  ambient.groundColor.copy(linearPaint(role('--sand')));
  scene.add(pieces, sun, ambient);

  const paints = new Map(), templates = new Map();
  const halo = haloTexture(role);
  let map, entries = [], frame, stopped = false;
  const resize = new ResizeObserver(draw);
  canvas.addEventListener('webglcontextlost', dispose, { once:true });

  function makeEntry(el) {
    const kind = el.dataset.piece.split('-')[0];
    const color = read(getComputedStyle(el).getPropertyValue('--seat').trim());
    const key = kind + color;
    if (!templates.has(key)) templates.set(key, miniature(source, kind, color, paints));
    const model = templates.get(key).clone();
    const anchor = new Group();
    anchor.add(model);
    pieces.add(anchor);

    const box = el.getBBox();
    const center = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2);
    const entry = { el, anchor, center, model };
    if (kind === 'road') {
      const length = el.getTotalLength();
      const a = el.getPointAtLength(0), b = el.getPointAtLength(length);
      entry.length = length;
      entry.unitScale = model.scale.x;
      anchor.rotation.z = Math.atan2(a.y - b.y, b.x - a.x);
    }
    if (el.classList.contains('is-placing')) {
      entry.glow = new Sprite(new SpriteMaterial({ map:halo, transparent:true, depthWrite:false }));
      entry.glow.scale.set(entry.length || 50, entry.length ? 25 : 50, 1);
      entry.glow.material.rotation = anchor.rotation.z;
      entry.glow.position.z = -24;
      anchor.add(entry.glow);
    }
    return entry;
  }

  function position({ el, anchor, center, model, length, unitScale, glow }, rect) {
    // The SVG already owns letterboxing, padding and CSS placement transforms.
    const matrix = el.getScreenCTM();
    const point = center.matrixTransform(matrix);
    const scale = Math.hypot(matrix.a, matrix.b);
    anchor.position.set(point.x - rect.left, rect.top - point.y, length ? -60 : 0);
    anchor.scale.set(scale, Math.hypot(matrix.c, matrix.d), scale);
    if (!length) anchor.rotation.z = -Math.atan2(matrix.b, matrix.a);
    if (length) {
      const style = glow && getComputedStyle(el);
      const fraction = style ? 1 - parseFloat(style.strokeDashoffset) : 1;
      model.scale.x = Math.max(.001, length * fraction - 5) * unitScale;
      model.position.x = length * (fraction - 1) / 2;
      model.scale.y = model.scale.z * (style ? parseFloat(style.strokeWidth) / 6 : 1);
    }
    if (!glow) return false;
    const progress = el.getAnimations().find(a => a.animationName === 'ac-place-glow')
      ?.effect.getComputedTiming().progress;
    glow.material.opacity = progress == null ? 0 : Math.sin(Math.PI * progress);
    return progress != null;
  }

  function draw() {
    cancelAnimationFrame(frame);
    if (stopped || !map?.isConnected) return;
    try {
      const rect = map.getBoundingClientRect();
      const { width, height } = rect;
      if (!width || !height) return;
      // Keep a zoomed, high-DPI board within a bounded framebuffer.
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3500000 / (width * height)), 4096 / Math.max(width, height));
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
      camera.right = width;
      camera.bottom = -height;
      camera.top = 0;
      camera.updateProjectionMatrix();
      let moving = false;
      for (const entry of entries) if (position(entry, rect)) moving = true;
      renderer.render(scene, camera);
      if (canvas.parentNode !== map) map.append(canvas);
      if (moving) frame = requestAnimationFrame(draw);
    } catch (error) {
      dispose();
      console.warn('Using SVG pieces:', error);
    }
  }

  function clear() {
    for (const entry of entries) entry.glow?.material.dispose();
    pieces.clear();
    entries = [];
  }

  function sync(surface) {
    if (stopped || !surface) return;
    const chart = surface.querySelector('.coast-chart');
    if (!chart) return;
    resize.disconnect();
    map = surface;
    resize.observe(chart);
    resize.observe(map);
    clear();
    try {
      entries = [...map.querySelectorAll('[data-piece]')].map(makeEntry);
      draw();
    } catch (error) {
      dispose();
      console.warn('Using SVG pieces:', error);
    }
  }

  function dispose() {
    if (stopped) return;
    stopped = true;
    canvas.remove();
    cancelAnimationFrame(frame);
    resize.disconnect();
    clear();
    halo.dispose();
    for (const paint of paints.values()) paint.dispose();
    source.traverse(child => {
      child.geometry?.dispose();
      child.material?.dispose();
    });
    renderer.dispose();
  }
  return { sync, dispose };
}
