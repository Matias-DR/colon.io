import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, validSettings, restoreSettings } from './coast-settings.mjs';

test('new rooms default to Conquest and validate both modes strictly', () => {
  assert.equal(DEFAULT_SETTINGS.mode, 'conquest');
  assert.equal(validSettings(DEFAULT_SETTINGS), true);
  assert.equal(validSettings({ ...DEFAULT_SETTINGS, mode: 'classic' }), true);
  for (const mode of [null, '', 'risk', 0, undefined]) {
    assert.equal(validSettings({ ...DEFAULT_SETTINGS, mode }), false);
  }
  assert.equal(validSettings({ ...DEFAULT_SETTINGS, extra: true }), false);
});

test('legacy stored settings restore as Classic, not the new default', () => {
  const { mode, ...legacy } = DEFAULT_SETTINGS;
  assert.equal(restoreSettings(undefined).mode, 'classic');
  assert.equal(restoreSettings(legacy).mode, 'classic');
  assert.deepEqual(restoreSettings(DEFAULT_SETTINGS), DEFAULT_SETTINGS);
  assert.throws(() => restoreSettings({ ...legacy, mode: null }), /settings/i);
  assert.throws(() => restoreSettings({ ...legacy, extra: true }), /settings/i);
});
