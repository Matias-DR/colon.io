import { renderCue, SAMPLE_RATE } from './coast-foley.mjs';
import pirate from './coast-pirate.wav?inline';
import { decodePrompt } from './coast-prompt.mjs';
import { getSoundLevel } from './coast-sound-controls.mjs';

// One page, one mixer, shared by the lobby and the board. Never queue a
// backlog while autoplay is blocked or the player has switched tabs.
let context, master;
const clips = new Map(), variations = new Map(), voices = new Set();
const pending = [];

function flush() {
  if (context.state !== 'running') return;
  for (const { name, delay, at } of pending.splice(0)) {
    if (performance.now() - at < 500) playSound(name, delay);
  }
}

function unlock() {
  if (!getSoundLevel() || document.hidden || !window.AudioContext) return;
  try {
    if (!context) {
      const audio = new AudioContext();
      const gain = audio.createGain();
      gain.gain.value = getSoundLevel();
      gain.connect(audio.destination);
      context = audio;
      master = gain;
    }
    if (context.state !== 'running') context.resume().then(flush, () => {});
  } catch { /* Audio may be unavailable in an embedded or restricted browser. */ }
}

for (const type of ['pointerdown', 'keydown', 'touchend', 'click']) {
  document.addEventListener(type, unlock, { capture: true, passive: true });
}

export function stopSounds() {
  pending.length = 0;
  for (const source of voices) source.stop();
  voices.clear();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) stopSounds(); });
window.addEventListener('coast-sound-change', () => {
  const level = getSoundLevel();
  if (!level) stopSounds();
  else unlock();
  if (master) master.gain.setTargetAtTime(level, context.currentTime, .01);
});

function clip(name) {
  const recorded = name === 'robberPrompt';
  const variant = variations.get(name) ?? 0;
  if (!recorded) variations.set(name, (variant + 1) % 3);
  const id = name + variant;
  if (!clips.has(id)) {
    const samples = recorded
      ? decodePrompt(Uint8Array.from(atob(pirate.slice(pirate.indexOf(',') + 1)), c => c.charCodeAt(0)))
      : renderCue(name, variant);
    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);
    clips.set(id, buffer);
  }
  return clips.get(id);
}

export function playSound(name, delay = 0) {
  if (!name || document.hidden || !getSoundLevel() || !context) return;
  if (context.state !== 'running') {
    // Firefox can accept the first placement before the audio device is ready.
    if (pending.length === 4) pending.shift();
    pending.push({ name, delay, at: performance.now() });
    return;
  }
  try {
    if (voices.size >= 4) {
      const oldest = voices.values().next().value;
      oldest.stop();
      voices.delete(oldest);
    }
    const source = context.createBufferSource();
    source.buffer = clip(name);
    source.connect(master);
    source.onended = () => voices.delete(source);
    source.start(context.currentTime + delay);
    voices.add(source);
  } catch { /* Failed audio must not interrupt a confirmed move. */ }
}
