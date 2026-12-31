const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium } = require('playwright-core');
const { serveStatic } = require('./serve-static.cjs');

test('Coast has one dark palette and readable action, text and chart colors under either OS preference', async t => {
  const web = await serveStatic({ '/': resolve(process.env.COLON_WEB_ROOT || 'dist') });
  let browser;
  t.after(async () => {
    try { await browser?.close(); } finally { await web.close(); }
  });
  browser = await chromium.launch();
  let first;
  for (const colorScheme of ['light', 'dark']) {
    const page = await browser.newPage({ colorScheme });
    page.setDefaultTimeout(7000);
    await require('./coast-room-fixture.cjs').roomFixture(page);
    await page.goto(web.origin + '/?lang=en');
    await page.locator('#coast-seats [aria-current=true]').waitFor();
    const result = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      const ctx = document.createElement('canvas').getContext('2d');
      const palette = Object.fromEntries(['background','foreground','card','muted-foreground',
        'ink','paper','panel','raised','recess','hint','lagoon','play','play-light','tool','tool-light','warning-text',
        'primary','primary-foreground','ring','focus', ...[1,2,3,4,5].map(n => 'chart-'+n),
        ...[0,1,2,3].map(n => 'player-'+n), 'leaf'].map(key => {
          const value = css.getPropertyValue('--'+key).trim();
          if (!value || !CSS.supports('color', value)) return [key, null];
          ctx.fillStyle = value;
          ctx.fillRect(0, 0, 1, 1);
          return [key, Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3)];
        }));
      return { palette, scheme: css.colorScheme, meta: document.querySelector('meta[name=color-scheme]')?.content };
    });
    assert.equal(result.meta, 'dark');
    assert.match(result.scheme, /^(only )?dark$/);
    assert.ok(Object.values(result.palette).every(Boolean));
    if (first) assert.deepEqual(result.palette, first);
    first = result.palette;
    const p = first;
    const luminance = channels => {
      const rgb = channels.map(v => v / 255)
        .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return rgb[0]*.2126 + rgb[1]*.7152 + rgb[2]*.0722;
    };
    for (const [ink, surface, ratio] of [['foreground','background',4.5], ['muted-foreground','card',4.5],
      ...['play','play-light'].map(key => ['ink',key,4.5]),
      ...['tool','tool-light','recess'].map(key => ['paper',key,4.5]),
      ...['hint','warning-text','lagoon'].flatMap(key => [[key,'panel',4.5],[key,'raised',4.5]]),
      ['focus','raised',3], ['ink','chart-2',4.5],
      ['primary-foreground','primary',4.5], ['ring','background',3], ['focus','card',3],
      ...['player-0','player-1','player-2','player-3','leaf'].map(key=>[key,'card',3])]) {
      const [a,b] = [luminance(p[ink]),luminance(p[surface])].sort((a,b)=>b-a);
      assert.ok((a+.05)/(b+.05) >= ratio, ink+' on '+surface);
    }
    assert.equal(new Set([1,2,3,4,5].map(n=>p['chart-'+n].join(','))).size, 5);
    assert.equal(new Set([0,1,2,3].map(n=>p['player-'+n].join(','))).size, 4);
    assert.ok(p.play[1] > Math.max(p.play[0], p.play[2]), 'the main action is green');
    assert.ok(p.lagoon[2] > p.lagoon[1] && p.lagoon[1] > p.lagoon[0], 'tools use a separate cyan accent');
    assert.ok(luminance(p.recess) < luminance(p.panel) && luminance(p.panel) < luminance(p.raised));
    await page.close();
  }
});
