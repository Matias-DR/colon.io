import { button, input, label } from './ui/primitives.jsx';
import { DEFAULT_SETTINGS, SETTINGS_LIMITS } from './coast-settings.mjs';

export function readSettings(form) {
  const data = new FormData(form);
  const settings = { mode: data.get('mode'), playerTrades: data.has('playerTrades') };
  for (const key of Object.keys(SETTINGS_LIMITS)) {
    const value = data.get(key);
    settings[key] = value === '' ? null : Number(value);
  }
  return settings;
}

export function roomSettings(room, draft, t) {
  const settings = room.settings ?? DEFAULT_SETTINGS;
  const random = t('Random', 'Aleatoria');
  const fields = {
    mode: t('Game mode', 'Modo de juego'),
    maxPlayers: t('Player limit', 'Máximo de jugadores'),
    turnSeconds: t('Turn time', 'Tiempo por turno'),
    victoryPoints: t('Points to win', 'Puntos para ganar'),
    discardLimit: t('Hand limit on a 7', 'Límite sin descarte al salir 7'),
    seed: t('Island seed', 'Semilla de la isla'),
    playerTrades: t('Player trades', 'Comercio entre jugadores'),
  };
  const title = `<h2 id="coast-settings-title">${t('Match rules', 'Reglas de la partida')}</h2>`;
  const action = (id, text, variant = 'secondary') => button(text, {
    id: 'coast-' + id, 'data-room': id, variant, type: 'button',
  });
  const modes = { conquest: t('Conquest', 'Conquista'), classic: t('Classic', 'Clásico') };
  if (!draft) {
    const display = {
      ...settings, mode: modes[settings.mode ?? 'classic'], turnSeconds: settings.turnSeconds + ' s', seed: settings.seed ?? random,
      playerTrades: settings.playerTrades ? t('On', 'Activado') : t('Off', 'Desactivado'),
    };
    return `<section class="ac-settings" aria-labelledby="coast-settings-title">
      <div class="ac-settings-head">${title}${room.host ? action('edit', t('Edit rules', 'Editar reglas')) : ''}</div>
      <dl>${Object.entries(fields).map(([key, name]) =>
        `<div><dt>${name}</dt><dd>${display[key]}</dd></div>`).join('')}</dl>
    </section>`;
  }
  const number = key => {
    const [lower, max] = SETTINGS_LIMITS[key];
    const min = key === 'maxPlayers' ? Math.max(lower, room.playerCount) : lower;
    const id = 'coast-setting-' + key;
    const range = min === max ? String(max) : min + '–' + max;
    const hint = key === 'seed' ? t('Leave blank for a new island.', 'En blanco para una isla nueva.')
      : key === 'discardLimit' ? t('Above this, discard half.', 'Si lo superas, descartas la mitad.')
      : key === 'turnSeconds' ? t('seconds', 'segundos') : '';
    return `<div>${label(fields[key], { for: id })}
      ${input({ id, name: key, type: 'number', inputmode: 'numeric', min, max, required: key !== 'seed',
        value: draft[key] ?? '', placeholder: key === 'seed' ? random : null, 'aria-describedby': id + '-hint' })}
      <small id="${id}-hint">${range}${hint && (key === 'turnSeconds' ? ' ' : ' · ') + hint}</small></div>`;
  };
  return `<form id="coast-settings" class="ac-settings" aria-labelledby="coast-settings-title">
    <div class="ac-settings-head">${title}${action('defaults', t('Reset defaults', 'Restablecer valores'))}</div>
    <div class="ac-settings-fields">
      <div>${label(fields.mode, { for: 'coast-setting-mode' })}
        <select id="coast-setting-mode" name="mode">${Object.entries(modes).map(([key, name]) =>
          `<option value="${key}" ${draft.mode === key ? 'selected' : ''}>${name}</option>`).join('')}</select></div>
      ${Object.keys(SETTINGS_LIMITS).map(number).join('')}
      <div>${label(fields.playerTrades, { for: 'coast-player-trades' })}
        <input id="coast-player-trades" type="checkbox" name="playerTrades" aria-describedby="coast-trade-hint" ${draft.playerTrades ? 'checked' : ''}>
        <small id="coast-trade-hint">${t('Bank and ports stay open.', 'El banco y los puertos siguen activos.')}</small></div>
    </div>
    <div class="ac-settings-actions">
      ${button(t('Save rules', 'Guardar reglas'), { id: 'coast-save', type: 'submit', 'data-room': 'configure', variant: 'default', class: 'ac-primary' })}
      ${action('cancel', t('Cancel', 'Cancelar'))}
    </div>
  </form>`;
}
