import { chooseLanguage } from './select-language.cjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import staticFiles from './serve-static.cjs';

const webRoot = resolve(process.env.COLON_WEB_ROOT ?? 'dist');
const api = '/api/v1/private-room';
const notifications = page => page.locator('[data-sonner-toast]');
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(t, options = {}) {
  const context = await browser.newContext(options);
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  return { page, context };
}

test('the lobby and each board open in the browser language unless explicitly overridden', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  const { page } = await open(t, { locale: 'es-MX' });
  for (const path of ['/', '/online', '/?board=estuary', '/?board=ports', '/?board=atlas']) {
    await page.goto(web.origin + path);
    const atlas = path.includes('atlas');
    const language = atlas ? page.locator('[data-language-label]') : page.getByRole('combobox');
    await language.waitFor();
    assert.equal(await language.textContent(), atlas ? 'EN' : 'Español', path);
    assert.equal(await page.locator('html').getAttribute('lang'), 'es', path);
  }
  await page.locator('[data-command="language"]').click();
  await page.reload();
  await page.locator('[data-language-label]').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');

  await page.goto(web.origin + '/?board=estuary');
  await chooseLanguage(page, 'en');
  await page.locator('.atlas-launch:visible').click();
  await page.locator('[data-language-label]').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
});

test('the lobby uses the first supported browser language, then falls back to English', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  const { page } = await open(t, { locale: 'fr-FR' });
  await page.goto(web.origin);
  await page.getByRole('combobox', { name: 'Language' }).waitFor();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: ['fr-FR', 'es-AR', 'en-US'] });
  });
  await page.reload();
  await page.getByRole('combobox').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  await page.goto(web.origin + '/?lang=en');
  await page.getByRole('combobox', { name: 'Language' }).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
});

test('the root and old seed URLs open the private lobby and a lone host cannot start', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  const { page } = await open(t);
  for (const url of ['/?lang=en', '/?lang=en&seed=COBRE-27&mode=solo']) {
    await page.goto(web.origin + url);
    await page.locator('#amber-coast').waitFor();
    assert.equal(await page.locator('#coast-map').count(), 0);
    const title = page.getByRole('heading', { name: 'Private room', exact: true });
    assert.ok((await title.boundingBox()).height <= 1, 'The entry title is for screen readers only');
    assert.equal(await page.getByRole('link', { name: 'Local play' }).count(), 0);
  }
  await page.locator('#coast-create').click();
  await page.locator('#coast-copy').waitFor();
  assert.ok((await page.getByRole('heading', { name: 'Private lobby' }).boundingBox()).height > 1);
  assert.ok(await page.locator('#coast-start').isDisabled());
  await page.goto(web.origin + '/?lang=en');
  await page.locator('#coast-start').waitFor();
  assert.ok(await page.locator('#coast-start').isDisabled());
  assert.equal(await page.locator('#coast-map').count(), 0);
});

test('the entry and private lobby display the illustrated coast behind the menus', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { page } = await open(t);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  const background = () => page.locator('#amber-coast').evaluate(el => getComputedStyle(el, '::before').backgroundImage);
  await page.goto(web.origin);
  await page.locator('#coast-create').waitFor();
  const entry = await background();
  assert.match(entry, /coast-archipelago.*\.webp/);
  await page.locator('#coast-create').click();
  await page.locator('#coast-start').waitFor();
  assert.equal(await background(), entry);
});

test('room rules keep the lobby scroll position when edited, reset, cancelled or saved', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { page } = await open(t, { viewport: { width: 390, height: 540 } });
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  await page.goto(web.origin + '/?lang=en');
  await page.locator('#coast-create').click();
  await page.locator('#coast-edit').waitFor();
  await page.evaluate(() => document.fonts.ready);

  for (const action of ['edit', 'defaults', 'cancel', 'edit', 'save']) {
    const button = page.locator('#coast-' + action);
    const before = await button.evaluate(el => {
      el.scrollIntoView({ block: 'center' });
      return window.scrollY;
    });
    assert.ok(before > 0, action);
    await button.click();
    const focus = action === 'edit' || action === 'defaults' ? 'coast-setting-maxPlayers' : 'coast-edit';
    await page.locator('#' + focus).waitFor();
    const after = await page.evaluate(() => ({
      y: window.scrollY, max: document.documentElement.scrollHeight - innerHeight,
      focus: document.activeElement.id,
    }));
    assert.equal(after.focus, focus);
    // Closing the taller form can shorten the page below the previous offset.
    assert.equal(after.y, Math.min(before, after.max), action);
  }
});

test('host edits match settings while a guest joins and both play the saved rules', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: host } = await open(t, { viewport: { width: 320, height: 660 } });
  const { page: guest } = await open(t);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  await host.goto(web.origin + '/?lang=es');
  await host.locator('#coast-create').click();
  const code = await host.locator('#coast-invite-code').textContent();
  await host.getByRole('button', { name: 'Editar reglas' }).click();
  const invitation = await host.locator('.ac-invite-line').boundingBox();
  const actions = await host.locator('.ac-lobby-actions').boundingBox();
  const form = await host.locator('#coast-settings').boundingBox();
  assert.ok(invitation.y + invitation.height <= actions.y);
  assert.ok(actions.y + actions.height <= form.y);
  const field = name => host.locator('#coast-settings [name="' + name + '"]');
  assert.equal(await field('mode').inputValue(), 'conquest');
  await field('mode').selectOption('classic');
  assert.equal(await field('mode').inputValue(), 'classic');
  await field('turnSeconds').fill('5');
  await host.locator('#coast-save').click();
  assert.equal(await field('turnSeconds').evaluate(el => el.validity.rangeUnderflow), true);
  await host.getByRole('button', { name: 'Restablecer valores' }).click();
  assert.equal(await field('turnSeconds').inputValue(), '90');
  assert.equal(await field('mode').inputValue(), 'conquest');
  await field('mode').selectOption('classic');
  for (const [name, value] of Object.entries({ maxPlayers: 2, turnSeconds: 120, victoryPoints: 8, discardLimit: 9, seed: 0 })) {
    await field(name).fill(String(value));
  }
  await field('playerTrades').uncheck();
  assert.ok(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await guest.goto(web.origin + '/?lang=en');
  await guest.locator('#coast-join-code').fill(code);
  await guest.locator('#coast-join-submit').click();
  await host.locator('#coast-crew-title').filter({ hasText: '2 / 4' }).waitFor();
  assert.ok(await host.locator('#coast-start').isDisabled());
  assert.equal(await field('seed').inputValue(), '0');
  await host.locator('#coast-save').click();
  await guest.locator('#coast-crew-title').filter({ hasText: '2 / 2' }).waitFor();
  assert.equal(await guest.locator('.ac-lobby-seats li').count(), 2);
  assert.equal(await guest.locator('#coast-edit, #coast-settings').count(), 0);
  assert.deepEqual(await guest.locator('.ac-settings dd').allTextContents(), ['Classic', '2', '120 s', '8', '9', '0', 'Off']);
  await host.reload();
  await host.locator('#coast-start').waitFor();
  assert.ok(await host.locator('#coast-invite').isDisabled());
  await host.locator('#coast-start').click();
  for (const page of [host, guest]) {
    await page.locator('.ac-seat-score').first().waitFor();
    assert.match(await page.locator('.ac-seat-score').first().textContent(), /\/ 8/);
    assert.ok(Number(await page.locator('#coast-turn-clock [role="progressbar"]').getAttribute('aria-valuenow')) > 85);
    if (page === host) {
      await page.getByRole('button', { name: 'Menú de la partida' }).click();
      await page.getByRole('menuitem', { name: 'Reglas' }).click();
    } else await page.locator('[data-ui="rules"]').click();
    const rules = await page.getByRole('dialog').innerText();
    assert.match(rules, /2:00/);
    assert.match(rules, /over 9|más de 9/);
    assert.match(rules, /8 points|8 puntos/);
    assert.match(rules, /Player trades are off|El comercio entre jugadores está desactivado/);
  }
});

test('without the room API the home page waits for a connection instead of dealing an island', async t => {
  // Close the polling browser before waiting for the static listener to drain.
  const { page } = await open(t);
  const web = await staticFiles.serveStatic({ '/': webRoot });
  t.after(() => web.close());
  await page.goto(web.origin + '/?lang=es');
  await page.getByText('No se pudo conectar con el servidor de salas. Reintentando…').waitFor();
  assert.ok(await page.locator('#coast-create').isDisabled());
  assert.equal(await page.locator('#coast-map').count(), 0);
});

test('a room link joins once with the saved nickname without confirmation', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { page: host } = await open(t);
  const { page: guest } = await open(t, { locale: 'en-US' });
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  await host.goto(web.origin + '/online?lang=es');
  await host.locator('#coast-create').click();
  const code = await host.locator('#coast-invite-code').textContent();
  const link = web.origin + '/online/' + code;
  await guest.addInitScript(() => localStorage.setItem('riskon.coast.v1.nickname', 'Mar'));
  const joins = [];
  guest.on('request', req => {
    if (req.method() === 'POST' && req.url() === web.origin + api) joins.push(req.postDataJSON());
  });
  const response = await guest.goto(link + '?lang=es');
  assert.equal(response.status(), 200);
  assert.equal(response.headers()['cache-control'], 'no-store');
  assert.equal(response.headers()['referrer-policy'], 'no-referrer');
  await guest.getByRole('heading', { name: 'Sala de espera' }).waitFor();
  assert.equal(guest.url(), web.origin + '/online?lang=es');
  await chooseLanguage(guest, 'en');
  await guest.getByRole('heading', { name: 'Private lobby' }).waitFor();
  assert.deepEqual(joins, [{ type: 'join', invite: code, nickname: 'Mar' }]);
  await host.getByText('Mar', { exact: true }).waitFor();
  await guest.reload();
  await guest.getByText('Mar', { exact: true }).waitFor();
  await guest.goto(link);
  await guest.getByText('Mar', { exact: true }).waitFor();
  assert.equal(joins.length, 1);
  assert.equal((await guest.request.get(link + '/extra')).status(), 404);
  assert.equal((await guest.request.get(link.slice(0, -1))).status(), 404);
});

test('an unavailable room link allows manual entry without retrying the link', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { page: host } = await open(t);
  const { page: guest } = await open(t);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  await host.goto(web.origin + '/online');
  await host.locator('#coast-create').click();
  const code = await host.locator('#coast-invite-code').textContent();
  const invalid = 'x'.repeat(24);
  const joins = [];
  guest.on('request', req => {
    if (req.method() === 'POST' && req.url() === web.origin + api) joins.push(req.postDataJSON());
  });
  await guest.goto(web.origin + '/online/' + invalid + '?lang=en');
  const field = guest.getByLabel('Invitation code');
  await guest.locator('#coast-join-code[aria-invalid="true"]').waitFor();
  assert.equal(await field.inputValue(), invalid);
  await Promise.all([
    guest.waitForResponse(res => res.url() === web.origin + api && res.request().method() === 'GET'),
    guest.evaluate(() => window.dispatchEvent(new Event('online'))),
  ]);
  await field.fill(code);
  await guest.getByRole('button', { name: 'Join room' }).click();
  await guest.getByRole('heading', { name: 'Private lobby' }).waitFor();
  assert.deepEqual(joins, [{ type: 'join', invite: invalid }, { type: 'join', invite: code }]);
});

test('the host can copy a room link separately from the code', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { page } = await open(t, { viewport: { width: 320, height: 568 } });
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail });
  t.after(() => web.close());
  await page.goto(web.origin + '/?lang=es');
  await page.locator('#coast-create').click();
  const code = await page.locator('#coast-invite-code').textContent();
  await page.evaluate(() => {
    window.copies = [];
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: text => window.copies.push(text),
    } });
  });
  const copy = page.getByRole('button', { name: 'Copiar enlace' });
  await copy.click();
  await page.locator('#coast-copy').click();
  const link = web.origin + '/online/' + code;
  assert.deepEqual(await page.evaluate(() => window.copies), [link, code]);
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(); });
  await copy.click();
  await page.waitForFunction(url => window.getSelection().toString() === url, link);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('the online entry presents a labeled POST form without a local fallback', async t => {
  const web = await staticFiles.serveStatic({ '/': webRoot });
  const { page } = await open(t, { viewport: { width: 320, height: 700 } });
  t.after(() => web.close());
  // Serve the same built HTML at both paths and stub only the anonymous read.
  await page.route(url => url.pathname === '/online', async route => {
    await route.fulfill({ response: await route.fetch({ url: web.origin + '/' }) });
  });
  await page.route(url => url.pathname === api, route => route.fulfill({ json: { room: null } }));
  await page.goto(web.origin + '/online?lang=es');
  const title = page.getByRole('heading', { name: 'Sala privada', exact: true });
  assert.ok((await title.boundingBox()).height <= 1, 'The entry title is for screen readers only');
  const join = page.getByRole('form', { name: 'O únete con un código', exact: true });
  assert.equal(await join.count(), 1);
  assert.equal(await join.getAttribute('method'), 'post');
  assert.equal(await join.getByLabel('Código de invitación').isVisible(), true);
  assert.doesNotMatch(await join.innerText(), /Código de invitación/i);
  assert.doesNotMatch(await page.locator('main').innerText(), /MESA EN LÍNEA|Invitar a amigos|Abre una mesa|Solo por invitación/i);
  await page.setViewportSize({ width: 1024, height: 800 });
  const card = page.locator('main [data-slot="card"]');
  assert.equal(await card.count(), 1);
  const nickname = await card.getByLabel('Apodo').boundingBox();
  const create = await card.getByRole('button', { name: 'Crear sala privada' }).boundingBox();
  const rule = await card.locator('[data-slot="separator"][data-orientation="horizontal"]').boundingBox();
  assert.ok(rule.height > 0 && rule.width === create.width);
  assert.ok(nickname.y + nickname.height < rule.y && rule.y + rule.height < create.y);
  assert.ok(create.y + create.height < (await join.boundingBox()).y);
  await page.setViewportSize({ width: 320, height: 700 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.getByRole('link', { name: 'Partida local' }).count(), 0);
  await chooseLanguage(page, 'en');
  const englishJoin = page.getByRole('form', { name: 'Or join with a code', exact: true });
  assert.ok(await englishJoin.getByLabel('Invitation code').isVisible());
  assert.doesNotMatch(await englishJoin.innerText(), /Invitation code/i);
});

test('join requires a complete invitation and stays disabled after a rejected code until edited', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page } = await open(t);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  const attempts = [];
  page.on('request', request => {
    if (request.method() === 'POST') attempts.push(request.postDataJSON());
  });
  await page.goto(web.origin + '/online?lang=es');
  const code = page.getByLabel('Código de invitación');
  const join = page.getByRole('button', { name: 'Unirse a la sala' });
  await page.waitForFunction(() => document.querySelector('#coast-create')?.disabled === false);
  for (const value of ['', 'a'.repeat(23), 'a'.repeat(25), 'a'.repeat(23) + '!']) {
    await code.fill(value);
    assert.ok(await join.isDisabled(), value || 'empty invitation');
    await code.press('Enter');
  }
  assert.deepEqual(attempts, []);
  const invite = 'a'.repeat(22) + '-_';
  await code.fill(invite);
  assert.ok(await join.isEnabled());
  await join.click();
  const rejection = notifications(page).filter({ hasText: 'El código no está disponible o la sala está llena.' });
  await rejection.waitFor();
  assert.equal(await rejection.getAttribute('data-type'), 'error');
  assert.equal(await code.getAttribute('aria-invalid'), 'true');
  assert.match(await code.getAttribute('aria-description'), /El código no está disponible/);
  assert.deepEqual(attempts, [{ type: 'join', invite }]);
  assert.ok(await join.isDisabled());
  await code.fill('b'.repeat(24));
  assert.ok(await join.isEnabled());
  await rejection.waitFor({ state: 'detached' });
  assert.equal(await code.getAttribute('aria-description'), null);
  await code.clear();
  assert.ok(await join.isDisabled());
});

test('only the viewer’s own coastal buildings light up their piers, regardless of turn', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  const game = createOnlineMatch({ players: 2, seed: 'COBRE-27' });
  // Opposite ends of two different ports on this island.
  const sites = [16, 45];
  for (const seat of [0, 1]) {
    const { page } = await open(t);
    const match = game.view(seat);
    match.state.buildings[sites[0]] = { owner: 0, kind: 'settlement' };
    match.state.buildings[sites[1]] = { owner: 1, kind: 'city' };
    const room = { id: 'test', revision: 1, status: 'match', seat, playerCount: 2, nicknames: ['Mar', 'Sol'], match };
    await page.route(url => url.pathname === api, route => route.fulfill({ json: { room, csrf: 'test' } }));
    await page.goto(web.origin + '/online?lang=en');
    await page.locator('.coast-chart .port').first().waitFor();
    assert.equal(await page.locator('#amber-coast').getAttribute('data-actor'), '0');
    const piers = await page.locator('[data-pier-site]').evaluateAll(nodes => nodes.map(n => ({
      site: Number(n.dataset.pierSite), opacity: Number(getComputedStyle(n).opacity),
    })));
    assert.equal(piers.length, 18);
    assert.deepEqual(piers.filter(p => p.opacity === 1).map(p => p.site), [sites[seat]]);
    assert.ok(piers.every(p => p.opacity > 0), 'dimmed piers still show potential access');
  }
});

test('the trade partner list routes bank and port exchanges to the matching legal move', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { generateIsland } = await import('../prototype/coast-map.mjs');
  const { page } = await open(t);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  const match = createOnlineMatch({ players: 2, seed: 'COBRE-27' }).view(0);
  const board = generateIsland(match.seed);
  const room = { id: 'test', revision: 1, status: 'match', seat: 0, playerCount: 2, nicknames: ['Mar', 'Sol'], match };
  match.state.phase = 'main';
  const hand = match.state.players[0].resources;
  Object.assign(hand, { wood: 0, brick: 1, sheep: 1, wheat: 1, ore: 2 });
  const wood = { type: 'bank', give: 'wood', get: 'ore' };
  const brick = { type: 'bank', give: 'brick', get: 'wheat' };
  match.legal = [{ type: 'end' }, { type: 'offer', give: { brick: 1 }, get: { ore: 1 } }];
  const moves = [];
  await page.route(url => url.pathname === api, route => {
    if (route.request().method() === 'POST') moves.push(route.request().postDataJSON().action);
    return route.fulfill({ json: { room, csrf: 'test' } });
  });
  function ownPort(resource) {
    const port = board.ports.find(p => p.resource === resource);
    match.state.buildings[board.edges[port.edge].a] = { owner: 0, type: 'settlement' };
  }
  await t.test('a short hand can inspect the bank and owned port without sending an invalid move', async () => {
    await page.setViewportSize({ width: 320, height: 740 });
    for (const destination of ['Banco (4:1)', 'Madera (2:1)']) {
      if (destination === 'Madera (2:1)') ownPort('wood');
      await page.goto(web.origin + '/online?lang=es');
      await page.getByRole('button', { name: 'Comerciar', exact: true }).click();
      const dialog = page.getByRole('dialog');
      const button = name => dialog.getByRole('button', { name, exact: true });
      assert.equal(await button(destination).count(), 1);
      await button(destination).click();
      assert.match(await dialog.innerText(), destination.startsWith('Banco') ? /4 cartas del mismo recurso/ : /2 de Madera/);
      assert.equal(await dialog.locator('.ac-trade-add:enabled').count(), 0);
      assert.ok(await button('Cambiar').isDisabled());
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
      await button('Toda la mesa').click();
      assert.ok(await button('Dar Ladrillo').isEnabled());
      assert.ok(await button('Enviar oferta').isDisabled());
    }
    assert.deepEqual(moves, []);
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  Object.assign(hand, { wood: 2, brick: 4, sheep: 0, wheat: 0, ore: 0 });
  match.legal.push(wood, brick);
  ownPort('wood');
  for (const [destination, give, get, expected] of [
    ['Bank (4:1)', '4 Brick', '1 Grain', brick],
    ['Port (3:1)', '3 Brick', '1 Grain', brick],
    ['Timber (2:1)', '2 Timber', '1 Ore', wood],
  ]) {
    if (destination === 'Port (3:1)') ownPort(null);
    await page.goto(web.origin + '/online?lang=en');
    await page.getByRole('button', { name: 'Trade', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const button = name => dialog.getByRole('button', { name, exact: true });
    assert.equal(await button('All players').getAttribute('aria-pressed'), 'true');
    assert.equal(await button('Bank (4:1)').count(), Number(destination === 'Bank (4:1)'));
    assert.equal(await button('Port (3:1)').count(), Number(destination !== 'Bank (4:1)'));
    assert.equal(await dialog.locator('#coast-partner button:disabled').count(), 0);
    assert.equal(await dialog.locator('#coast-partner .ac-resource .ac-icon').count(), 3);
    assert.equal(await button('All players').innerText(), '');
    assert.equal(await button('Timber (2:1)').innerText(), '2X1');
    const sprite = el => {
      const style = getComputedStyle(el);
      return [style.backgroundImage, style.backgroundPosition];
    };
    const [inventory, timber] = await page.locator('#coast-hand .ac-wood .ac-icon').evaluate(sprite);
    const [image, position] = await button(destination).locator('.ac-icon').evaluate(sprite);
    if (expected === wood) {
      assert.ok(image === inventory);
      assert.equal(position, timber);
    } else {
      const bank = destination === 'Bank (4:1)';
      assert.equal(await button(destination).innerText(), bank ? '4X1' : '3X1');
      assert.ok(image !== 'none' && image !== inventory);
      assert.equal(parseFloat(position), bank ? 0 : 100);
    }
    await button(destination).click();
    assert.equal(await button(destination).getAttribute('aria-pressed'), 'true');
    assert.ok(await button('Make exchange').isDisabled());
    assert.equal(await dialog.getByRole('group', { name: 'You give' }).locator('button:enabled').count(), 1);
    await button('Give ' + give).click();
    assert.equal(await dialog.getByRole('group', { name: 'You receive' }).locator('button:enabled').count(), 1);
    await button('Receive ' + get).click();
    await page.getByRole('button', { name: 'Make exchange' }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.deepEqual(moves.at(-1), expected);
  }
  assert.equal(moves.length, 3);
  ownPort('brick');
  match.legal = [{ type:'end' }, wood, brick];
  await page.setViewportSize({ width:320, height:740 });
  await page.goto(web.origin + '/online?lang=es');
  await page.getByRole('button', { name: 'Comerciar', exact: true }).click();
  const partners = page.getByRole('group', { name: 'Negociar con' });
  assert.deepEqual(await partners.locator('button').evaluateAll(buttons => buttons.map(b => b.ariaLabel).sort()),
    ['Ladrillo (2:1)', 'Madera (2:1)', 'Puerto (3:1)']);
  assert.ok(await partners.evaluate(el => el.scrollWidth <= el.clientWidth));
  await partners.getByRole('button', { name: 'Puerto (3:1)' }).click();
  assert.match(await page.getByRole('dialog').innerText(), /3 cartas del mismo recurso/);
  assert.ok(await page.getByRole('button', { name: 'Cambiar', exact:true }).isDisabled());
  await partners.getByRole('button', { name: 'Madera (2:1)' }).click();
  await page.getByRole('button', { name: 'Dar 2 Madera' }).click();
  await partners.getByRole('button', { name: 'Ladrillo (2:1)' }).click();
  assert.equal(await page.getByRole('button', { name: 'Dar 2 Madera' }).isEnabled(), false);
  assert.equal(await page.getByRole('button', { name: 'Dar 2 Ladrillo' }).isEnabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Cambiar', exact:true }).isEnabled(), false);
});

test('private rooms remember the last accepted nickname and forget a blank one', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  const { page } = await open(t);
  await page.goto(web.origin + '/online?lang=es');
  const nickname = page.getByLabel('Apodo');
  assert.equal(await nickname.inputValue(), '');
  for (const [entered, expected] of [['  Mar  ', 'Mar'], ['Sol', 'Sol'], ['', '']]) {
    await nickname.fill(entered);
    await page.getByRole('button', { name: 'Crear sala privada' }).click();
    await page.getByRole('button', { name: 'Cerrar sala' }).click();
    assert.equal(await nickname.inputValue(), expected);
    await page.reload();
    assert.equal(await nickname.inputValue(), expected);
  }
});

test('both players see their nicknames as text in the lobby and after a match reload', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: host } = await open(t);
  const { page: guest } = await open(t, { viewport: { width: 320, height: 760 } });
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  const names = ['Mar <b>&</b>', 'W'.repeat(20)];
  await host.goto(web.origin + '/online?lang=es');
  await host.getByLabel('Apodo').fill(names[0]);
  await chooseLanguage(host, 'en');
  assert.equal(await host.getByLabel('Nickname').inputValue(), names[0]);
  await host.getByRole('button', { name: 'Create private room' }).click();
  await guest.goto(web.origin + '/online?lang=es');
  assert.equal(await guest.getByLabel('Apodo').inputValue(), '');
  await guest.getByLabel('Apodo').fill(names[1]);
  await guest.getByLabel('Código de invitación').fill(await host.locator('#coast-copy').textContent());
  await guest.getByRole('button', { name: 'Unirse a la sala' }).click();
  for (const [page, own, other] of [[guest, names[1], names[0]], [host, names[0], names[1]]]) {
    for (const name of names) await page.getByText(name, { exact: true }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.evaluate(() => localStorage.getItem('riskon.coast.v1.nickname')), own);
    assert.ok(await page.evaluate(other => !JSON.stringify(localStorage).includes(other), other));
    assert.ok(await page.evaluate(names => names.every(name =>
      ![location.href, JSON.stringify(sessionStorage)].some(s => s.includes(name))), names));
  }
  await host.getByRole('button', { name: 'Start match' }).click();
  await guest.locator('#coast-seats').waitFor();
  await guest.reload();
  for (const page of [host, guest]) {
    await page.locator('#coast-seats strong').first().waitFor();
    assert.deepEqual(await page.locator('#coast-seats strong').allTextContents(), names);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  assert.equal(await guest.locator('#coast-seats [aria-current=true] strong').textContent(), names[0]);
  assert.equal(await host.locator('.ac-players h2').textContent(), 'Place a settlement');
  assert.equal(await guest.locator('.ac-players h2').textContent(), 'Turno de ' + names[0]);
  assert.equal(await guest.locator('#coast-command').isVisible(), false);
  await host.locator('#coast-map [data-kind=vertex]').first().click();
  assert.equal(await guest.locator('#coast-log li b').first().textContent(), names[0]);
  await host.locator('#coast-map [data-kind=edge]').first().click();
  await guest.getByRole('heading', { name: 'Ubica un poblado', exact: true }).waitFor();
  await host.setViewportSize({ width: 320, height: 760 });
  assert.equal(await host.locator('.ac-players h2').textContent(), names[1] + "’s turn");
  assert.ok(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('room creation shows busy feedback on its action without moving the lobby', async t => {
  const web = await staticFiles.serveStatic({ '/': webRoot });
  const { page } = await open(t, { viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' });
  t.after(() => web.close());
  await page.route(url => url.pathname === '/online', async route => {
    await route.fulfill({ response: await route.fetch({ url: web.origin + '/' }) });
  });
  await page.route(url => url.pathname === api, async route => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: { room: null } });
    await new Promise(resolve => setTimeout(resolve, 500));
    await route.fulfill({ json: { room: null } });
  });
  await page.goto(web.origin + '/online?lang=en');
  const create = page.getByRole('button', { name: 'Create private room' });
  await create.waitFor();
  await page.waitForFunction(() => document.querySelector('#coast-create')?.disabled === false);
  const before = await create.boundingBox();
  await create.click();
  await page.waitForFunction(() => document.querySelector('#coast-create')?.disabled === true);
  assert.equal(await page.locator('#coast-create').getAttribute('aria-busy'), 'true');
  assert.equal(await notifications(page).count(), 0);
  const during = await page.locator('#coast-create').boundingBox();
  assert.deepEqual(during, before);
  await page.waitForFunction(() => document.querySelector('#coast-create')?.disabled === false);
  assert.equal(await page.locator('#coast-create').getAttribute('aria-busy'), 'false');
});

test('closing the last tab allows a brief reconnect, then clears the lobby', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { page, context } = await open(t);
  let now = Date.now();
  const web = await startPrivateRoomServer({ webRoot, matchFactory: assert.fail, now: () => now });
  t.after(() => web.close());
  const url = web.origin + '/online?lang=en';
  await page.goto(url);
  await page.locator('#coast-create').click();
  await page.locator('#coast-copy').waitFor();
  // A background tab that can still reach the server is not disconnected.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  now += 20_000;
  const heartbeat = await page.waitForResponse(response =>
    response.url().endsWith(api) && response.request().method() === 'GET', { timeout: 15_000 });
  assert.ok((await heartbeat.json()).room);
  await page.close();
  now += 29_999;
  const resumed = await context.newPage();
  await resumed.goto(url);
  await resumed.locator('#coast-start').waitFor({ timeout: 5000 });
  await resumed.close();
  now += 30_000;
  const expired = await context.newPage();
  await expired.goto(url);
  await expired.locator('#coast-create:enabled').waitFor({ timeout: 5000 });
  assert.equal(await expired.locator('#coast-start').count(), 0);
});

test('the room code has one localized instruction and counts down from issuance to expiry', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  let now = Date.now();
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch, now: () => now });
  t.after(() => web.close());
  const { page } = await open(t);
  await page.clock.setFixedTime(now);
  await page.goto(web.origin + '/online?lang=es');
  await page.getByRole('button', { name: 'Crear sala privada' }).click();
  await page.getByRole('heading', { name: 'Sala de espera' }).waitFor();
  assert.equal(await page.getByText('Código de sala. Clic para copiar.', { exact: true }).count(), 1);
  assert.doesNotMatch(await page.locator('main').innerText(), /Comparte|Copiar código|Generar invitación/);
  const copy = page.locator('#coast-copy');
  const original = await copy.textContent();
  assert.match(original, /^[A-Za-z0-9_-]{24}$/);
  const bar = page.getByRole('progressbar');
  assert.equal(await bar.getAttribute('aria-valuenow'), '100');
  assert.equal(await bar.getAttribute('data-slot'), 'progress');
  await page.clock.setFixedTime(now + 7.5 * 60_000);
  await page.waitForFunction(() => document.querySelector('[role=progressbar]')?.ariaValueNow === '50');
  await chooseLanguage(page, 'en');
  assert.equal(await page.getByText('Room code. Click to copy.', { exact: true }).count(), 1);
  assert.doesNotMatch(await page.locator('main').innerText(), /Share the same code|Share this code|Copy code/);
  assert.equal(await copy.textContent(), original);
  assert.equal(await bar.getAttribute('aria-valuenow'), '50');
  assert.ok(await bar.evaluate(el => {
    const track = el.getBoundingClientRect();
    const fill = el.querySelector('[data-slot="progress-indicator"]').getBoundingClientRect();
    return track.height > 0 && Math.abs(fill.right - track.left - track.width / 2) < 1;
  }));
  for (let i = 0; i < 45; i++) {
    now += 20_000;
    assert.ok((await (await page.request.get(web.origin + api)).json()).room);
  }
  await page.waitForFunction(() => document.querySelector('[role=progressbar]')?.ariaValueNow === '0');
  assert.equal(await copy.count(), 0);
  await page.getByRole('button', { name: 'Regenerate code' }).click();
  assert.notEqual(await copy.textContent(), original);
  assert.equal(await bar.getAttribute('aria-valuenow'), '100');
});

test('copying an invitation briefly shows a check only on success without moving the lobby', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  const { page } = await open(t, { viewport: { width: 320, height: 760 } });
  await page.goto(web.origin + '/online?lang=es');
  await page.getByRole('button', { name: 'Crear sala privada' }).click();
  const copy = page.getByRole('button', { name: /^[A-Za-z0-9_-]{24}$/ });
  await copy.scrollIntoViewIfNeeded();
  await page.evaluate(async () => {
    await document.fonts.ready;
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(code) {
        if (window.denyCopy) throw new Error('Clipboard blocked');
        if (!window.copiedCode) await new Promise(resolve => { window.confirmCopy = resolve; });
        window.copiedCode = code;
      },
    } });
  });
  const code = await copy.textContent();
  const status = notifications(page);
  const check = copy.locator('svg.lucide-check');
  const before = await copy.boundingBox();
  await copy.click();
  assert.equal(await check.isVisible(), false);
  await page.evaluate(() => window.confirmCopy());
  assert.equal(await page.evaluate(() => window.copiedCode), code);
  assert.equal(await check.isVisible(), true);
  assert.equal(await check.getAttribute('aria-hidden'), 'true');
  assert.deepEqual(await copy.boundingBox(), before);
  assert.equal(await status.count(), 0);
  await check.waitFor({ state: 'hidden', timeout: 3000 });
  assert.equal(await copy.locator('span').evaluate(el => getComputedStyle(el).opacity), '1');
  assert.deepEqual(await copy.boundingBox(), before);

  await copy.click();
  assert.equal(await check.isVisible(), true);
  await page.evaluate(() => { window.denyCopy = true; });
  await copy.click();
  assert.equal(await check.isVisible(), false);
  const hint = status.filter({ hasText: /código seleccionado/ });
  await hint.waitFor();
  assert.equal(await page.evaluate(() => getSelection().toString()), code);
  assert.deepEqual(await copy.boundingBox(), before);
  // The lobby keeps polling. An unchanged error must still expire and stay gone.
  await hint.waitFor({ state: 'detached', timeout: 11000 });
  await page.waitForResponse(response => response.url().endsWith(api));
  assert.equal(await status.count(), 0);
  await copy.click();
  await hint.waitFor();
  await page.evaluate(() => { window.denyCopy = false; });
  await copy.click();
  assert.equal(await check.isVisible(), true);
  await hint.waitFor({ state: 'detached' });
  assert.deepEqual(await copy.boundingBox(), before);
});

test('guest lobby actions', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: host } = await open(t);
  const { page: guest } = await open(t, { viewport: { width: 320, height: 760 } });
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  await host.goto(web.origin + '/online?lang=es');
  await host.getByRole('button', { name: 'Crear sala privada' }).click();
  await guest.goto(web.origin + '/online?lang=es');
  await guest.getByLabel('Código de invitación').fill(await host.locator('#coast-copy').textContent());
  await guest.getByRole('button', { name: 'Unirse a la sala' }).click();
  const leave = guest.getByRole('button', { name: 'Salir de la sala' });
  await leave.waitFor();

  await t.test('leaving is a secondary button, not underlined text', async () => {
    assert.equal(await leave.getAttribute('data-variant'), 'secondary');
    assert.equal(await leave.evaluate(el => getComputedStyle(el).textDecorationLine), 'none');
  });

  await t.test('reloading restores the seat without a permanent reminder', async () => {
    await guest.reload();
    await leave.waitFor();
    assert.doesNotMatch(await guest.locator('main').innerText(), /Puedes recargar esta página/);
    await chooseLanguage(guest, 'en');
    await guest.getByRole('button', { name: 'Leave room' }).waitFor();
    assert.doesNotMatch(await guest.locator('main').innerText(), /You can reload this page/);
  });

  await host.getByRole('heading', { name: /2 \/ 4/ }).waitFor();
  await guest.getByRole('button', { name: /Salir de la sala|Leave room/ }).click();
  await host.getByRole('heading', { name: /1 \/ 4/ }).waitFor();
});

test('the host shares one room code with three independent browser profiles', { timeout: 60000 }, async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: host } = await open(t, { viewport: { width: 320, height: 760 } });
  const guests = await Promise.all([open(t), open(t), open(t)]);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  await host.goto(web.origin + '/online?lang=es');
  await host.getByRole('button', { name: 'Crear sala privada' }).click();
  const field = host.locator('#coast-copy');
  const firstCode = await field.textContent();
  await host.getByRole('button', { name: 'Regenerar código' }).click();
  await host.waitForFunction(previous => document.querySelector('#coast-copy')?.textContent !== previous, firstCode);
  const code = await field.textContent();
  assert.notEqual(code, firstCode);
  await Promise.all(guests.map(async ({ page }) => {
    await page.goto(web.origin + '/online?lang=en');
    await page.getByLabel('Invitation code').fill(code);
    await page.getByRole('button', { name: 'Join room' }).click();
    await page.getByRole('heading', { name: 'Private lobby' }).waitFor();
    assert.equal(await page.locator('#coast-copy, [role=progressbar]').count(), 0);
    assert.equal(await page.locator('#coast-start').count(), 0);
  }));
  await host.getByRole('heading', { name: /4 \/ 4/ }).waitFor();
  assert.equal(await field.textContent(), code);
  assert.equal(await host.locator('#coast-invite').isDisabled(), true);
  assert.equal(await host.locator('#coast-start').isEnabled(), true);
  assert.ok(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await host.getByRole('button', { name: 'Iniciar partida' }).click();
  await Promise.all([host, ...guests.map(({ page }) => page)].map(page =>
    page.locator('#amber-coast[data-room-revision]').waitFor()));
});

test('two isolated browsers join privately, play setup and a turn, and resume after a disconnect', { timeout: 60000 }, async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const web = await startPrivateRoomServer({ webRoot, matchFactory: ({ players }) =>
    createOnlineMatch({ players, seed: 'PRIVATE-ROOM-BROWSER', random: () => 0 }) });
  const { page: host } = await open(t, { viewport: { width: 320, height: 760 } });
  const { page: guest, context: guestContext } = await open(t);
  t.after(() => web.close());
  await host.goto(web.origin + '/?lang=es');
  await host.locator('#coast-create').waitFor();
  assert.ok(await host.evaluate(async () =>
    (await document.fonts.load('600 16px "Space Grotesk Variable"')).length > 0));
  await guest.goto(web.origin + '/online?lang=en');
  await host.getByRole('button', { name: 'Crear sala privada' }).click();
  await host.getByRole('heading', { name: 'Sala de espera' }).waitFor();
  assert.doesNotMatch(await host.locator('main').innerText(), /MESA EN LÍNEA|Solo por invitación/i);
  const close = host.getByRole('button', { name: 'Cerrar sala' });
  assert.equal(await close.evaluate(el => getComputedStyle(el).textDecorationLine), 'none');
  assert.equal(await close.getAttribute('data-variant'), 'secondary');
  for (const width of [1024, 320]) {
    await host.setViewportSize({ width, height: 760 });
    // The breakpoint transitions button padding and flex-shrink. Measure one settled layout.
    await host.locator('.ac-lobby-actions').evaluate(row =>
      Promise.all(row.getAnimations({ subtree: true }).map(animation => animation.finished)));
    const invite = await host.getByRole('button', { name: 'Regenerar código' }).boundingBox();
    const start = await host.getByRole('button', { name: 'Iniciar partida' }).boundingBox();
    const end = await close.boundingBox();
    const seats = await host.getByRole('list').boundingBox();
    const rules = await host.locator('.ac-settings').boundingBox();
    assert.ok(end.y + end.height <= rules.y);
    assert.equal(invite.y, start.y);
    assert.equal(start.y, end.y);
    assert.equal(invite.height, end.height);
    assert.ok(invite.x + invite.width < start.x && start.x + start.width < end.x);
    assert.equal(end.x + end.width, seats.x + seats.width);
    assert.ok(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('main button')].every(el => el.scrollWidth <= el.clientWidth)));
  }
  const code = await host.locator('#coast-copy').textContent();
  assert.match(code, /^[A-Za-z0-9_-]{24}$/);
  await guest.getByLabel('Invitation code').fill(code);
  await guest.getByRole('button', { name: 'Join room' }).click();
  await guest.getByRole('heading', { name: 'Private lobby' }).waitFor();
  assert.equal(await guest.getByRole('button', { name: 'Start match' }).count(), 0);
  assert.ok(!guest.url().includes(code) && !host.url().includes(code));
  assert.equal(await guest.evaluate(code => document.cookie === '' &&
    !JSON.stringify(localStorage).includes(code) && !JSON.stringify(sessionStorage).includes(code), code), true);
  const start = host.getByRole('button', { name: 'Iniciar partida' });
  await host.waitForFunction(() => !document.querySelector('#coast-start').disabled);
  const delayed = Promise.withResolvers();
  await host.route(url => url.pathname === api, route => {
    if (route.request().method() === 'POST') delayed.resolve(route);
    else return route.continue();
  });
  await start.scrollIntoViewIfNeeded();
  const startBox = await start.boundingBox();
  await start.click();
  const request = await delayed.promise;
  assert.equal(await start.isDisabled(), true);
  assert.equal(await start.getAttribute('aria-busy'), 'true');
  assert.deepEqual(await start.boundingBox(), startBox);
  assert.equal(await notifications(host).count(), 0);
  await request.continue();
  await host.unrouteAll();
  const board = '#amber-coast[data-room-revision]';
  await host.locator(board).waitFor();
  await guest.locator(board).waitFor();
  const seed = await host.locator(board).getAttribute('data-seed');
  assert.equal(await guest.locator(board).getAttribute('data-seed'), seed);
  const matchMenu = host.getByRole('button', { name: 'Menú de la partida' });
  await matchMenu.click();
  assert.equal(await host.getByRole('menu').getByRole('combobox', { name: 'Idioma' }).textContent(), 'Español');
  assert.ok(await host.getByRole('menuitem', { name: /Copiar semilla/ }).getByText(seed, { exact: true }).isVisible());
  await host.keyboard.press('Escape');
  assert.equal(await host.locator('#coast-island-menu, #coast-seed-input').count(), 0);
  assert.equal(await guest.locator('[data-ui="advance"]').count(), 0);

  const map = host.locator('#coast-map');
  const firstSite = map.locator('[data-kind=vertex]').first();
  await firstSite.scrollIntoViewIfNeeded();
  const mapBefore = await map.boundingBox();
  await host.route(url => url.pathname === api, route => route.request().method() === 'POST'
    ? route.fulfill({ status: 429, json: { error: 'rate_limited' } })
    : route.continue());
  await firstSite.click();
  await notifications(host).filter({ hasText: 'Demasiadas solicitudes' }).waitFor();
  assert.deepEqual(await map.boundingBox(), mapBefore);
  await host.unrouteAll();

  async function move(page, selector) {
    const revision = Number(await page.locator(board).getAttribute('data-room-revision'));
    await page.locator(selector).click();
    for (const peer of [host, guest]) await peer.waitForFunction(previous =>
      Number(document.querySelector('#amber-coast')?.dataset.roomRevision) > previous, revision);
  }
  for (const player of [host, guest, guest, host]) {
    for (const peer of [host, guest]) {
      const current = peer.locator('#coast-seats [aria-current=true]');
      assert.equal(await current.count(), 1);
      assert.ok(await current.evaluate((seat, index) => seat === seat.parentElement.children[index], player === host ? 0 : 1));
      assert.equal(await peer.locator('#coast-command').isVisible(), false);
      const map = peer.locator('#coast-map');
      const targets = await map.locator('.target-vertex').count();
      assert.equal(targets > 0, peer === player);
      assert.equal(await map.locator('.vertex-dot').count(), targets);
      assert.equal(await map.locator('.vertex-dot + .target-vertex').count(), targets);
    }
    assert.equal(await player.locator('.is-hinted, [data-ui=suggest]').count(), 0);
    await move(player, '#coast-map [data-kind=vertex] >> nth=0');
    assert.equal(await player.locator('#coast-map .vertex-dot').count(), 0);
    await move(player, '#coast-map [data-kind=edge] >> nth=0');
  }
  for (const peer of [host, guest]) {
    await peer.emulateMedia({ reducedMotion:'no-preference' });
    await peer.evaluate(() => {
      window.throws = 0;
      document.addEventListener('animationstart', event => {
        if (event.target.matches('.ac-die')) window.throws++;
      });
    });
  }
  await move(host, '#coast-command [data-ui="act"]');
  assert.equal(await notifications(host).count(), 0);
  assert.equal(await host.locator(board).getAttribute('data-phase'), 'main');
  await host.waitForFunction(() => window.throws === 2);
  assert.equal(await guest.evaluate(() => window.throws), 0);
  assert.equal(await guest.locator('#coast-seats li').first().getAttribute('aria-details'), 'coast-callout');
  assert.deepEqual(await guest.locator('#coast-result .ac-die').evaluateAll(dice =>
    dice.map(die => die.querySelectorAll('circle').length)), [1,1]);
  assert.equal(await guest.locator('#coast-command').isVisible(), false);
  await move(host, '#coast-command [data-ui="act"]');
  assert.equal(await guest.locator(board).getAttribute('data-actor'), '1');

  const revision = await guest.locator(board).getAttribute('data-room-revision');
  await guestContext.setOffline(true);
  await guest.locator('#coast-command .ac-controlset[inert]').waitFor();
  assert.equal(await notifications(guest).count(), 0);
  assert.equal(await guest.locator('#coast-command').getAttribute('aria-busy'), 'true');
  assert.equal(await guest.locator('#coast-command .ac-controlset').getAttribute('inert'), '');
  await guestContext.setOffline(false);
  await guest.reload();
  await guest.locator(board).waitFor();
  assert.equal(await guest.locator(board).getAttribute('data-room-revision'), revision);
  assert.equal(await guest.locator(board).getAttribute('data-seed'), seed);
  assert.equal(await guest.getByRole('button', { name: 'Roll dice' }).isEnabled(), true);

  await guest.getByRole('button', { name: 'Rules', exact: true }).click();
  await guest.getByRole('dialog').waitFor();
  await matchMenu.click();
  await host.getByRole('menuitem', { name: 'Salir de la sala', exact: true }).click();
  await host.getByRole('dialog').getByRole('button', { name: 'Salir y cerrar la sala' }).click();
  await notifications(guest).filter({ hasText: 'This room closed or expired' }).waitFor();
  assert.equal(await notifications(guest).count(), 1);
  assert.equal(await guest.locator(board).count(), 0);
  assert.equal(await guest.getByRole('dialog').count(), 0);
  await guest.getByRole('button', { name: 'Create private room' }).click({ trial: true });
  await chooseLanguage(guest, 'es');
  await notifications(guest).filter({ hasText: 'La sala se cerró o caducó.' }).waitFor();
  await notifications(guest).filter({ hasText: 'This room closed or expired' }).waitFor({ state: 'detached' });
  assert.equal(await notifications(guest).count(), 1);
});

test('private turn clock uses room progress, resyncs without a move and survives reload', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: host } = await open(t, { viewport: { width: 320, height: 760 } });
  const { page: guest } = await open(t);
  let now=Date.now();
  const web=await startPrivateRoomServer({ webRoot, matchFactory:createOnlineMatch, now:()=>now });
  t.after(()=>web.close());
  await host.goto(web.origin+'/online?lang=en');
  await host.getByRole('button',{name:'Create private room'}).click();
  const progress=await host.getByRole('progressbar').getAttribute('class');
  await guest.goto(web.origin+'/online?lang=es');
  await guest.getByLabel('Código de invitación').fill(await host.locator('#coast-copy').textContent());
  await guest.getByRole('button',{name:'Unirse a la sala'}).click();
  await host.getByRole('button',{name:'Start match'}).click();
  const bar=host.getByRole('progressbar',{name:'Turn time remaining'});
  assert.equal(await bar.getAttribute('class'),progress);
  await guest.getByRole('progressbar',{name:'Tiempo restante del turno'}).waitFor();
  now+=25_000;
  assert.ok((await (await host.request.get(web.origin + api)).json()).room);
  now+=20_000;
  await host.locator('#coast-turn-clock [aria-valuenow="50"]').waitFor();
  await guest.reload();
  await guest.locator('#coast-turn-clock [aria-valuenow="50"]').waitFor();
  now+=25_000;
  assert.ok((await (await guest.request.get(web.origin + api)).json()).room);
  now+=20_000;
  for(const page of [host,guest]) {
    await page.locator('#amber-coast[data-actor="1"]').waitFor();
    await page.locator('#coast-turn-clock [aria-valuenow="100"]').waitFor();
  }
});

test('private harvest flights reveal only your own grants and never replay on reload', async t => {
  const { startPrivateRoomServer }=await import('../server/private-room-server.mjs');
  const { createOnlineMatch }=await import('../server/coast-match.mjs');
  const {page:host,context:hc}=await open(t,{reducedMotion:'no-preference'});
  const {page:guest,context:gc}=await open(t,{reducedMotion:'no-preference'});
  const web=await startPrivateRoomServer({webRoot,matchFactory:({players})=>createOnlineMatch({players,seed:'harvest-projection',random:()=>0})});
  t.after(()=>web.close());
  for(const context of [hc,gc]) await context.addInitScript(()=>{
    window.harvestFlights=[];
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.matches?.('[data-harvest-tile]')) window.harvestFlights.push(node.dataset.harvestResource);
      }
    }).observe(document,{childList:true,subtree:true});
  });
  await host.goto(web.origin+'/online?lang=en');
  await host.getByRole('button',{name:'Create private room'}).click();
  await guest.goto(web.origin+'/online?lang=en');
  await guest.getByLabel('Invitation code').fill(await host.locator('#coast-copy').textContent());
  await guest.getByRole('button',{name:'Join room'}).click();
  await host.getByRole('button',{name:'Start match'}).click();
  await guest.locator('#amber-coast').waitFor();
  async function move(page,kind) {
    const revision=Number(await page.locator('#amber-coast').getAttribute('data-room-revision'));
    await page.locator('#coast-map [data-kind='+kind+']').first().dispatchEvent('keydown',{key:'Enter'});
    for(const peer of [host,guest]) await peer.waitForFunction(n=>
      Number(document.querySelector('#amber-coast')?.dataset.roomRevision)>n,revision);
  }
  await move(host,'vertex'); await move(host,'edge');
  await move(guest,'vertex'); await move(guest,'edge');
  await move(guest,'vertex');
  assert.equal(await host.evaluate(()=>window.harvestFlights.length),0);
  assert.ok(await guest.evaluate(()=>window.harvestFlights.length)>0);
  await guest.reload();
  await guest.locator('#amber-coast').waitFor();
  assert.equal(await guest.evaluate(()=>window.harvestFlights.length),0);
});

test('the host can leave individually in the lobby and in a match', { timeout: 45000 }, async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: creator } = await open(t);
  const { page: next } = await open(t);
  const { page: last } = await open(t);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  await creator.goto(web.origin + '/online?lang=en');
  await creator.locator('#coast-create').click();
  const code = await creator.locator('#coast-copy').textContent();
  for (const page of [next, last]) {
    await page.goto(web.origin + '/online?lang=es');
    await page.getByLabel('Código de invitación').fill(code);
    await page.getByRole('button', { name: 'Unirse a la sala' }).click();
    await page.getByRole('button', { name: 'Salir de la sala' }).waitFor();
  }
  await creator.getByRole('heading', { name: /At the table 3/ }).waitFor();
  await creator.getByRole('button', { name: 'Leave room' }).click();
  await creator.locator('#coast-create').waitFor();
  await next.locator('#coast-start:enabled').click();
  await last.locator('#coast-map').waitFor();
  for (const page of [next, last]) {
    await page.reload();
    await page.getByRole('button', { name: 'Salir de la sala', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Salir de la partida', exact: true }).click();
    await page.locator('#coast-create').waitFor();
  }
});

test('leave dialog keeps both actions on one row without clipping in either language', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: host } = await open(t, { reducedMotion: 'reduce' });
  const { page: guest } = await open(t, { reducedMotion: 'reduce' });
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  await host.goto(web.origin + '/online?lang=en');
  await host.locator('#coast-create').click();
  await guest.goto(web.origin + '/online?lang=es');
  await guest.getByLabel('Código de invitación').fill(await host.locator('#coast-copy').textContent());
  await guest.getByRole('button', { name: 'Unirse a la sala' }).click();
  await host.locator('#coast-start:enabled').click();

  for (const [page, leave, confirm, close] of [
    [host, 'Leave room', 'Leave and close room', 'Close'],
    [guest, 'Salir de la sala', 'Salir de la partida', 'Cerrar'],
  ]) {
    await page.locator('#coast-map').waitFor();
    await page.getByRole('button', { name: leave, exact: true }).click();
    const dialog = page.getByRole('dialog');
    const cancel = dialog.getByRole('button', { name: close, exact: true });
    await cancel.waitFor();
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 720 });
      const actions = await dialog.getByRole('button').evaluateAll(buttons => buttons.map(button => {
        const { top, bottom, left, right } = button.getBoundingClientRect();
        return { top, bottom, left, right, fits: button.scrollWidth <= button.clientWidth && button.scrollHeight <= button.clientHeight };
      }));
      const [first, second] = actions.slice(-2);
      if (page === host) assert.ok(actions[0].fits && actions[0].bottom <= first.top);
      assert.equal(first.top, second.top, leave + ' at ' + width);
      assert.equal(first.bottom, second.bottom);
      assert.ok(first.right - first.left > second.right - second.left);
      assert.ok(first.left >= 0 && first.right < second.left && second.right <= width);
      assert.ok(first.fits && second.fits);
    }
    assert.equal(await dialog.getByRole('button', { name: confirm }).getAttribute('data-variant'), 'destructive');
    assert.equal(await cancel.getAttribute('data-variant'), 'outline');
    await cancel.click();
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await page.locator('#coast-map').isVisible());
  }
  await guest.getByRole('button', { name: 'Menú de la partida' }).click();
  await guest.getByRole('menuitem', { name: 'Salir de la sala', exact: true }).click();
  await guest.getByRole('dialog').getByRole('button', { name: 'Salir de la partida' }).click();
  await guest.locator('#coast-create').waitFor();
  await host.reload();
  await host.locator('#coast-map').waitFor();
});

test('room sound effects play on membership and match transitions, not polls or reloads', async t => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  const { page: host } = await open(t);
  const { page: guest } = await open(t);
  const web = await startPrivateRoomServer({ webRoot, matchFactory: createOnlineMatch });
  t.after(() => web.close());
  await host.addInitScript(() => {
    window.sounds = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      sounds.push(this.buffer.duration);
      return start.apply(this,args);
    };
  });
  await host.goto(web.origin+'/online?lang=en');
  await host.locator('#coast-create').click();
  await guest.goto(web.origin+'/online?lang=en');
  await guest.getByLabel('Invitation code').fill(await host.locator('#coast-copy').textContent());
  await guest.getByRole('button',{name:'Join room'}).click();
  await host.locator('#coast-start:enabled').waitFor();
  await host.waitForResponse(response => response.url().endsWith(api) && response.request().method()==='GET');
  assert.deepEqual(await host.evaluate(()=>sounds), [.43,.43]);
  await host.locator('#coast-start').click();
  await host.locator('#amber-coast[data-phase]').waitFor();
  await host.locator('#coast-map [data-kind=vertex]').first().press('Enter');
  await host.locator('#amber-coast[data-phase=setup-road]').waitFor();
  assert.deepEqual(await host.evaluate(()=>sounds), [.43,.43,.8,.33]);
  await host.reload();
  await host.locator('#amber-coast[data-phase=setup-road]').waitFor();
  assert.deepEqual(await host.evaluate(()=>sounds), []);
  await host.getByRole('button',{name:'Leave room',exact:true}).click();
  await host.getByRole('button',{name:'Leave and close room'}).click();
  await host.locator('#coast-create').waitFor();
  assert.deepEqual(await host.evaluate(()=>sounds), [.43]);
});

test('lobby sound and language controls share the same visible shadcn outline', async t => {
  const web = await staticFiles.serveStatic({ '/': webRoot });
  t.after(() => web.close());
  const { page } = await open(t);
  await page.route(url => url.pathname === api, route => route.fulfill({ json: { room: null } }));
  await page.goto(web.origin + '/?lang=en');
  const sound = page.getByRole('button', { name: 'Sound settings' });
  const language = page.getByRole('combobox', { name: 'Language' });
  await sound.waitFor();
  assert.equal(await language.getAttribute('data-slot'), 'select-trigger');
  await page.evaluate(() => document.fonts.ready);
  const appearance = el => {
    const { backgroundColor, border, borderRadius, opacity } = getComputedStyle(el);
    const { y, height } = el.getBoundingClientRect();
    return { backgroundColor, border, borderRadius, opacity, y, height };
  };
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const select = await language.evaluate(appearance);
    assert.deepEqual(await sound.evaluate(appearance), select);
    assert.equal((await sound.boundingBox()).width, select.height);
    assert.equal(select.opacity, '1');
  }
});

test('sound controls appear in the private lobby and retain the shared preference', async t => {
  const web = await staticFiles.serveStatic({ '/': webRoot });
  const { page } = await open(t, { viewport: { width: 320, height: 700 } });
  t.after(() => web.close());
  await page.route(url => url.pathname === '/online', async route => {
    await route.fulfill({ response: await route.fetch({ url: web.origin + '/' }) });
  });
  await page.route(url => url.pathname === api, route => route.fulfill({ json: { room: null } }));
  await page.goto(web.origin + '/online?lang=en');
  await page.getByRole('button', { name: 'Sound settings' }).click();
  await page.getByRole('button', { name: 'Mute' }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await page.getByRole('button', { name: 'Sound settings' }).click();
  assert.ok(await page.getByRole('button', { name: 'Unmute' }).isVisible());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
