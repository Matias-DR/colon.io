import { SAMPLE_RATE } from './coast-foley.mjs';

// The shipped asset is canonical mono, 16-bit PCM WAV at the mixer sample rate.
// Decode synchronously so a confirmed prompt never races another sound.
export function decodePrompt(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = at => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE' ||
      tag(12) !== 'fmt ' || view.getUint32(16, true) !== 16 ||
      view.getUint16(20, true) !== 1 || view.getUint16(22, true) !== 1 ||
      view.getUint32(24, true) !== SAMPLE_RATE || view.getUint16(34, true) !== 16 ||
      tag(36) !== 'data' || view.getUint32(40, true) !== bytes.length - 44 ||
      (bytes.length - 44) % 2) {
    throw new RangeError('Invalid placement prompt PCM WAV');
  }
  const samples = new Float32Array((bytes.length - 44) / 2);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(44 + i * 2, true) / 32768;
  return samples;
}
