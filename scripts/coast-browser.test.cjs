const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium } = require('playwright-core');
const { serveStatic } = require('./serve-static.cjs');

let web, browser;
before(async () => {
  web = await serveStatic({ '/': resolve(process.env.COLON_WEB_ROOT || 'dist') });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await web?.close(); });

async function open(t, width=1280) {
  const page = await browser.newPage({ viewport: { width, height: 840 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.clock.install();
  await page.goto(web.origin + '/?lang=es&seed=COBRE-27');
  await page.locator('#amber-coast').waitFor();
  return page;
}

async function newIsland(page) {
  await page.getByRole('button', { name:/^(Isla|Island)$/ }).click();
  await page.getByRole('menuitem', { name:/^(Nueva isla|New island)$/ }).click();
  assert.ok(await page.getByRole('menu').isVisible());
  await page.keyboard.press('Escape');
}

test('the language dropdown shows the current language and changes it only on selection', async t => {
  const page = await open(t, 320);
  const picker = page.getByRole('combobox', { name: 'Idioma' });
  assert.deepEqual(await picker.locator('option').allTextContents(), ['English', 'Español']);
  assert.equal(await picker.inputValue(), 'es');
  await picker.click();
  assert.ok(await picker.evaluate(select => select.matches(':open')));
  await page.keyboard.press('Escape');
  assert.equal(await picker.inputValue(), 'es');
  await picker.press('Space');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  const translated = page.getByRole('combobox', { name: 'Language' });
  assert.equal(await translated.inputValue(), 'en');
  assert.ok(await translated.evaluate(select => select === document.activeElement));
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(new URL(page.url()).searchParams.get('lang'), 'en');
  assert.equal(await page.locator('#amber-coast').getAttribute('data-seed'), 'COBRE-27');
  await page.reload();
  assert.equal(await translated.inputValue(), 'en');
});

test('the chart fills the viewport behind the floating panels, including after a turn', async t => {
  const page = await open(t);
  assert.equal(await advanceTable(page, 'main'), 'main');
  for (const [width, height] of [[1280,840], [320,640], [740,360]]) {
    await page.setViewportSize({ width, height });
    for (const selector of ['.ac-mapwrap', '#coast-map', '#coast-map .coast-chart']) {
      assert.deepEqual(await page.locator(selector).boundingBox(), { x:0, y:0, width, height });
    }
    assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]), [width,height]);
    const panels = await page.locator('[data-widget]').all();
    assert.equal(panels.length, 5);
    assert.equal(await page.locator('[data-widget="actions"], .ac-command').count(), 0);
    for (const panel of panels) {
      const box = await panel.boundingBox();
      assert.ok(box && box.width && box.height && box.x >= 0 && box.y >= 0 &&
        box.x + box.width <= width && box.y + box.height <= height, await panel.getAttribute('data-widget'));
      await panel.locator('.ac-grip').click({ trial:true });
    }
  }
});

test('each grip moves just its own widget, stays on screen and resets with Home', async t => {
  const page = await open(t);
  assert.equal(await advanceTable(page, 'main'), 'main');
  const map = page.locator('#coast-map');
  const board = await map.boundingBox();
  const panels = await page.locator('[data-widget]').all();
  assert.equal(panels.length, 5);
  for (const panel of panels) {
    const grip = panel.locator('.ac-grip');
    const start = await panel.boundingBox();
    const handle = await grip.boundingBox();
    await page.mouse.move(handle.x + handle.width/2, handle.y + handle.height/2);
    await page.mouse.down();
    await page.mouse.move(0, 0, { steps:3 });
    const top = await panel.boundingBox();
    assert.deepEqual([top.x, top.y], [0, 0]);
    await page.mouse.move(1279, 839, { steps:3 });
    await page.mouse.up();
    const bottom = await panel.boundingBox();
    assert.deepEqual([bottom.x + bottom.width, bottom.y + bottom.height], [1280,840]);
    if (await panel.getAttribute('data-widget') === 'menu') {
      await panel.getByRole('button', {name:'Isla',exact:true}).click();
      const seed = await page.getByRole('menu').boundingBox();
      assert.ok(seed.x + seed.width <= 1280 && seed.y + seed.height <= 840);
      await page.keyboard.press('Escape');
    }
    await grip.press('ArrowLeft');
    assert.ok((await panel.boundingBox()).x < bottom.x);
    await grip.press('Home');
    assert.deepEqual(await panel.boundingBox(), start);
    assert.deepEqual(await map.boundingBox(), board);
  }
  assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'), 'main');
});

test('a moved hand survives reloads, turns, language changes and new islands and fits a smaller window', async t => {
  const page = await open(t);
  const hand = page.locator('.ac-hand-region');
  const start = await hand.boundingBox();
  const handle = await hand.locator('.ac-grip').boundingBox();
  await page.mouse.move(handle.x + 8, handle.y + 8);
  await page.mouse.down();
  await page.mouse.move(1200, 820);
  await page.mouse.up();
  const moved = await hand.boundingBox();
  assert.ok(moved.x > start.x);
  await page.reload();
  assert.deepEqual(await hand.boundingBox(), moved);
  await hand.locator('.ac-fold').click();
  assert.equal(await page.locator('#coast-hand').isVisible(), false);
  await hand.locator('.ac-fold').click();
  assert.deepEqual(await hand.boundingBox(), moved);
  await page.locator('#coast-map [data-kind=vertex]').first().press('Enter');
  await page.locator('[data-ui=language]').selectOption('en');
  assert.equal((await hand.boundingBox()).x, moved.x);
  await page.setViewportSize({width:320, height:480});
  const box = await hand.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 320 && box.y >= 0 && box.y + box.height <= 480);
  await page.setViewportSize({width:1280, height:840});
  await newIsland(page);
  assert.deepEqual(await hand.boundingBox(), moved);
  await hand.locator('.ac-grip').press('Home');
  await page.reload();
  assert.deepEqual(await hand.boundingBox(), start);
});

test('the map toolbar restores defaults and forgets only the saved layout', async t => {
  const page = await open(t, 320);
  const toolbar = page.locator('.ac-charthead');
  const reset = toolbar.getByRole('button', { name:'Restablecer distribución', exact:true });
  const log = page.locator('[data-widget=log]');
  const found = () => page.locator('#coast-map [data-kind=vertex]').first().press('Enter');
  await page.evaluate(() => localStorage.setItem('other-setting', 'keep'));
  await found();
  const initial = await toolbar.boundingBox();
  const logDefault = await log.boundingBox();
  assert.ok(initial.x + initial.width <= logDefault.x);
  assert.equal(await log.locator('.ac-fold').getAttribute('aria-expanded'), 'false');
  await log.locator('.ac-fold').click();
  await toolbar.locator('.ac-grip').press('ArrowDown');
  const moved = await toolbar.boundingBox();
  assert.ok(moved.y > initial.y);
  await page.reload();
  assert.deepEqual(await toolbar.boundingBox(), moved);
  await found();
  assert.equal(await page.locator('#coast-log').isVisible(), true);
  await toolbar.locator('[data-ui=zoom-in]').click();
  const zoomed = await page.locator('#coast-map').boundingBox();
  await reset.click();
  assert.deepEqual(await toolbar.boundingBox(), initial);
  assert.deepEqual(await log.boundingBox(), logDefault);
  assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'), 'setup-road');
  assert.deepEqual(await page.locator('#coast-map').boundingBox(), zoomed);
  assert.deepEqual(await page.evaluate(() => ({...localStorage})), {'other-setting':'keep'});
  await page.reload();
  assert.deepEqual(await toolbar.boundingBox(), initial);
  await found();
  assert.deepEqual(await log.boundingBox(), logDefault);
  await page.locator('[data-ui=language]').selectOption('en');
  await toolbar.getByRole('button', {name:'Reset layout', exact:true}).click();
});

test('the default game opens on a live Spanish island and accepts a founding by keyboard', async t => {
  const page = await open(t);
  assert.match(await page.title(), /Costa Ámbar/);
  assert.equal(await page.getByRole('heading', {name:'Costa Ámbar',exact:true}).isVisible(), true);
  const game = page.locator('#amber-coast');
  assert.equal(await game.getAttribute('data-phase'), 'setup-settlement');
  const intersection = page.locator('#coast-map [data-kind="vertex"][data-id]').first();
  await intersection.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#amber-coast')?.dataset.phase === 'setup-road');
  assert.ok(await page.locator('#coast-map [data-kind="edge"][data-id]').count() > 0);
  assert.match(await page.locator('#coast-log').innerText(), /poblado/i);
});

test('individual player cards mark only the current seat with a primary border', async t => {
  const page = await open(t);
  const seats = page.locator('#coast-seats');
  const cards = seats.locator('[data-slot=card]');
  assert.equal(await cards.count(), 4);
  const primary = await seats.evaluate(list => {
    const swatch = document.createElement('span');
    swatch.style.color = 'var(--primary)';
    list.after(swatch);
    const color = getComputedStyle(swatch).color;
    swatch.remove();
    return color;
  });
  async function checkCards(active) {
    assert.equal(await page.locator('.ac-players h2').innerText(), active === 0 ? 'Tu turno' : 'Turno de Alba');
    const styles = await cards.evaluateAll(items => items.map(item => {
      const css = getComputedStyle(item);
      return { width: css.borderWidth, color: css.borderColor, style: css.borderStyle };
    }));
    assert.equal(await seats.locator('[aria-current=true]').count(), 1);
    assert.equal(await seats.locator('[aria-current=true] strong').innerText(), active === 0 ? 'Tú' : 'Alba');
    for (const [id, card] of styles.entries()) {
      assert.equal(card.style, 'solid');
      if (id === active) {
        assert.equal(card.color, primary);
        assert.ok(parseFloat(card.width) >= 2);
      } else {
        assert.notEqual(card.color, primary);
      }
    }
  }
  await checkCards(0);
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  await page.locator('#coast-map [data-kind=edge]').first().click();
  await checkCards(1);
});

test('players choose unranked legal sites on a chart without extra labels or a turn banner', async t => {
  const page = await open(t);
  const desk = page.locator('#coast-command');
  const map = page.locator('#coast-map');
  const removed = page.locator('#coast-count, .ac-players h2 + svg, .ac-players .ac-icon, .ac-turnline, .ac-chartfoot, #coast-map-guide, .ac-charthead b, [data-ui=suggest], .is-hinted');
  assert.equal(await removed.count(), 0);
  assert.doesNotMatch(await page.locator('#amber-coast').innerText(), /CARTA INSULAR|en mano|Selecciona en la carta|1 : 24 000|sugerida/i);
  assert.equal(await desk.isVisible(), false);
  assert.equal(await page.locator('#coast-command .ac-controlset').count(), 0);
  await map.locator('[data-kind=vertex][data-id="31"]').click();
  assert.equal(await desk.isVisible(), false);
  assert.equal(await removed.count(), 0);
  await map.locator('[data-kind=edge][data-id="34"]').press('Enter');
  assert.equal(await desk.locator('h2').count(), 0);
  assert.equal(await page.locator('[data-ui="advance"]').count(), 0);
  assert.equal(await desk.isVisible(), false);
  assert.equal(await map.locator('[data-kind]').count(), 0);
  await page.clock.fastForward(500);
  assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'), 'setup-road');
});

test('one island menu shows the seed on keyboard and touch without shifting the chart', async t => {
  const page = await open(t, 320);
  const trigger = page.getByRole('button', {name:'Isla',exact:true});
  const menu = page.getByRole('menu');
  const map = page.locator('#coast-map');
  const before = await map.boundingBox();
  assert.equal(await page.locator('[role=tooltip], [data-ui=new]').count(), 0);
  await trigger.press('Enter');
  assert.equal(await menu.getByRole('textbox', {name:'Semilla'}).inputValue(), 'COBRE-27');
  assert.ok(await menu.getByRole('menuitem', {name:'Nueva isla'}).isVisible());
  const box = await menu.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 320);
  assert.deepEqual(await map.boundingBox(), before);
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert.ok(await trigger.evaluate(el => el === document.activeElement));
  await page.locator('[data-ui=language]').selectOption('en');
  await page.getByRole('button', {name:'Island',exact:true}).click();
  assert.equal(await menu.getByRole('textbox', {name:'Seed'}).inputValue(), 'COBRE-27');
  assert.ok(await menu.getByRole('menuitem', {name:'Apply seed'}).isVisible());
  const touch = await browser.newPage({hasTouch:true, viewport:{width:320,height:740}});
  t.after(() => touch.close());
  await touch.goto(web.origin+'/?lang=es&seed=COBRE-27');
  await touch.getByRole('button', {name:'Isla',exact:true}).tap();
  await touch.getByRole('menuitem', {name:'Nueva isla'}).tap();
  assert.notEqual(await touch.getByRole('textbox', {name:'Semilla'}).inputValue(), 'COBRE-27');
  await touch.touchscreen.tap(10, 580);
  await touch.getByRole('menu').waitFor({state:'hidden'});
});

test('applying a seed or dealing another island updates the same open menu and restarts the match', async t => {
  const page = await open(t);
  const game = page.locator('#amber-coast');
  const original = await game.getAttribute('data-shape');
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  await page.getByRole('button', {name:'Isla',exact:true}).click();
  const menu = page.getByRole('menu');
  const input = menu.getByRole('textbox', {name:'Semilla'});
  const apply = menu.getByRole('menuitem', {name:'Aplicar semilla'});
  const random = menu.getByRole('menuitem', {name:'Nueva isla'});
  const openMenu = await menu.elementHandle();
  const checkSeed = async seed => {
    assert.ok(await openMenu.isVisible());
    assert.equal(await input.inputValue(), seed);
    assert.equal(await game.getAttribute('data-seed'), seed);
    assert.equal(new URL(page.url()).searchParams.get('seed'), seed);
    assert.equal(await game.getAttribute('data-phase'), 'setup-settlement');
    assert.equal(await page.locator('#coast-log').count(), 0);
  };
  await input.fill('   ');
  assert.ok(await apply.isDisabled());
  assert.equal(await game.getAttribute('data-phase'), 'setup-road');
  for (const seed of ['1597028937', '0']) {
    await input.fill(seed);
    await apply.click();
    await checkSeed(seed);
  }
  for (let i = 0; i < 2; i++) {
    const shape = await game.getAttribute('data-shape');
    await random.click();
    await checkSeed(await game.getAttribute('data-seed'));
    assert.notEqual(await game.getAttribute('data-shape'), shape);
  }
  await input.click();
  await input.selectText();
  await page.keyboard.type('COBRE-27');
  await input.press('Enter');
  await checkSeed('COBRE-27');
  assert.equal(await game.getAttribute('data-shape'), original);
  await input.fill('unsubmitted');
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name:'Isla',exact:true}).click();
  assert.equal(await input.inputValue(), 'COBRE-27');
});

test('the log appears only after a move and panels omit numbered subtitles, round badge and speed toggle', async t => {
  const page = await open(t);
  const deskHeader = page.locator('.ac-side-head, #coast-round, #coast-command .ac-kicker');
  assert.equal(await deskHeader.count(), 0);
  const journal = page.locator('.ac-journal, #coast-log, .ac-log-empty');
  assert.equal(await journal.count(), 0);
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  for (const [lang, headings] of [['es', ['Tus recursos','Tu turno','Bitácora']], ['en', ['Your resources','Your turn','Voyage log']]]) {
    await page.locator('[data-ui=language]').selectOption(lang);
    assert.equal(await deskHeader.count(), 0);
    assert.equal(await page.locator('#coast-command').isVisible(), false);
    assert.ok(await page.locator('#coast-map [data-kind=edge]').count() > 0);
    assert.deepEqual(await page.locator('.ac-hand h2, .ac-players h2, .ac-journal h2').allTextContents(), headings);
    assert.equal(await page.locator('.ac-hand .ac-kicker, .ac-players .ac-kicker, .ac-journal .ac-kicker, [data-ui=speed]').count(), 0);
    assert.equal(await page.locator('#coast-log li').count(), 1);
  }
  await newIsland(page);
  assert.equal(await journal.count(), 0);
});

test('the island chart pans by mouse drag at default zoom without selecting a site', async t => {
  const page = await open(t);
  const site = page.locator('#coast-map [data-kind="vertex"][data-id]').first();
  const before = await page.locator('#coast-map').boundingBox();
  const siteBox = await site.boundingBox();
  const phase = await page.locator('#amber-coast').getAttribute('data-phase');
  await page.mouse.move(siteBox.x + siteBox.width / 2, siteBox.y + siteBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(siteBox.x + siteBox.width / 2 + 56, siteBox.y + siteBox.height / 2 + 28, {steps: 5});
  await page.mouse.up();
  const after = await page.locator('#coast-map').boundingBox();
  assert.ok(Math.abs(after.x - before.x) > 10 || Math.abs(after.y - before.y) > 10, 'chart should move while dragging');
  assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'), phase, 'drag must not trigger the site click');
  assert.ok(Math.abs(after.width - before.width) < .1 && Math.abs(after.height - before.height) < .1, 'panning must preserve chart geometry');
  await newIsland(page);
  await page.waitForFunction(() => document.querySelector('#coast-map').style.transform === 'translate(0px, 0px)');
  await page.locator('#coast-map [data-kind="vertex"][data-id]').first().click();
  await page.waitForFunction(() => document.querySelector('#amber-coast').dataset.phase === 'setup-road');
  await page.getByRole('button', {name:'Acercar mapa',exact:true}).click();
  const wrap = page.locator('.ac-mapwrap');
  const beforeScroll = await wrap.evaluate(e => e.scrollLeft);
  const box = await wrap.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 58, box.y + box.height / 2 + 34, {steps: 5});
  await page.mouse.up();
  assert.notEqual(await wrap.evaluate(e => e.scrollLeft), beforeScroll, 'zoomed drag should pan the full overflow');
});

test('new island changes playable geography, while a seed reproduces it and mobile fits', async t => {
  const page = await open(t, 320);
  const game = page.locator('#amber-coast');
  const first = await game.getAttribute('data-shape');
  assert.ok(first);
  await newIsland(page);
  await page.waitForFunction(s => document.querySelector('#amber-coast').dataset.shape !== s, first);
  const next = await game.getAttribute('data-seed');
  assert.ok(next && next !== 'COBRE-27');
  await page.goto(web.origin + '/?lang=es&seed=COBRE-27');
  await game.waitFor();
  assert.equal(await game.getAttribute('data-shape'), first);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
  await page.getByRole('button', {name:'Acercar mapa',exact:true}).click();
  assert.ok(await page.locator('.ac-mapwrap').evaluate(e => e.scrollWidth > e.clientWidth && e.scrollHeight > e.clientHeight));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
  await page.getByRole('button', {name:'Reglas',exact:true}).click();
  assert.ok(await page.getByRole('dialog').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(),0);
});

// Use public controls and explicit chart choices for the COBRE-27 fixture.
async function advanceTable(page, stopAtPhase, opening = { 'setup-settlement':[31,54], 'setup-road':[34,67], robber:[18] }) {
  for (let i=0;i<45;i++) {
    const result = await page.evaluate(({stopAtPhase, opening}) => {
      const root=document.querySelector('#amber-coast');
      const phase=root.dataset.phase, mine=root.dataset.actor==='0';
      if(phase==='finished'||(mine&&phase===stopAtPhase)) return phase;
      if(!mine) return 'rival';
      const control=selector=>root.querySelector(':is(#coast-command, #coast-incoming) '+selector+':not(:disabled)');
      const targets = root.querySelectorAll('#coast-map [data-kind]');
      if (targets.length) {
        const target = [...targets].find(site => opening[phase]?.includes(Number(site.dataset.id))) ?? targets[0];
        target.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
        return;
      }
      const button=(phase==='main' && (control('[data-build="city"]')||control('[data-build="settlement"]')||control('[data-build="buy"]'))) ||
        control('[data-ui="act"]');
      if(!button)throw new Error('Missing player control in '+phase+' / '+root.dataset.actor);
      button.click();
    }, {stopAtPhase, opening});
    if(result==='rival') await page.clock.fastForward(600);
    else if(result) return result;
  }
  return page.locator('#amber-coast').getAttribute('data-phase');
}

test('building and development choices use the resource card layout and keep their costs and counts', async t => {
  const page = await open(t, 1440);
  assert.equal(await advanceTable(page, 'main'), 'main');
  const builds = page.locator('[data-build]');
  assert.deepEqual(await builds.evaluateAll(cards => cards.map(card =>
    [...card.querySelectorAll('.ac-cost')].map(cost => cost.title))), [
    ['1 Madera','1 Ladrillo'], ['1 Madera','1 Ladrillo','1 Lana','1 Trigo'],
    ['2 Trigo','3 Mineral'], ['1 Lana','1 Trigo','1 Mineral'],
  ]);
  assert.equal(await page.locator('[data-build=buy]').isDisabled(), true);
  await page.getByRole('button', { name:/Terminar turno/ }).click();
  assert.equal(await advanceTable(page, 'main'), 'main');
  await page.locator('[data-build=buy]').click();
  assert.match(await page.locator('[data-ui=dev]').innerText(), /Monopolio\s*×1/);
  const cards = page.locator('[data-build], [data-ui=dev]');
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height:720 });
    assert.equal(await cards.evaluateAll(items => {
      const reference = getComputedStyle(document.querySelector('[data-resource]'));
      return items.length === 5 && items.every(item => {
        const style = getComputedStyle(item);
        const art = item.querySelector('.ac-icon').getBoundingClientRect();
        return style.borderTopWidth === reference.borderTopWidth && style.borderRadius === reference.borderRadius &&
          style.backgroundImage.includes('gradient') && art.width >= 28 &&
          Math.abs(art.left + art.width/2 - item.getBoundingClientRect().left - item.offsetWidth/2) < 1 &&
          item.scrollWidth <= item.clientWidth && item.scrollHeight <= item.clientHeight;
      });
    }), true);
  }
});

test('the roll shows only loose dice in the turn area, above the hand on phones', async t => {
  const page = await open(t, 1440);
  assert.equal(await advanceTable(page, 'roll'), 'roll');
  assert.equal(await page.getByText('Acciones', { exact:true }).count(), 0);
  const roll = page.getByRole('button', { name:'Lanzar dados' });
  assert.ok((await roll.getByText('Lanzar dados').boundingBox()).width <= 1);
  assert.equal(await roll.evaluate(button => button.closest('[data-widget], [data-slot="card"]') === null), true);
  const frame = () => roll.evaluate(button => {
    const style = getComputedStyle(button);
    return [style.backgroundColor, style.backgroundImage, style.borderTopWidth, style.boxShadow];
  });
  const bare = ['rgba(0, 0, 0, 0)', 'none', '0px', 'none'];
  assert.deepEqual(await frame(), bare);
  const desktop = await roll.boundingBox();
  assert.ok(desktop.x > 1440 * .75 && desktop.y > 840 * .75 && desktop.width < 180);
  await roll.hover();
  assert.deepEqual(await frame(), bare);
  await page.setViewportSize({ width:320, height:640 });
  const mobile = await roll.boundingBox();
  const hand = await page.locator('.ac-hand-region').boundingBox();
  assert.ok(Math.abs(mobile.x + mobile.width / 2 - 160) < 1);
  assert.ok(mobile.y + mobile.height <= hand.y);
  await roll.locator('.ac-die').first().click();
  assert.equal(await roll.count(), 0);
  assert.match(await page.locator('#coast-live').innerText(), /Tirada: 3 \+ 4 = 7/);
});

test('the two large dice tumble once on your roll and land on the recorded faces', async t => {
  const page = await open(t);
  await page.emulateMedia({ reducedMotion:'no-preference' });
  assert.equal(await advanceTable(page, 'roll'), 'roll');
  const roll = page.getByRole('button', { name:'Lanzar dados' });
  const dice = roll.locator('.ac-die');
  assert.equal(await dice.count(), 2);
  const origins = await dice.evaluateAll(dice => dice.map(die => {
    const box = die.getBoundingClientRect();
    return { x:box.x + box.width/2, y:box.y + box.height/2, width:box.width };
  }));
  for (const box of origins) assert.ok(box.width >= 48);
  await dice.last().click();
  assert.equal(await roll.count(), 0);
  const result = page.locator('#coast-result .ac-die');
  const throws = await result.evaluateAll(dice => dice.map(die => {
    const [flight] = die.getAnimations();
    flight.pause();
    flight.currentTime = 0;
    const start = die.getBoundingClientRect();
    const x = start.x + start.width/2, y = start.y + start.height/2;
    flight.currentTime = flight.effect.getTiming().duration * .32;
    const airborne = die.getBoundingClientRect();
    const faces = [...die.querySelectorAll('.ac-die-side')].map(face => face.querySelectorAll('circle').length);
    flight.finish();
    const distance = Math.hypot(airborne.x + airborne.width/2 - x, airborne.y + airborne.height/2 - y);
    return { x, y, distance, faces };
  }));
  for (const [i, flight] of throws.entries()) {
    assert.ok(Math.abs(flight.x - origins[i].x) < 5 && Math.abs(flight.y - origins[i].y) < 5);
    assert.ok(flight.distance > 100);
    assert.deepEqual(flight.faces.sort(), [1,2,3,4,5,6]);
  }
  assert.match(await page.locator('#coast-live').innerText(), /Tirada: 3 \+ 4 = 7/);
  assert.deepEqual(await result.evaluateAll(dice => dice.map(d => d.querySelectorAll(':scope > svg circle').length)), [3,4]);
  assert.equal(await page.locator('#coast-command').isVisible(), false);
  assert.equal(await advanceTable(page, 'main'), 'main');
  assert.equal(await result.evaluateAll(dice => dice.flatMap(d => d.getAnimations()).length), 0);
  assert.equal(await page.locator('.ac-dice').count(), 0);
  assert.doesNotMatch(await page.locator('#coast-command').innerText(), /Última tirada/);
});

test('with reduced motion a click gives both dice a short toss at the seat instead of crossing the board', async t => {
  const page = await open(t, 320);
  assert.equal(await advanceTable(page, 'roll'), 'roll');
  await page.locator('.ac-roll .ac-die').first().click();
  const result = page.locator('#coast-result');
  const hops = await result.locator('.ac-die').evaluateAll(dice => dice.map(die => {
    const [hop] = die.getAnimations();
    if (!hop) return null;
    hop.pause();
    hop.currentTime = hop.effect.getTiming().duration * .35;
    const raised = die.getBoundingClientRect();
    hop.finish();
    const landed = die.getBoundingClientRect();
    return Math.hypot(raised.x - landed.x, raised.y - landed.y);
  }));
  assert.equal(hops.length, 2);
  for (const distance of hops) assert.ok(distance > 0 && distance < 20);
  assert.match(await result.getAttribute('aria-label'), /3 \+ 4 = 7/);
});

test('the roll stays put on redraw and rival dice stay still beside their own seat', async t => {
  const page = await open(t);
  assert.equal(await advanceTable(page, 'main'), 'main');
  const result = page.locator('#coast-result');
  assert.equal(await result.count(), 1);
  await result.locator('.is-tossed').first().waitFor({ state:'detached' });
  assert.equal(await result.evaluate(el => el.getAnimations({ subtree:true }).length), 0);
  for (const width of [320, 600]) {
    await page.setViewportSize({width,height:640});
    const row = await page.locator('#coast-seats li').first().boundingBox();
    const mobile = await result.boundingBox();
    const toolbar = await page.locator('.ac-charthead').boundingBox();
    assert.ok(mobile.y >= row.y + row.height && mobile.y + mobile.height <= toolbar.y);
    assert.ok(mobile.x < row.x + row.width/2 && mobile.x + mobile.width > row.x + row.width/2);
  }
  await page.setViewportSize({width:1280,height:840});
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.getByRole('button', { name:/Terminar turno/ }).click();
  assert.equal(await result.count(), 0);
  assert.equal(await page.locator('#coast-command button').count(), 0);
  await page.clock.fastForward(600);
  assert.match(await page.locator('#coast-live').innerText(), /Alba · Tirada: 2 \+ 2 = 4/);
  assert.deepEqual(await result.locator('.ac-die').evaluateAll(dice => dice.map(d => d.querySelectorAll('circle').length)), [2,2]);
  assert.equal(await result.evaluate(el => el.getAnimations({ subtree:true }).length), 0);
  const seat = await page.locator('#coast-seats li').filter({ hasText:'Alba' }).boundingBox();
  const box = await result.boundingBox();
  assert.ok(box.x > seat.x + seat.width && Math.abs(box.y + box.height/2 - seat.y - seat.height/2) < 2);
  assert.equal(await page.locator('#coast-command').isVisible(), false);
});

test('an incoming trade follows its sender, switches sides and stays actionable on a phone', async t => {
  const page = await open(t);
  assert.equal(await advanceTable(page, 'offer', {}), 'offer');
  const offer = page.locator('#coast-incoming');
  const players = page.locator('.ac-players');
  const sender = players.locator('li').filter({ hasText: 'Bruno' });
  assert.doesNotMatch(await page.locator('#coast-command').innerText(), /Oferta de|Recibes|Rechazar/);
  assert.equal(await offer.locator('.ac-lot .ac-icon').count(), 2);
  assert.equal(await offer.locator('bdi').innerText(), 'Bruno');
  assert.equal(await offer.locator('#coast-result .ac-die').count(), 2);
  const terms = await offer.locator('.ac-bundle').allInnerTexts();
  assert.deepEqual(terms.map(text => text.replace(/\s+/g, ' ').trim()), ['Recibes 1 Lana', 'Entregas 1 Ladrillo']);
  async function checkSide(right) {
    const table = await players.boundingBox(), row = await sender.boundingBox(), box = await offer.boundingBox();
    assert.ok(right ? box.x > table.x + table.width : box.x + box.width < table.x);
    assert.ok(Math.abs(box.y + box.height/2 - row.y - row.height/2) < 2);
  }
  await checkSide(true);
  const grip = await players.locator('.ac-grip').boundingBox();
  await page.mouse.move(grip.x+8, grip.y+8);
  await page.mouse.down();
  await page.mouse.move(1250, 240);
  await page.mouse.up();
  await checkSide(false);
  await page.setViewportSize({width:320,height:640});
  await page.waitForFunction(() => {
    const box = document.querySelector('#coast-incoming').getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
  });
  const mobile = await offer.boundingBox(), table = await players.boundingBox();
  assert.ok(mobile.y >= table.y + table.height || mobile.y + mobile.height <= table.y);
  await offer.getByRole('button', {name:'Aceptar oferta'}).click();
  assert.equal(await offer.isVisible(), false);
  assert.equal(await page.locator('#coast-result').isVisible(), true);
  assert.equal(await sender.getAttribute('aria-details'), 'coast-callout');
  assert.equal(await page.locator('#coast-hand .ac-sheep b').innerText(), '1');
  assert.equal(await page.locator('#coast-hand .ac-brick b').innerText(), '0');
  assert.match(await page.locator('#coast-log').innerText(), /Intercambio aceptado/);
});

test('Back is a secondary button aligned with the turn actions and cancels placement', async t => {
  const page = await open(t);
  await advanceTable(page, 'main');
  await page.locator('.ac-actions [data-ui=act]').click();
  await advanceTable(page, 'main');
  const actions = page.locator('.ac-actions');
  const before = await actions.boundingBox();
  await page.locator('[data-build=city]').click();
  const back = page.getByRole('button', { name: 'Volver' });
  assert.equal(await back.getAttribute('data-variant'), 'secondary');
  assert.equal(await back.evaluate(el => getComputedStyle(el).textDecorationLine), 'none');
  assert.deepEqual(await back.boundingBox(), before);
  await back.click();
  assert.equal(await actions.isVisible(), true);
  assert.equal(await page.locator('#coast-map [data-kind]').count(), 0);
});

test('turn controls and the trade dialog show game data without instructions', async t => {
  const page = await open(t, 320);
  const instructions = page.locator('#coast-command p');
  const setupText = await instructions.allTextContents();
  assert.equal(await advanceTable(page, 'roll'), 'roll');
  const rollText = await instructions.allTextContents();
  await page.getByRole('button', { name: 'Lanzar dados' }).click();
  assert.equal(await advanceTable(page, 'main'), 'main');
  await t.test('setup, roll and main turn have no instructions or turn heading', async () => {
    assert.equal(await page.locator('#coast-command h2').count(), 0);
    assert.deepEqual([...setupText, ...rollText, ...await instructions.allTextContents()], []);
  });
  const hand = await page.locator('#coast-hand [data-resource] b').allTextContents();
  await t.test('both actions have a visible contrasting border', async () => {
    const borders = await page.locator('.ac-actions button').evaluateAll(buttons => buttons.map(button => {
      const style = getComputedStyle(button);
      return parseFloat(style.borderWidth) > 0 && style.borderStyle === 'solid' &&
        style.borderColor !== 'rgba(0, 0, 0, 0)' && style.borderColor !== style.backgroundColor;
    }));
    assert.deepEqual(borders, [true, true]);
  });
  await page.getByRole('button', { name: 'Comerciar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await t.test('the introductory offer explanation is gone', async () => {
    assert.doesNotMatch(await dialog.innerText(), /Envía una oferta|Las cartas solo cambian/);
  });
  await t.test('two card rows fit on mobile and show the current hand', async () => {
    assert.equal(await dialog.getByRole('spinbutton').count(), 0);
    assert.equal(hand.length, 5);
    assert.deepEqual(await dialog.locator('.ac-trade-stock').allTextContents(), hand);
    for (const name of ['Entregas', 'Pides']) {
      const row = dialog.getByRole('group', { name, exact: true });
      assert.equal(await row.locator('.ac-icon').count(), 5);
      assert.ok(await row.evaluate(el => el.scrollWidth <= el.clientWidth));
    }
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  });
  await t.test('the separate bank section and empty-hand notice are gone', async () => {
    assert.doesNotMatch(await dialog.innerText(), /Banco y puertos|Normalmente 4:1|Tu mano todavía no alcanza/);
    assert.equal(await dialog.locator('#coast-exchange').count(), 0);
  });
});

test('a real local trade gets a response and the visible table plays through to ten points', {timeout:90000}, async t => {
  const page=await open(t);
  for(let i=0;i<6;i++) {
    if(await advanceTable(page,'main')==='main' && await page.locator('#amber-coast').getAttribute('data-actor')==='0') break;
  }
  await page.getByRole('button',{name:'Comerciar',exact:true}).click();
  const button = name => page.getByRole('dialog').getByRole('button',{name,exact:true});
  const submit = page.getByRole('button',{name:'Enviar oferta',exact:true});
  assert.ok(await submit.isDisabled());
  assert.ok(await button('Dar Madera').isDisabled());
  await button('Dar Lana').click();
  assert.ok(await button('Dar Lana').isDisabled());
  assert.ok(await button('Pedir Lana').isDisabled());
  await button('Pedir Madera').click();
  await button('Pedir Madera').click();
  assert.equal(await page.locator('[name=get-wood]').inputValue(), '2');
  await button('Pedir menos Madera').click();
  assert.equal(await page.locator('[name=get-wood]').inputValue(), '1');
  assert.ok(await submit.isDisabled());
  await button('Alba').click();
  assert.ok(await submit.isEnabled());
  await button('Dar menos Lana').click();
  assert.ok(await submit.isDisabled());
  assert.ok(await button('Pedir Lana').isEnabled());
  await button('Dar Lana').press('Enter');
  await submit.click();
  await page.waitForFunction(()=>document.querySelector('#coast-log').innerText.includes('Propuesta de intercambio'));
  await page.waitForFunction(()=>/Intercambio (aceptado|rechazado)/.test(document.querySelector('#coast-log').innerText));
  let phase;
  for(let pass=0;pass<90 && phase!=='finished';pass++) phase=await advanceTable(page);
  assert.equal(phase,'finished');
  assert.equal(await page.locator('#coast-seats [aria-current=true]').count(), 0);
  assert.equal(await page.locator('.ac-players h2').innerText(), 'En la mesa');
  assert.equal(await page.getByRole('progressbar').count(), 0);
  assert.match(await page.locator('#coast-command').innerText(),/Victoria con (1[0-9]|[2-9][0-9]) puntos/);
  assert.ok(await page.getByRole('button',{name:'Jugar otra isla',exact:true}).isVisible());
});

test('turn clock shares 90 seconds across setup actions and passes an expired turn', async t => {
  const page=await open(t,320);
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1500));
  await page.reload();
  const bar=page.getByRole('progressbar',{name:'Tiempo restante del turno'});
  await bar.waitFor();
  assert.equal(await bar.getAttribute('aria-valuenow'),'100');
  assert.equal(await page.locator('#coast-turn-clock').innerText(),'1:30');
  await page.clock.fastForward(45_000);
  await page.locator('#coast-turn-clock [aria-valuenow="50"]').waitFor();
  assert.equal(await page.locator('#coast-turn-clock').innerText(),'0:45');
  assert.ok(await bar.evaluate(el=>{
    const track=el.getBoundingClientRect(), fill=el.querySelector('[data-slot="progress-indicator"]').getBoundingClientRect();
    return track.width>30 && track.height>0 && Math.abs(fill.right-track.left-track.width/2)<1;
  }));
  assert.equal(await advanceTable(page,'setup-road'),'setup-road');
  await page.locator('[data-ui=language]').selectOption('en');
  assert.equal(await page.getByRole('progressbar',{name:'Turn time remaining'}).getAttribute('aria-valuenow'),'50');
  await page.clock.fastForward(44_999);
  assert.equal(await page.locator('#amber-coast').getAttribute('data-actor'),'0');
  await page.clock.fastForward(1);
  assert.equal(await page.locator('#amber-coast').getAttribute('data-actor'),'1');
  await page.locator('#coast-turn-clock [aria-valuenow="100"]').waitFor();
  assert.equal(await advanceTable(page,'roll'),'roll');
  await page.clock.fastForward(90_000);
  assert.equal(await page.locator('#amber-coast').getAttribute('data-actor'),'1');
  assert.match(await page.locator('#coast-log').textContent(),/Ended the turn.*Rolled/);
});

test('harvest resource flight starts at the paid tile and lands on the matching hand card', async t => {
  const page=await open(t,1440);
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await advanceTable(page,'setup-road'),'setup-road');
  assert.equal(await advanceTable(page,'setup-settlement'),'setup-settlement');
  const result=await page.evaluate(()=>{
    const target=document.querySelector('#coast-map [data-kind=vertex]');
    target.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    return [...document.querySelectorAll('[data-harvest-tile]')].map(token=>{
      const tile=document.querySelector('[data-tile-id="'+token.dataset.harvestTile+'"]').getBoundingClientRect();
      const card=document.querySelector('#coast-hand [data-resource="'+token.dataset.harvestResource+'"]').getBoundingClientRect();
      const animation=token.getAnimations()[0];
      const left=parseFloat(token.style.left), top=parseFloat(token.style.top);
      if(animation) animation.currentTime=animation.effect.getTiming().duration-0.01;
      const landing=token.getBoundingClientRect();
      return {left,top,tileX:tile.left+tile.width/2,tileY:tile.top+tile.height/2,
        cardWidth:card.width,frames:animation?.effect.getKeyframes().length,
        landingX:landing.left+landing.width/2,landingY:landing.top+landing.height/2,
        cardX:card.left+card.width/2,cardY:card.top+card.height/2};
    });
  });
  assert.ok(result.length>0);
  for(const flight of result) {
    assert.ok(Math.abs(flight.left-flight.tileX)<1 && Math.abs(flight.top-flight.tileY)<1);
    assert.ok(flight.cardWidth>0 && flight.frames>=2);
    assert.ok(Math.abs(flight.landingX-flight.cardX)<1 && Math.abs(flight.landingY-flight.cardY)<1);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.querySelector('[data-harvest-tile]'));
});

test('harvest with reduced motion updates resources without flight elements', async t => {
  const page=await open(t,320);
  assert.equal(await advanceTable(page,'setup-road'),'setup-road');
  assert.equal(await advanceTable(page,'setup-settlement'),'setup-settlement');
  const result=await page.evaluate(()=>{
    const hand=()=>[...document.querySelectorAll('#coast-hand [data-resource] b')].reduce((n,b)=>n+Number(b.textContent),0);
    const before=hand();
    document.querySelector('#coast-map [data-kind=vertex]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    return [before,hand(),document.querySelectorAll('[data-harvest-tile]').length];
  });
  assert.ok(result[1]>result[0]);
  assert.equal(result[2],0);
});

test('audio playback reaches the master output, respects mute and leaves navigation silent', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.addInitScript(() => {
    window.mix = { starts:0, peak:0 };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(target, ...args) {
      if (target === this.context.destination) {
        const analyser = this.context.createAnalyser();
        const data = new Float32Array(analyser.fftSize);
        connect.call(this, analyser);
        setInterval(() => {
          analyser.getFloatTimeDomainData(data);
          for (const x of data) mix.peak = Math.max(mix.peak, Math.abs(x));
        }, 10);
      }
      return connect.call(this, target, ...args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      mix.starts++;
      return start.apply(this, args);
    };
  });
  await page.goto(web.origin+'/?lang=en&seed=COBRE-27');
  await page.locator('[data-ui=zoom-in]').click();
  await page.locator('[data-ui=zoom-out]').click();
  assert.deepEqual(await page.evaluate(()=>mix), { starts:0, peak:0 });
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  await page.waitForFunction(()=>mix.peak > .001, null, {timeout:2500});
  const result = await page.evaluate(()=>mix);
  assert.equal(result.starts, 1);
  assert.ok(result.peak < 1);
  await page.getByRole('button',{name:'Sound settings'}).click();
  await page.getByRole('button',{name:'Mute',exact:true}).click();
  await page.keyboard.press('Escape');
  await page.locator('#coast-map [data-kind=edge]').first().click();
  assert.equal(await page.evaluate(()=>mix.starts), 1);
  assert.notEqual(await page.locator('#amber-coast').getAttribute('data-actor'), '0');
});

test('audio playback keeps the first placement while the device starts', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.addInitScript(() => {
    let ready = false;
    const pending = new Promise(resolve => {
      window.releaseAudio = () => { ready = true; resolve(); };
    });
    window.AudioContext = class extends AudioContext {
      get state() { return ready ? 'running' : 'suspended'; }
      resume() { return pending; }
    };
    window.plays = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      plays++;
      return start.apply(this, args);
    };
  });
  await page.goto(web.origin+'/?lang=en&seed=COBRE-27');
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  assert.equal(await page.evaluate(()=>plays), 0);
  await page.evaluate(()=>releaseAudio());
  assert.equal(await page.evaluate(()=>plays), 1);
});

test('sound effects warn once in the last ten seconds without replay on redraw', async t => {
  const page = await open(t);
  await page.evaluate(()=>{
    window.cues = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      cues.push(this.buffer.duration);
      return start.apply(this,args);
    };
  });
  await page.locator('[data-ui=zoom-in]').click();
  await page.clock.fastForward(81_000);
  await page.locator('[data-ui=language]').selectOption('en');
  await page.clock.fastForward(3000);
  assert.deepEqual(await page.evaluate(()=>cues), [.35]);
});

test('sound controls retain volume and mute across repaint and language changes', async t => {
  const page = await open(t, 320);
  await page.getByRole('button', { name: 'Configuración de sonido' }).click();
  const volume = page.getByRole('slider', { name: 'Volumen' });
  assert.equal(await volume.inputValue(), '60');
  await volume.fill('25');
  await page.getByRole('button', { name: 'Silenciar' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en');
  await page.getByRole('button', { name: 'Sound settings' }).click();
  assert.equal(await volume.count(), 0);
  assert.equal(await page.getByRole('slider', { name: 'Volume' }).inputValue(), '25');
  await page.getByRole('button', { name: 'Unmute' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Sound settings' }).click();
  assert.equal(await page.getByRole('slider', { name: 'Volume' }).inputValue(), '25');
});
