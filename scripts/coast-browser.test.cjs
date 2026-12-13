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
  await page.goto(web.origin + '/?lang=es&seed=COBRE-27');
  await page.locator('#amber-coast').waitFor();
  return page;
}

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

test('the log appears only after a move and panels omit numbered subtitles, round badge and speed toggle', async t => {
  const page = await open(t);
  const deskHeader = page.locator('.ac-side-head, #coast-round, .ac-command .ac-kicker');
  assert.equal(await deskHeader.count(), 0);
  const journal = page.locator('.ac-journal, #coast-log, .ac-log-empty');
  assert.equal(await journal.count(), 0);
  await page.getByRole('button', { name: 'Usar ubicación sugerida' }).click();
  for (const headings of [['Tus recursos','En la mesa','Bitácora'], ['Your resources','At the table','Voyage log']]) {
    assert.equal(await deskHeader.count(), 0);
    assert.equal(await page.locator('#coast-command [data-ui=suggest]').isVisible(), true);
    assert.deepEqual(await page.locator('.ac-hand h2, .ac-players h2, .ac-journal h2').allTextContents(), headings);
    assert.equal(await page.locator('.ac-hand .ac-kicker, .ac-players .ac-kicker, .ac-journal .ac-kicker, [data-ui=speed]').count(), 0);
    assert.equal(await page.locator('#coast-log li').count(), 1);
    await page.locator('[data-ui=language]').click();
  }
  await page.locator('[data-ui=new]').click();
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
  await page.getByRole('button', {name:'Nueva isla',exact:true}).click();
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
  await page.getByRole('button', {name:'Nueva isla',exact:true}).click();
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

// Operates only the buttons a player sees; no imported game state or test-only game actions.
async function advanceTable(page, stopAtMain) {
  return page.evaluate(stopAtMain => {
    const root=document.querySelector('#amber-coast');
    for (let i=0;i<45;i++) {
      const phase=root.dataset.phase, mine=root.dataset.actor==='0';
      if(phase==='finished'||(stopAtMain&&mine&&phase==='main')) return phase;
      const control=selector=>root.querySelector('#coast-command '+selector+':not(:disabled)');
      const button=!mine?control('[data-ui="advance"]'):
        control('[data-ui="suggest"]') ||
        (phase==='main' && (control('[data-build="city"]')||control('[data-build="settlement"]')||control('[data-build="buy"]'))) ||
        control('[data-ui="act"]');
      if(!button)throw new Error('Missing player control in '+phase+' / '+root.dataset.actor);
      button.click();
    }
    return root.dataset.phase;
  },stopAtMain);
}

test('a real local trade gets a response and the visible table plays through to ten points', {timeout:90000}, async t => {
  const page=await open(t);
  for(let i=0;i<6;i++) {
    if(await advanceTable(page,true)==='main' && await page.locator('#amber-coast').getAttribute('data-actor')==='0') break;
  }
  await page.getByRole('button',{name:'Comerciar',exact:true}).click();
  await page.getByRole('button',{name:'Enviar oferta',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#coast-log').innerText.includes('Propuesta de intercambio'));
  await page.waitForFunction(()=>/Intercambio (aceptado|rechazado)/.test(document.querySelector('#coast-log').innerText));
  let phase;
  for(let pass=0;pass<90 && phase!=='finished';pass++) phase=await advanceTable(page,false);
  assert.equal(phase,'finished');
  assert.match(await page.locator('#coast-command').innerText(),/Victoria con (1[0-9]|[2-9][0-9]) puntos/);
  assert.ok(await page.getByRole('button',{name:'Jugar otra isla',exact:true}).isVisible());
});
