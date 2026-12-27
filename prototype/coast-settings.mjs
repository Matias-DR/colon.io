export const DEFAULT_SETTINGS = Object.freeze({
  maxPlayers: 4, turnSeconds: 90, victoryPoints: 10, discardLimit: 7, playerTrades: true, seed: null,
  mode: 'conquest',
});

export const SETTINGS_LIMITS = Object.freeze({
  maxPlayers: Object.freeze([2, 4]),
  turnSeconds: Object.freeze([15, 300]),
  victoryPoints: Object.freeze([5, 15]),
  discardLimit: Object.freeze([3, 20]),
  seed: Object.freeze([0, 4294967295]),
});

export function validSettings(settings) {
  if (!settings || Object.getPrototypeOf(settings) !== Object.prototype
    || Object.keys(settings).length !== Object.keys(DEFAULT_SETTINGS).length
    || !Object.keys(DEFAULT_SETTINGS).every(key => Object.hasOwn(settings, key))
    || typeof settings.playerTrades !== 'boolean' || !['classic', 'conquest'].includes(settings.mode)) return false;
  return Object.entries(SETTINGS_LIMITS).every(([key, [min, max]]) =>
    key === 'seed' && settings[key] === null
      || Number.isSafeInteger(settings[key]) && settings[key] >= min && settings[key] <= max);
}

// Only stored pre-mode rooms are upgraded to Classic. New rooms use DEFAULT_SETTINGS.
export function restoreSettings(settings) {
  if (settings === undefined) return { ...DEFAULT_SETTINGS, mode: 'classic' };
  if (!settings || Object.getPrototypeOf(settings) !== Object.prototype) throw new TypeError('Invalid settings');
  const restored = Object.hasOwn(settings, 'mode') ? { ...settings } : { ...settings, mode: 'classic' };
  if (!validSettings(restored)) throw new TypeError('Invalid settings');
  return restored;
}
