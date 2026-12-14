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
    const ctx=await browser.newContext({offline:true,locale:'es-AR'});
    const page=await ctx.newPage();
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
    await page.goto(pathToFileURL(file).href);
    assert.ok(await page.evaluate(async () =>
      (await document.fonts.load('600 16px "Space Grotesk Variable"')).length > 0));
    const positions = await page.locator('#coast-hand .ac-icon').evaluateAll(async icons => {
      const styles = icons.map(icon => getComputedStyle(icon));
      const source = styles[0].backgroundImage;
      if (!styles.every(style => style.backgroundImage === source)) throw new Error('Expected one resource sheet');
      const sheet = new Image();
      sheet.src = source.match(/^url\("(.+)"\)$/)?.[1] ?? '';
      await sheet.decode();
      return styles.map(style => style.backgroundPosition);
    });
    assert.equal(new Set(positions).size, 5);
    await page.locator('#coast-map [data-kind=vertex]').first().click({timeout:4000});
    assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'),'setup-road');
    const old=await page.locator('#amber-coast').getAttribute('data-shape');
    await page.getByRole('button',{name:'Nueva isla'}).click();
    assert.notEqual(await page.locator('#amber-coast').getAttribute('data-shape'),old);
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  } finally { await browser.close();await temp.remove(); }
});
