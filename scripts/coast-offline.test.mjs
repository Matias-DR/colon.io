import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempDisposable, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { buildCoastHtml } from './build-coast-offline.mjs';

test('the single HTML file plays with the network offline and no local server', async () => {
  const temp=await mkdtempDisposable(join(tmpdir(),'riskon-offline-'));
  const browser=await chromium.launch();
  try {
    const file=join(temp.path,'amber-coast.html');
    const html = await buildCoastHtml();
    assert.match(html, /Space Grotesk Project Authors/);
    await writeFile(file,html);
    const ctx=await browser.newContext({offline:true,locale:'es-AR',hasTouch:true});
    const page=await ctx.newPage();
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
    await page.goto(pathToFileURL(file).href + '?seed=COBRE-27');
    assert.ok(await page.evaluate(async () =>
      (await document.fonts.load('600 16px "Space Grotesk Variable"')).length > 0));
    const spritePositions = selector => page.locator(selector).evaluateAll(async icons => {
      const styles = icons.map(icon => getComputedStyle(icon));
      const source = styles[0].backgroundImage;
      if (!styles.every(style => style.backgroundImage === source)) throw new Error('Expected a shared sprite sheet');
      const sheet = new Image();
      sheet.src = source.match(/^url\("(.+)"\)$/)?.[1] ?? '';
      await sheet.decode();
      return styles.map(style => style.backgroundPosition);
    });
    assert.equal(new Set(await spritePositions('#coast-hand .ac-icon')).size, 5);
    const marks = await spritePositions('.coast-chart .board-mark');
    assert.equal(marks.length, 5);
    assert.equal(new Set(marks).size, 2);
    // The timber and generic ports face each other in a narrow bay on COBRE-27.
    const ports = await page.locator('.coast-chart .port circle').evaluateAll(circles =>
      circles.map(circle => circle.getBoundingClientRect().toJSON()));
    assert.equal(ports.length, 9);
    for (const [i, port] of ports.entries()) {
      for (const other of ports.slice(i + 1)) {
        assert.ok(Math.hypot(port.x - other.x, port.y - other.y) > port.width, 'port icons overlap');
      }
    }
    // Inspecting a port highlights its two coastal sites without placing a settlement.
    const badges = page.locator('.coast-chart .port');
    const litSites = page.locator('.port-access:visible');
    assert.equal(await litSites.count(), 0);
    await badges.first().tap({timeout:4000});
    const centers = sites => sites.evaluateAll(nodes => nodes.map(node => [node.getAttribute('cx'), node.getAttribute('cy')]).sort());
    const sites = page.locator('#coast-map [data-kind=vertex]');
    assert.deepEqual(await centers(litSites), await centers(sites.and(page.locator('[data-id="16"], [data-id="17"]'))));
    await page.keyboard.press('Tab');
    assert.deepEqual(await centers(litSites), await centers(sites.and(page.locator('[data-id="29"], [data-id="45"]'))));
    const piers = page.locator('#coast-map [data-pier-site]');
    const dimmed = () => piers.evaluateAll(nodes => nodes.filter(n => Number(getComputedStyle(n).opacity) < 1).length);
    assert.equal(await dimmed(), 18, 'inspecting a port does not unlock it');
    await sites.and(page.locator('[data-id="29"]')).click({timeout:4000});
    assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'),'setup-road');
    assert.equal(await dimmed(), 17);
    assert.equal(await page.locator('[data-pier-site="29"]').evaluate(n => getComputedStyle(n).opacity), '1');
    const old=await page.locator('#amber-coast').getAttribute('data-shape');
    await page.getByRole('button',{name:'Isla',exact:true}).tap();
    await page.getByRole('menuitem',{name:'Nueva isla'}).tap();
    assert.notEqual(await page.locator('#amber-coast').getAttribute('data-shape'),old);
    assert.equal(await dimmed(), 18);
    await page.getByRole('textbox',{name:'Semilla'}).fill('COBRE-27');
    await page.getByRole('menuitem',{name:'Aplicar semilla'}).tap();
    assert.equal(await page.locator('#amber-coast').getAttribute('data-shape'),old);
    assert.ok(await page.getByRole('menu').isVisible());
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  } finally { await browser.close();await temp.remove(); }
});
