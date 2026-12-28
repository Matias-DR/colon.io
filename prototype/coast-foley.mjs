export const SAMPLE_RATE = 24000;

const cues = {
  march: [0.39, 0.34], battle: [0.62, 0.40],
  roll: [0.76, 0.50], harvest: [0.48, 0.30], road: [0.22, 0.43],
  settlement: [0.33, 0.40], city: [0.49, 0.48], buy: [0.31, 0.29],
  offer: [0.40, 0.28], accept: [0.38, 0.32], decline: [0.30, 0.29],
  discardPrompt: [0.54, 0.32], robberPrompt: [0.58, 0.32],
  robber: [0.51, 0.38], steal: [0.36, 0.31],
  turn: [0.61, 0.27], warning: [0.35, 0.25], tick: [0.14, 0.21],
  join: [0.43, 0.30], leave: [0.43, 0.27],
  start: [0.80, 0.36], victory: [1.65, 0.42],
};

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2147483648 - 1;
  };
}

// Short, inharmonic resonances and a filtered contact transient suggest a struck material.
function impact(out, at, gain, pitch, kind, seed) {
  const wood = kind === 'wood';
  const modes = wood ? [1, 1.63, 2.71, 4.16, 7.1] : [1, 1.42, 2.39, 3.77, 6.4];
  const weights = wood ? [1, 0.72, 0.48, 0.29, 0.2] : [0.8, 0.66, 0.51, 0.47, 0.34];
  const noise = random(seed);
  const start = Math.round(at * SAMPLE_RATE);
  const length = Math.min(out.length - start, Math.round(0.085 * SAMPLE_RATE));
  let low = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const n = noise();
    low += 0.22 * (n - low);
    const attack = Math.min(1, t / 0.00025);
    let tone = 0;
    for (let m = 0; m < modes.length; m++) {
      tone += weights[m] * Math.sin(2 * Math.PI * pitch * modes[m] * t)
        * Math.exp(-t * (wood ? 93 : 137) * (1 + m * 0.26));
    }
    const contact = (n - low) * Math.exp(-t * 340) + low * Math.exp(-t * 86);
    const table = Math.sin(2 * Math.PI * 156 * t) * Math.exp(-t * 70);
    out[start + i] += gain * attack * (tone * 0.43 + contact * 1.1 + table * 0.32);
  }
}

// Moving contact: a soft envelope over changing, band-limited paper fibers.
function paper(out, at, duration, gain, seed) {
  const noise = random(seed);
  const start = Math.round(at * SAMPLE_RATE);
  let low = 0, slow = 0;
  for (let i = 0; i < Math.min(out.length - start, duration * SAMPLE_RATE); i++) {
    const t = i / SAMPLE_RATE;
    const n = noise();
    low += (0.16 + t * 0.28) * (n - low);
    slow += 0.025 * (n - slow);
    const u = t / duration;
    const envelope = Math.sin(Math.PI * u) ** 1.5;
    const grain = 0.74 + 0.26 * Math.sin(2 * Math.PI * (13 * t + 35 * t * t));
    out[start + i] += gain * envelope * grain * (low - slow);
  }
}

// Inharmonic partials give the bell a mellow, quickly struck metal body.
function bell(out, at, midi, gain, duration = 0.42) {
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const start = Math.round(at * SAMPLE_RATE);
  const ratios = [1, 2.01, 2.97, 4.18, 5.52];
  const weights = [0.64, 0.22, 0.09, 0.19, 0.11];
  for (let i = 0; i < Math.min(out.length - start, duration * SAMPLE_RATE); i++) {
    const t = i / SAMPLE_RATE;
    const edge = Math.min(1, t / 0.002, (duration - t) / 0.045);
    let value = 0;
    for (let m = 0; m < ratios.length; m++) {
      value += weights[m] * Math.sin(2 * Math.PI * hz * ratios[m] * t)
        * Math.exp(-t * (9 + m * 3));
    }
    out[start + i] += gain * edge * value;
  }
}

export function renderCue(name, variation = 0) {
  if (!Object.hasOwn(cues, name)) throw new RangeError('Unknown sound cue: ' + name);
  const [duration, peak] = cues[name];
  const v = ((Math.trunc(Number.isFinite(variation) ? variation : 0) % 3) + 3) % 3;
  const out = new Float32Array(Math.round(duration * SAMPLE_RATE));
  const shift = [1, 1.035, 0.968][v];
  const hit = (at, gain, pitch, kind = 'wood', seed = 1) =>
    impact(out, at, gain, pitch * shift, kind, seed + v * 131);
  const slide = (at, length, gain, seed = 1) => paper(out, at, length, gain, seed + v * 131);
  const note = (at, midi, gain, length) => bell(out, at, midi, gain, length);

  switch (name) {
    case 'march':
      for (let i = 0; i < 3; i++) hit(.01 + i * .11, .76, 230 + i * 27, 'wood', 31 + i);
      break;
    case 'battle':
      hit(.01, .9, 130);
      hit(.11, .85, 455, 'stone', 19);
      note(.14, 76, .33, .28);
      hit(.31, .8, 170);
      break;
    case 'roll': {
      // Interleaved dice bounce independently, losing height and spacing at the end.
      const times = [0.008, 0.026, 0.089, 0.12, 0.205, 0.222, 0.308, 0.388, 0.412, 0.486, 0.566, 0.58, 0.634, 0.668];
      times.forEach((t, i) => {
        const decay = 1 - 0.67 * t / 0.70;
        hit(t, (i % 2 ? 0.72 : 0.92) * decay, (i % 2 ? 540 : 390) + (i % 3) * 47, 'stone', i + 11);
      });
      hit(0.704, 0.43, 460, 'wood', 31);
      break;
    }
    case 'harvest':
      slide(0.008, 0.29, 0.9, 23); slide(0.13, 0.27, 0.7, 41);
      hit(0.34, 0.25, 480); break;
    case 'road':
      hit(0.008, 1, 295); hit(0.045, 0.20, 620); break;
    case 'settlement':
      slide(0.01, 0.12, 0.35); hit(0.12, 0.82, 520, 'stone');
      hit(0.16, 0.36, 350); break;
    case 'city':
      hit(0.01, 0.77, 300); hit(0.095, 1, 370);
      hit(0.135, 0.53, 580, 'stone'); hit(0.22, 0.28, 330); break;
    case 'buy':
      slide(0.008, 0.24, 1, 35); hit(0.22, 0.25, 550); break;
    case 'offer':
      note(0.01, 76, 0.75, 0.30); note(0.13, 79, 0.52, 0.25); break;
    case 'accept':
      note(0.01, 72, 0.70, 0.25); note(0.12, 79, 0.75, 0.25); break;
    case 'decline':
      note(0.01, 74, 0.66, 0.22); note(0.11, 71, 0.55, 0.18); break;
    case 'discardPrompt':
      slide(0.008, 0.15, 0.95, 71); slide(0.12, 0.16, 0.95, 83);
      note(0.25, 76, 0.58, 0.28); break;
    case 'robberPrompt':
      hit(0.01, 0.42, 310, 'stone');
      note(0.02, 69, 0.67, 0.24); note(0.17, 63, 0.74, 0.40); break;
    case 'robber':
      hit(0.01, 0.63, 310, 'stone'); slide(0.045, 0.32, 0.75, 51);
      hit(0.37, 0.62, 350, 'stone'); break;
    case 'steal':
      slide(0.008, 0.24, 0.95, 58); hit(0.245, 0.38, 420); break;
    case 'turn':
      note(0.01, 74, 0.8, 0.40); note(0.14, 81, 0.62, 0.45); break;
    case 'warning':
      note(0.01, 71, 0.63, 0.23); note(0.15, 71, 0.42, 0.19); break;
    case 'tick':
      hit(0.01, 0.65, 740); note(0.01, 71, 0.38, 0.12); break;
    case 'join':
      note(0.01, 67, 0.65, 0.26); note(0.14, 74, 0.62, 0.28); break;
    case 'leave':
      note(0.01, 74, 0.57, 0.25); note(0.14, 67, 0.52, 0.28); break;
    case 'start':
      [67, 71, 74, 79].forEach((n, i) => note(0.01 + i * 0.14, n, 0.55, 0.36));
      break;
    case 'victory':
      // Original pentatonic motif over a soft open fifth.
      [67, 71, 74, 76, 74, 79, 76, 79].forEach((n, i) =>
        note([0.01, 0.18, 0.35, 0.53, 0.72, 0.95, 1.11, 1.24][i], n, 0.52, 0.40));
      note(0.01, 55, 0.25, 0.45); note(0.90, 62, 0.25, 0.60); break;
  }

  // Enforce headroom and fade the residual resonances at the file boundaries.
  let maximum = 0;
  for (const x of out) maximum = Math.max(maximum, Math.abs(x));
  const scale = peak / maximum;
  const fade = Math.round(SAMPLE_RATE * 0.012);
  for (let i = 0; i < out.length; i++) {
    const edge = Math.min(1, i / 12, (out.length - 1 - i) / fade);
    out[i] *= scale * edge;
  }
  return out;
}
