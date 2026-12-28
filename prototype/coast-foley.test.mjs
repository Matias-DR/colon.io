import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_RATE, renderCue } from './coast-foley.mjs';

const names = ['roll', 'harvest', 'road', 'settlement', 'city', 'buy', 'offer', 'accept', 'decline', 'discardPrompt', 'robberPrompt', 'robber', 'steal', 'turn', 'warning', 'tick', 'join', 'leave', 'start', 'victory'];

test('every cue is deterministic, audible, bounded mono PCM with quiet boundaries', () => {
  assert.ok(SAMPLE_RATE >= 22050);
  for (const name of [...names, 'march', 'battle']) {
    const pcm = renderCue(name);
    assert.ok(pcm instanceof Float32Array, name);
    assert.deepEqual(pcm, renderCue(name), name);
    const duration = pcm.length / SAMPLE_RATE;
    assert.ok(duration >= 0.09 && duration <= 2, name + ': ' + duration);
    let peak = 0, energy = 0;
    for (const x of pcm) {
      assert.ok(Number.isFinite(x), name);
      peak = Math.max(peak, Math.abs(x));
      energy += x * x;
    }
    assert.ok(peak > 0.08 && peak <= 0.55, name + ': ' + peak);
    assert.ok(Math.sqrt(energy / pcm.length) > 0.008, name);
    assert.ok(Math.abs(pcm[0]) < 0.002 && Math.abs(pcm.at(-1)) < 0.002, name);
  }
});

test('toss lands near 0.7 seconds and physical sounds have three distinct variations', () => {
  const roll = renderCue('roll');
  assert.ok(roll.length / SAMPLE_RATE >= 0.6 && roll.length / SAMPLE_RATE <= 0.85);
  for (const name of ['roll', 'harvest', 'road', 'settlement', 'city', 'buy', 'steal']) {
    const variants = [0, 1, 2].map(v => renderCue(name, v));
    assert.notDeepEqual(variants[0], variants[1], name);
    assert.notDeepEqual(variants[1], variants[2], name);
    assert.notDeepEqual(variants[0], variants[2], name);
  }
});

test('unknown cues are rejected and cue identities differ', () => {
  assert.throws(() => renderCue('unknown'), RangeError);
  for (let i = 1; i < names.length; i++) {
    assert.notDeepEqual(renderCue(names[i - 1]), renderCue(names[i]));
  }
});
