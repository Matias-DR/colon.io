import './coast-online.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Progress } from './components/ui/progress.jsx';
import { mountCoast } from './coast-app.mjs';
import { soundControls } from './coast-sound-controls.mjs';
import { playSound, stopSounds } from './coast-audio.mjs';
import { roomSound } from './coast-sound-events.mjs';
import { coastLanguage } from './coast-language.mjs';
import { invitePath, isInviteCode } from './coast-invite.mjs';
import { DEFAULT_SETTINGS } from './coast-settings.mjs';
import { readSettings, roomSettings } from './coast-room-settings.mjs';
import { mountCoastLanguage } from './ui/language-picker.jsx';
import { escapeText, icon, seatMarks } from './coast-ui-kit.mjs';
import { toast } from 'sonner';
import { button, card, badge, checkIcon, input, label as uiLabel, separator, toasterHost } from './ui/primitives.jsx';

const endpoint = '/api/v1/private-room';
const nicknameKey = 'riskon.coast.v1.nickname';
const inviteLifetimeSeconds = 15 * 60;
const problems = {
  invalid_nickname: ['Choose a nickname with up to 20 visible characters.', 'Elige un apodo de hasta 20 caracteres visibles.'],
  invite_unavailable: ['This code is unavailable or the room is full.', 'El código no está disponible o la sala está llena.'],
  stale_room: ['The room changed. Check the latest turn before trying again.', 'La sala cambió. Revisa el turno antes de volver a intentarlo.'],
  action_unavailable: ['That action is not available on this turn.', 'Esa acción no está disponible en este turno.'],
  forbidden: ['Your seat could not be verified.', 'No se pudo verificar tu puesto.'],
  rate_limited: ['Too many requests. Try again in a moment.', 'Demasiadas solicitudes. Inténtalo en un momento.'],
  capacity: ['The server has no room for another table right now.', 'No hay espacio para otra sala en el servidor.'],
  closed: ['This room closed or expired.', 'La sala se cerró o caducó.'],
  unknown_move: ['The move could not be confirmed. Check the board before trying again.', 'No se pudo confirmar la jugada. Revisa el tablero antes de volver a intentarlo.'],
  failed: ['The request could not be completed.', 'No se pudo completar la solicitud.'],
  copy_manually: ['Use your browser’s copy command on the selected code.', 'Usa el comando de copiar del navegador sobre el código seleccionado.'],
  copy_link_manually: ['Copy the selected link manually.', 'Copia el enlace seleccionado manualmente.'],
};

function savedNickname() {
  try {
    const value = localStorage.getItem(nicknameKey)?.trim() ?? '';
    return value.length <= 20 ? value : '';
  } catch {
    return '';
  }
}

function rememberNickname(value) {
  try {
    if (value) localStorage.setItem(nicknameKey, value);
    else localStorage.removeItem(nicknameKey);
  } catch { /* Storage may be blocked or full. Room entry still works. */ }
}

async function exchange(signal, body, csrf) {
  const options = { signal, cache: 'no-store', mode: 'same-origin', credentials: 'same-origin', redirect: 'error' };
  if (body) {
    options.method = 'POST';
    // Keep the exact Origin on same-origin writes without sending a user-supplied URL.
    options.referrerPolicy = 'same-origin';
    options.referrer = new URL('/online', location.origin).href;
    options.headers = { 'Content-Type': 'application/json' };
    if (csrf) options.headers['X-Riskon-CSRF'] = csrf;
    options.body = JSON.stringify(body);
  }
  const response = await fetch(endpoint, options);
  const result = await response.json();
  if (!response.ok) throw new Error(Object.hasOwn(problems, result.error) ? result.error : 'failed');
  return result;
}

export function mountPrivateRooms(initialCode = '') {
  const preference = new URLSearchParams(location.search).get('lang');
  let lang = coastLanguage(preference);
  const t = (en, es) => lang === 'es' ? es : en;
  const lobby = document.createElement('div');
  lobby.id = 'amber-coast';
  lobby.className = 'ac-lobby';
  document.documentElement.classList.add('ac-page');
  document.body.className = 'ac-body';
  let current = { room: null }, invite, draft = initialCode, nickname = savedNickname(), notice = '', connection = 'connecting';
  let openingLink = Boolean(initialCode);
  let table, tableKey, lobbyKey, reading, sending = false, sendingType = '', timer;
  let pendingMove = null;
  let rulesDraft = null;
  let progressRoot, progressTimer, languageRoot;
  let lastMessage = '', roomToast;
  const canJoin = () => isInviteCode(draft.trim()) && notice !== 'invite_unavailable';

  function changeLanguage(next) {
    lang = next;
    history.replaceState(null, '', '/online?lang=' + lang);
    if (!table) {
      paint();
      lobby.querySelector('#coast-room-language').focus({ preventScroll: true });
    }
  }

  function clearProgress() {
    clearTimeout(progressTimer);
    progressRoot?.unmount();
    progressRoot = null;
  }

  function updateProgress() {
    clearTimeout(progressTimer);
    const remaining = invite ? Math.max(0, invite.deadline - Date.now()) : 0;
    if (!remaining && invite) {
      invite = null;
      paint();
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    const value = Math.min(100, seconds * 100 / inviteLifetimeSeconds);
    progressRoot.render(createElement(Progress, {
      value,
      'aria-label': t('Room code time remaining', 'Tiempo restante del código de sala'),
    }));
    if (remaining) progressTimer = setTimeout(updateProgress, Math.min(remaining, 1000));
  }

  let quiet = true;
  function paint({ rulesFocus } = {}) {
    const room = current.room;
    const locked = sending || connection !== 'ready';
    const message = notice ? t(...problems[notice]) : '';
    // A poll can repaint the same error after its toast has expired.
    if (message !== lastMessage) {
      if (roomToast) toast.dismiss(roomToast);
      roomToast = message ? toast.error(message) : undefined;
      lastMessage = message;
    }
    if (room?.status === 'match') {
      languageRoot?.unmount();
      languageRoot = null;
      clearProgress();
      const key = room.id + ':' + room.seat;
      if (tableKey !== key) {
        table?.dispose();
        tableKey = key;
        table = mountCoast({ lang, network: { move: action => send('move', { action }), leave: options => send('leave', options), changeLanguage } });
      }
      table.update(room, { locked, quiet, pendingMove });
      quiet = connection !== 'ready' || document.hidden;
      return;
    }
    table?.dispose();
    table = tableKey = null;
    const key = JSON.stringify([lang, room?.id, room?.revision, room?.inviteRevision, Boolean(invite), Boolean(rulesDraft), openingLink]);
    if (key !== lobbyKey || !lobby.isConnected) {
      const focus = lobby.contains(document.activeElement) ? document.activeElement.id : null;
      const changedStage = Boolean(lobby.querySelector('.ac-lobby-table')) !== Boolean(room);
      lobbyKey = key;
      languageRoot?.unmount();
      clearProgress();
      document.documentElement.lang = lang;
      document.title = t('Private room', 'Sala privada') + ' — COLONYWAR';
      lobby.innerHTML = `<header class="ac-top"><div class="ac-width ac-bar">
        <a class="ac-brand" href="/?lang=${lang}">${icon('rose',31)}<strong>COLONYWAR</strong></a>
        <nav aria-label="${t('Settings', 'Configuración')}">
        ${soundControls(lang, 'outline')}
        <div data-language-picker></div></nav>
        </div></header><main class="ac-width ac-lobby-main">
        <h1 id="coast-room-title" tabindex="-1" class="${room ? '' : 'sr-only'}">${room ? t('Private lobby','Sala de espera') : t('Private room','Sala privada')}</h1>
        <p role="status" hidden></p>
        ${room ? lobbyTable(room) : openingLink ? '' : card(`
          <div class="ac-entry-face">
            <div class="ac-nickname">
              ${uiLabel(t('Nickname (optional)','Apodo (opcional)'),{for:'coast-nickname'})}
              ${input({id:'coast-nickname',name:'nickname',maxlength:20,autocomplete:'off',autocapitalize:'none',spellcheck:'false',autocorrect:'off'})}
            </div>
            ${separator()}
            ${button(icon('flag', 26) + t('Create private room','Crear sala privada'),{id:'coast-create',class:'ac-primary',type:'button','data-room':'create',variant:'default'})}
            <form id="coast-join" action="${endpoint}" method="post" aria-labelledby="coast-join-heading">
              <h2 id="coast-join-heading">${t('Or join with a code','O únete con un código')}</h2>
              ${input({id:'coast-join-code',name:'invite','aria-label':t('Invitation code','Código de invitación'),required:true,autocapitalize:'none',spellcheck:'false',autocorrect:'off',enterkeyhint:'go'})}
              ${button(icon('crew', 24) + t('Join room','Unirse a la sala'),{id:'coast-join-submit',class:'ac-alt',type:'submit','data-room':'join',variant:'secondary',disabled:true})}
            </form>
          </div>`,{class:'ac-lobby-card'})}</main>`;
      if (!lobby.isConnected) document.body.replaceChildren(lobby, toasterHost());
      languageRoot = mountCoastLanguage(lobby, lang, changeLanguage, { id: 'coast-room-language' });
      const code = lobby.querySelector('#coast-join-code');
      if (code) code.value = draft;
      const share = lobby.querySelector('#coast-invite-code');
      if (share) share.textContent = invite.code;
      const progress = lobby.querySelector('#coast-invite-progress');
      if (progress) progressRoot = createRoot(progress);
      if (rulesFocus) lobby.querySelector(rulesFocus).focus({ preventScroll: true });
      else if (changedStage || (focus && !document.getElementById(focus))) document.getElementById('coast-room-title').focus();
      else if (focus) document.getElementById(focus)?.focus();
    }
    if (progressRoot) updateProgress();
    const status = lobby.querySelector('main > [role="status"]');
    const statusMessage = connection === 'lost'
      ? t('Cannot reach the room server. Retrying…', 'No se pudo conectar con el servidor de salas. Reintentando…')
      : openingLink ? t('Joining room…', 'Entrando en la sala…') : '';
    if (status.textContent !== statusMessage) status.textContent = statusMessage;
    status.hidden = !statusMessage;
    lobby.querySelector('.ac-brand').setAttribute('aria-busy', String(openingLink || connection !== 'ready'));
    const nicknameInput = lobby.querySelector('#coast-nickname');
    if (nicknameInput) {
      nicknameInput.value = nickname;
      nicknameInput.disabled = sending;
      nicknameInput.setAttribute('aria-invalid', String(notice === 'invalid_nickname'));
      nicknameInput.ariaDescription = notice === 'invalid_nickname' ? message : null;
      const code = lobby.querySelector('#coast-join-code');
      code.ariaInvalid = notice === 'invite_unavailable' ? 'true' : null;
      code.ariaDescription = notice === 'invite_unavailable' ? message : null;
    }
    for (const field of lobby.querySelectorAll('#coast-settings input, #coast-settings select')) field.disabled = sending;
    for (const control of lobby.querySelectorAll('main button[data-room]')) {
      const action = control.dataset.room;
      control.disabled = locked || (action === 'join' && !canJoin()) ||
        (action === 'start' && (room.playerCount < 2 || Boolean(rulesDraft))) ||
        (action === 'invite' && room.playerCount >= (room.settings ?? DEFAULT_SETTINGS).maxPlayers);
      control.setAttribute('aria-busy', String(sendingType === action));
    }
  }

  function lobbyTable(room) {
    const { maxPlayers } = room.settings ?? DEFAULT_SETTINGS;
    const seats = seatMarks.slice(0, maxPlayers).map((mark, id) => `<li class="s${id}" ${id >= room.playerCount ? 'data-empty' : ''}>
      <i aria-hidden="true">${id >= room.playerCount ? mark : ''}</i>
      <bdi>${escapeText(room.nicknames?.[id] || t('Seat ','Puesto ') + (id+1))}</bdi>
      ${badge(id === room.seat ? t('You','Tú') : id >= room.playerCount ? t('Open','Disponible') : t('Joined','Ocupado'),{class:'ac-seat-badge',variant:'secondary'})}</li>`).join('');
    return `<section aria-labelledby="coast-crew-title">${card(`
      <h2 id="coast-crew-title" aria-busy="${!room.host}">${t('At the table','En la mesa')} <span>${room.playerCount} / ${maxPlayers}</span></h2>
      <ol class="ac-lobby-seats">${seats}</ol>
      ${room.host ? `<div class="ac-invite-line">
          ${invite?.code ? `<div class="ac-invite-header">
              <p id="coast-invite-label">${t('Room code. Click to copy.', 'Código de sala. Clic para copiar.')}</p>
              ${button(`<span>${t('Copy link','Copiar enlace')}</span>${checkIcon()}`,{type:'button',class:'relative','data-room':'copy-link',variant:'outline'})}
            </div>
            <p id="coast-invite-link" hidden></p>
            ${button(`<span id="coast-invite-code"></span>${checkIcon()}`,{id:'coast-copy',type:'button',class:'ac-alt relative','data-room':'copy','aria-describedby':'coast-invite-label',variant:'secondary'})}`
            : !invite ? `<p>${t('Room code expired.', 'El código de sala caducó.')}</p>` : ''}
          <div id="coast-invite-progress"></div>
        </div>
        <div class="ac-lobby-actions">
          ${button(t('Regenerate code','Regenerar código'),{id:'coast-invite',class:'ac-alt',type:'button','data-room':'invite',variant:'secondary'})}
          ${button(t('Start match','Iniciar partida'),{id:'coast-start',class:'ac-primary',type:'button','data-room':'start',variant:'default'})}
          ${button(t('Close room','Cerrar sala'),{id:'coast-leave',class:'ac-alt',type:'button','data-room':'leave',variant:'secondary'})}
        </div>` : ''}
      ${roomSettings(room, rulesDraft, t)}
      ${button(t('Leave room','Salir de la sala'),{id:room.host ? 'coast-leave-only' : 'coast-leave',class:'ac-alt',type:'button','data-room':'leave-only',variant:'secondary'})}`,{class:'ac-lobby-table'})}</section>`;
  }

  function accept({ invite: code, ...next }) {
    if (!quiet) {
      const cue = roomSound(current.room, next.room, sendingType);
      if (cue === 'leave' && !next.room) stopSounds();
      playSound(cue);
    }
    if (!next.room?.match) quiet = document.hidden;
    if (current.room && !next.room) {
      notice = 'closed';
      nickname = savedNickname();
    }
    // Use the server's remaining lifetime, not its wall clock. A late poll cannot extend a code.
    const room = next.room;
    if (!room?.host || !room.inviteRemainingMs) {
      invite = null;
    } else {
      const deadline = Date.now() + room.inviteRemainingMs;
      if (room.id !== current.room?.id || room.inviteRevision !== current.room?.inviteRevision) {
        invite = { code, deadline };
      } else if (invite) {
        invite.deadline = Math.min(invite.deadline, deadline);
      }
    }
    // Keep unsaved edits through joins and polling, but never overwrite another tab's changes.
    if (rulesDraft && (sendingType === 'configure' || !room?.host || room.status !== 'lobby' ||
      room.id !== current.room?.id || Object.keys(DEFAULT_SETTINGS).some(key => room.settings?.[key] !== current.room.settings?.[key]))) {
      rulesDraft = null;
    }
    current = next;
    if (next.room) {
      openingLink = false;
      draft = nickname = '';
    }
  }

  function schedule(delay = 1250) {
    clearTimeout(timer);
    if (sending || (!current.room && (document.hidden || connection === 'ready'))) return;
    // Keep a background seat connected without polling it at foreground speed.
    timer = setTimeout(refresh, document.hidden ? 10_000 : delay);
  }

  async function refresh() {
    if (reading || sending || (document.hidden && !current.room)) return;
    const request = new AbortController();
    const deadline = setTimeout(() => request.abort(), 6000);
    reading = request;
    try {
      const next = await exchange(request.signal);
      if (reading === request) { connection = 'ready'; accept(next); }
    } catch {
      if (reading === request) { connection = 'lost'; quiet = true; }
    } finally {
      clearTimeout(deadline);
      if (reading === request) {
        reading = null;
        // A restored seat takes priority. Only a successful empty read can start a link join.
        if (openingLink && connection === 'ready') void joinRoom();
        else {
          paint();
          schedule(connection === 'lost' ? 2200 : 1250);
        }
      }
    }
  }

  async function send(type, fields = {}) {
    if (sending || connection !== 'ready') return false;
    const { room, csrf } = current;
    const body = { type, ...fields, ...(room ? { roomId: room.id, revision: room.revision } : {}) };
    const entering = type === 'create' || type === 'join';
    if (entering && nickname) body.nickname = nickname;
    sending = true;
    sendingType = type === 'leave' && fields.individual ? 'leave-only' : type;
    pendingMove = type === 'move' ? fields.action : null;
    notice = '';
    clearTimeout(timer);
    reading?.abort();
    reading = null;
    const request = new AbortController();
    const deadline = setTimeout(() => request.abort(), 6000);
    paint();
    let resync = false;
    try {
      accept(await exchange(request.signal, body, csrf));
      if (entering) rememberNickname(body.nickname?.trim());
      if (type === 'leave') notice = '';
      return true;
    } catch (error) {
      const known = Object.hasOwn(problems, error.message);
      notice = known ? error.message : type === 'move' ? 'unknown_move' : 'failed';
      if (!known) connection = 'lost';
      resync = !known || ['stale_room','forbidden','action_unavailable'].includes(notice);
      return false;
    } finally {
      clearTimeout(deadline);
      sending = false;
      if (type === 'join') openingLink = false;
      sendingType = '';
      pendingMove = null;
      paint();
      if (resync) void refresh();
      else schedule();
    }
  }

  lobby.addEventListener('input', event => {
    if (event.target.form?.id === 'coast-settings') rulesDraft = readSettings(event.target.form);
    if (event.target.id === 'coast-nickname') {
      nickname = event.target.value;
      if (notice === 'invalid_nickname') { notice = ''; paint(); }
    }
    if (event.target.id === 'coast-join-code') {
      draft = event.target.value;
      if (notice === 'invite_unavailable') notice = '';
      paint();
    }
  });
  lobby.addEventListener('submit', async event => {
    event.preventDefault();
    if (event.target.id === 'coast-settings') {
      if (await send('configure', { settings: readSettings(event.target) })) lobby.querySelector('#coast-edit')?.focus({ preventScroll: true });
      return;
    }
    if (event.target.id !== 'coast-join') return;
    draft = String(new FormData(event.target).get('invite') ?? '');
    await joinRoom();
  });

  async function joinRoom() {
    if (!canJoin()) return;
    if (!await send('join', { invite: draft.trim() }) && notice === 'invite_unavailable') {
      lobby.querySelector('#coast-join-code')?.focus();
    }
  }
  lobby.addEventListener('click', async event => {
    const control = event.target.closest('[data-room]');
    const type = control?.dataset.room;
    if (['edit', 'cancel', 'defaults'].includes(type)) {
      rulesDraft = type === 'cancel' ? null : type === 'defaults' ? DEFAULT_SETTINGS : current.room.settings ?? DEFAULT_SETTINGS;
      lobbyKey = null;
      paint({ rulesFocus: rulesDraft ? '#coast-setting-maxPlayers' : '#coast-edit' });
    }
    if (type === 'leave-only') void send('leave', { individual: true });
    if (['create','invite','start','leave'].includes(type)) void send(type);
    if ((type === 'copy' || type === 'copy-link') && invite?.code) {
      const link = type === 'copy-link';
      const text = link ? new URL(invitePath(invite.code), location.origin).href : invite.code;
      const fallback = lobby.querySelector('#coast-invite-link');
      const label = control.querySelector('span');
      const check = control.querySelector('svg');
      for (const part of [label, check]) part.getAnimations().forEach(animation => animation.cancel());
      fallback.hidden = true;
      if (notice === 'copy_manually' || notice === 'copy_link_manually') { notice = ''; paint(); }
      try { await navigator.clipboard.writeText(text); }
      catch {
        if (!control.isConnected) return;
        if (link) {
          fallback.textContent = text;
          fallback.hidden = false;
        }
        const range = document.createRange();
        range.selectNodeContents(link ? fallback : label);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        notice = link ? 'copy_link_manually' : 'copy_manually';
        paint();
        return;
      }
      // Keep the label in layout and in the button's accessible name.
      label.animate({ opacity: [0, 0] }, 1500);
      check.animate({ visibility: ['visible', 'visible'] }, 1500);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      quiet = true;
      schedule();
    }
    else void refresh();
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('online', refresh);
  paint();
  void refresh();
}
