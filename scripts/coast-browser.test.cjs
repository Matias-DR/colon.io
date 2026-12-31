const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium } = require('playwright-core');

const { roomFixture } = require('./coast-room-fixture.cjs');
const { chooseLanguage: chooseFromSelect } = require('./select-language.cjs');
const moves = new WeakMap();
let web, browser;
before(async () => {
  const { startPrivateRoomServer } = await import('../server/private-room-server.mjs');
  web = await startPrivateRoomServer({ webRoot: resolve(process.env.COLON_WEB_ROOT || 'dist'), matchFactory: assert.fail });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await web?.close(); });

async function open(t, width=1280, stage='opening', prepare) {
  const page = await browser.newPage({ viewport: { width, height: 840 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.clock.install();
  moves.set(page, await roomFixture(page, stage));
  await prepare?.(page);
  await page.goto(web.origin + '/?lang=es');
  await page.locator('#amber-coast[data-room-revision]').waitFor();
  return page;
}

async function menuAction(page, name) {
  await page.locator('.ac-match-bar [aria-haspopup=menu]').click();
  await page.getByRole('menuitem', { name }).click();
}

async function chooseLanguage(page, lang) {
  const menu = page.locator('.ac-match-bar [aria-haspopup=menu]');
  if (await menu.isVisible()) await menu.click();
  await chooseFromSelect(page, lang);
}

async function setMapZoom(page, percent) {
  if (await page.locator('.ac-zoom-trigger').isVisible()) await page.locator('.ac-zoom-trigger').click();
  else await menuAction(page, /Zoom del mapa|Map zoom/);
  await page.getByRole('slider', { name: 'Zoom', exact: true }).fill(String(percent));
  await page.keyboard.press('Escape');
}

test('free troops highlight bases immediately and one carousel confirmation places the chosen count', async t => {
  const page = await open(t, 390, 'conquest-reinforce');
  const sites = page.locator('#coast-map [data-site]');
  const carousel = page.getByRole('region', { name:'Tropas a colocar' });
  const amounts = carousel.locator('[data-slot=carousel-item]');
  const previous = carousel.getByRole('button', { name:'Menos tropas' });
  const next = carousel.getByRole('button', { name:'Más tropas' });
  const place = page.locator('[data-order=reinforce]');
  assert.equal(await page.locator('#coast-command .ac-build, [data-ui=army]').count(), 0);
  assert.deepEqual(await sites.evaluateAll(items=>items.map(el=>el.dataset.site).sort()), ['v31','v54']);
  assert.equal(await sites.locator('.army-ring').count(), 2);
  await page.locator('[data-site=v54]').click();
  assert.equal(await page.locator('#coast-command input[type=range]').count(),0);
  assert.deepEqual(await amounts.allTextContents(), ['1']);
  assert.ok(await previous.isDisabled() && await next.isDisabled());
  await page.locator('[data-ui=army-back]').click();
  await page.locator('[data-site=v31]').press('Enter');
  assert.match(await page.locator('#coast-turn-title').textContent(), /Colocar tropas/);
  assert.deepEqual(await amounts.allTextContents(), ['1','2','3']);
  assert.ok(await next.isDisabled());
  await previous.click();
  assert.equal(await carousel.locator('[aria-current=true]').textContent(), '2');
  await amounts.first().getByRole('button', { name:'1' }).click();
  assert.match(await place.textContent(), /\+1/);
  await carousel.press('ArrowRight');
  await carousel.press('ArrowLeft');
  assert.equal(await carousel.locator('[aria-current=true]').textContent(), '1');
  assert.ok(await previous.isDisabled());
  await next.click();
  assert.match(await place.textContent(), /\+2/);
  assert.equal(await page.locator('[data-army=v31] .army-count').textContent(), '2');
  await place.click();
  await page.locator('[data-army=v31][aria-label*="4 tropas"]').waitFor();
  assert.equal(await page.locator('#coast-log li:has-text("Tropas · #31 +2")').count(),1);
  assert.equal(await sites.count(),2);
  await page.locator('[data-site=v54]').click();
  assert.deepEqual(await amounts.allTextContents(), ['1']);
  await place.click();
  await page.locator('[data-army=v54][aria-label*="6 tropas"]').waitFor();
  assert.equal(await sites.count(),0);
  assert.ok(await page.locator('.ac-roll').isVisible());
});

test('highlighted bases coexist with a full row of special cards and docked dice', async t => {
  const page = await open(t, 1440, 'conquest-hand');
  const hand = page.locator('#coast-hand');
  assert.equal(await hand.locator('[data-card]').count(), 5);
  for (const [width,height] of [[1440,840],[768,840],[568,320],[390,844],[320,568]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const hand = document.querySelector('.ac-hand-region').getBoundingClientRect();
      const dice = document.querySelector('.ac-roll').getBoundingClientRect();
      return dice.bottom <= hand.top || dice.left >= hand.right;
    });
    assert.ok(await hand.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight &&
      [...document.querySelectorAll('#coast-hand [data-resource], #coast-hand [data-card]')].every(item => {
        const box = item.getBoundingClientRect();
        return item.disabled || item.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      })), `full hand at ${width}×${height}`);
  }
  await page.locator('[data-site=v31]').press('Enter');
  assert.ok(await page.locator('#coast-command button:focus').count());
});

test('action card names stay on one line and use an ellipsis when space runs out', async t => {
  const page = await open(t, 320, 'conquest');
  const labels = page.locator('.ac-build > span:nth-child(2)');
  const layout = () => labels.evaluateAll(async items => {
    await document.fonts.ready;
    return items.map(item => {
      const style = getComputedStyle(item);
      return {
        clipped: item.scrollWidth > item.clientWidth,
        ellipsis: style.whiteSpace === 'nowrap' && style.overflowX === 'hidden' && style.textOverflow === 'ellipsis',
      };
    });
  });
  await page.locator('.ac-roll').click();
  await page.locator('[data-build=buy]').waitFor();
  assert.deepEqual(await labels.allTextContents(), ['Camino','Poblado','Ciudad','Especial','Reclutar']);
  assert.ok((await layout()).every(item => item.ellipsis && !item.clipped));
  await page.addStyleTag({ content: '.ac-build > span:nth-child(2) { font-size: 175%; }' });
  assert.ok((await layout()).some(item => item.clipped && item.ellipsis));
  await chooseLanguage(page, 'en');
  assert.equal(await page.locator('[data-build=buy] > span:nth-child(2)').textContent(), 'Special');
});

test('Conquest turn buttons keep one line and ellipsize overflowing labels', async t => {
  const page = await open(t, 320, 'conquest');
  await page.locator('.ac-roll').click();
  const buttons = page.locator('.ac-controlset .ac-actions button');
  await buttons.last().waitFor();
  assert.deepEqual(await buttons.allTextContents(), ['Comerciar', 'Ejército · 2/2', 'Terminar turno →']);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    const labels = await buttons.evaluateAll(async buttons => {
      await document.fonts.ready;
      return buttons.map(button => {
        const label = button.lastChild.nodeType === Node.TEXT_NODE ? button : button.lastElementChild;
        const range = document.createRange();
        range.selectNodeContents(button.lastChild);
        const style = getComputedStyle(label);
        return {
          height: button.offsetHeight,
          lines: new Set([...range.getClientRects()].map(rect => rect.top)).size,
          clipped: label.scrollWidth > label.clientWidth,
          ellipsis: style.overflowX === 'hidden' && style.textOverflow === 'ellipsis',
        };
      });
    });
    assert.deepEqual(labels.map(label => label.lines), [1, 1, 1], String(width));
    assert.ok(labels.every(label => label.height === labels[0].height));
    assert.ok(labels.every(label => !label.clipped || label.ellipsis));
    if (width === 320) assert.ok(labels[2].clipped);
  }
});

test('Conquest distributes troops, recruits and marches from the chart on a phone', async t => {
  const page = await open(t, 390, 'conquest');
  const site = id => page.locator(`#coast-map [data-site="${id}"]`);
  const selectors = page.locator('.ac-orders select, .ac-orders [role="combobox"]');
  assert.equal(await selectors.count(), 0);
  await site('v31').focus();
  await page.keyboard.press('Enter');
  const place = page.locator('[data-order="reinforce"]');
  assert.equal(await page.locator('[data-slot=carousel-item][aria-current=true]').textContent(), '1');
  assert.match(await place.textContent(), /\+1/);
  await place.click();
  await page.locator('[data-army="v31"][aria-label*="3 tropas"]').waitFor();
  assert.match(await page.locator('#coast-log li').first().textContent(), /Tropas · #31 \+1/);
  await page.locator('.ac-roll').click();
  const recruit = page.locator('.ac-builds .ac-build[data-build="recruit"]');
  await page.locator('[data-build="road"]').waitFor();
  assert.equal(await recruit.count(), 1);
  assert.match(await recruit.textContent(), /Reclutar/);
  assert.equal(await recruit.locator('small .ac-icon').count(), 2);
  await recruit.press('Enter');
  const highlighted = () => page.locator('#coast-map [data-site]').evaluateAll(sites => sites.map(el => el.dataset.site).sort());
  assert.deepEqual(await highlighted(), ['v31', 'v54']);
  await site('v54').click();
  assert.equal(await page.locator('[data-order="recruit"]').count(), 1);
  await page.locator('[data-ui="army-back"]').click();
  assert.match(await page.locator('.ac-orders strong').first().textContent(), /Elige una base para reclutar/);
  assert.deepEqual(await highlighted(), ['v31', 'v54']);
  await site('v31').click();
  await page.locator('[data-order="recruit"]').click();
  await page.locator('[data-army="v31"][aria-label*="5 tropas"]').waitFor();
  assert.ok(await recruit.isDisabled());
  await page.locator('[data-ui="army"]').click();
  assert.equal(await selectors.count(), 0);
  await site('v31').click();
  assert.equal(await selectors.count(), 0);
  assert.equal(await page.locator('.ac-quantity').count(), 0);
  await site('t6').click();
  const carousel = page.getByRole('region', { name:'Tropas a enviar' });
  const selected = carousel.locator('[aria-current=true]');
  assert.deepEqual(await carousel.locator('[data-slot=carousel-item]').allTextContents(), ['1','2','3','4','5']);
  assert.equal(await selected.textContent(), '5');
  await carousel.press('ArrowLeft');
  assert.equal(await selected.textContent(), '4');
  await carousel.getByRole('button', {name:'Más tropas'}).click();
  assert.equal(await selected.textContent(), '5');
  await carousel.getByRole('button', {name:'Menos tropas'}).click();
  assert.equal(await selected.textContent(), '4');
  const confirm = page.getByRole('button', { name:'Marcha', exact:true });
  assert.equal(await confirm.locator('svg.lucide-check').count(), 1);
  assert.equal(await confirm.textContent(), '');
  assert.equal(await page.locator('.ac-orders button:not([data-slot=carousel] button)').count(), 2);
  await confirm.click();
  await page.locator('[data-army="t6"][aria-label*="4 tropas"]').waitFor();
  assert.equal(await page.locator('[data-army="t6"] .army-count').textContent(), '4');
  assert.equal(await page.locator('[data-army="v31"] .army-count').textContent(), '1');
  assert.match(await page.locator('[data-army="v31"]').getAttribute('aria-label'), /1 tropa\b/);
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth),true);
});

test('Recruit highlights only the city when four troops are the only affordable option', async t => {
  const page = await open(t, 320, 'conquest-city');
  await chooseLanguage(page, 'en');
  await page.locator('.ac-roll').click();
  const recruit = page.locator('[data-build="recruit"]');
  await recruit.waitFor();
  assert.match(await recruit.textContent(), /Recruit/);
  assert.equal(await recruit.locator('.ac-wheat').textContent(), '2');
  assert.equal(await recruit.locator('.ac-ore').textContent(), '1');
  await recruit.click();
  const site = page.locator('#coast-map [data-site]');
  assert.equal(await site.count(), 1);
  assert.equal(await site.getAttribute('data-site'), 'v31');
  const before = Number(await site.locator('.army-count').textContent());
  await site.click();
  assert.equal(await page.locator('[data-order="recruit"]').count(), 0);
  await page.locator('[data-order="muster"]').click();
  await page.locator(`[data-army="v31"][aria-label*="${before+4} troops"]`).waitFor();
  assert.ok(await recruit.isDisabled());
});

async function islandFrame(page) {
  return page.locator('#coast-map :is([data-tile-id="0"], [data-tile-id="18"])').evaluateAll(tiles =>
    tiles.map(tile => {
      const { x, y, width, height } = tile.getBoundingClientRect();
      return { x, y, width, height };
    }));
}

test('the first Conquest dice keep the framing of the second settlement', async t => {
  const page = await open(t, 676, 'conquest-final-setup');
  await page.setViewportSize({ width:676, height:605 });
  const setup = await islandFrame(page);
  assert.equal(setup.length, 2);
  await page.locator('[data-kind=vertex][data-id="54"]').press('Enter');
  await page.locator('[data-kind=edge][data-id="67"]').press('Enter');
  await page.locator('.ac-roll').waitFor();
  assert.deepEqual(await islandFrame(page), setup);
});

test('opening and closing troop placement preserves the island at the chosen zoom', async t => {
  const page = await open(t, 682, 'conquest');
  await page.setViewportSize({ width:682, height:607 });
  await setMapZoom(page, 126);
  const before = await islandFrame(page);
  await page.locator('[data-site=v31]').click();
  await page.locator('[data-order=reinforce]').waitFor();
  assert.deepEqual(await islandFrame(page), before);
  await page.locator('[data-ui=army-back]').click();
  await page.locator('.ac-roll').waitFor();
  assert.deepEqual(await islandFrame(page), before);
});

test('felt terrain and miniature goods use matching atlas cells without covering the legal sites', async t => {
  const page = await open(t, 1220);
  await page.locator('.tile-wood').first().waitFor();
  const art = await page.evaluate(async () => {
    const dimensions = async selector => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const image = new Image();
      image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    };
    return [await dimensions('.tile-art span'), await dimensions('.map-good')];
  });
  assert.deepEqual(art, [[1152, 768], [768, 512]]);
  for (const [width, height] of [[1220, 790], [390, 740]]) {
    await page.setViewportSize({ width, height });
    const cells = await page.evaluate(() => {
      const cell = el => getComputedStyle(el).backgroundPosition;
      return ['wood', 'brick', 'sheep', 'wheat', 'ore', 'desert'].map(name => {
        const ground = document.querySelector(`.tile-${name} .tile-art span`);
        const goods = [...document.querySelectorAll(`.good-${name}`)];
        return [cell(ground), goods.length > 0 && goods.every(g => cell(g) === cell(ground))];
      });
    });
    assert.deepEqual(cells, ['0% 0%', '50% 0%', '100% 0%', '0% 100%', '50% 100%', '100% 100%'].map(pos => [pos, true]));
    await page.locator('.target-vertex').first().click({ trial: true });
  }
});

test('the wooden trim follows the live edges, counters, ports and legal sites without intercepting play', async t => {
  const page = await open(t, 1220);
  await page.locator('.target-vertex').first().waitFor();
  for (const [host, sprite] of [['.edge', 'rail'], ['.number-token', 'counter'], ['.port', 'counter'], ['.vertex', 'peg']]) {
    const count = await page.locator(host).count();
    assert.ok(count > 0);
    const parts = page.locator(`${host} .joinery.${sprite}`);
    assert.equal(await parts.count(), count, sprite);
    assert.ok(await parts.first().evaluate(async part => {
      const image = new Image();
      image.src = getComputedStyle(part.firstElementChild).backgroundImage.slice(5, -2);
      await image.decode();
      return image.naturalWidth === 3 * image.naturalHeight &&
        getComputedStyle(part).pointerEvents === 'none' && part.getAttribute('aria-hidden') === 'true';
    }));
  }
});

test('opening sites and port badges stay uncovered at default zoom', async t => {
  const page = await open(t, 1220);
  await page.locator('.target-vertex').first().waitFor();
  for (const [width, height] of [[320,568], [360,640], [390,740], [568,320], [1220,790]]) {
    await page.setViewportSize({ width, height });
    const covered = await page.evaluate(() => {
      const sites = [...document.querySelectorAll('.target-vertex, .port, .port-tag')];
      return sites.filter(site => {
        const { x, y, width, height } = site.getBoundingClientRect();
        const host = site.closest('.port') || site;
        const probe = site.matches('.port-tag') ? .85 : .5;
        return !host.contains(document.elementFromPoint(x + width / 2, y + height * probe));
      }).map(site => (site.closest('.port') || site).getAttribute('aria-label'));
    });
    assert.deepEqual(covered, [], `covered at ${width}×${height}`);
  }
});

test('the sea continues behind placement and army controls on compact screens', async t => {
  const page = await open(t, 676, 'conquest');
  assert.equal(await page.locator('.tile-depth').count(), await page.locator('.tile-ground').count(), 'every hex has a shallow raised edge');
  const shore = await page.locator('.shore').evaluate(layer => {
    const cliffs = [...layer.querySelectorAll('.tile-depth')];
    const cells = [...document.querySelectorAll('.tile-ground')];
    return {
      waves: getComputedStyle(layer.closest('.ac-main')).backgroundImage.includes('coast-ocean'),
      rocks: cliffs.every(node => getComputedStyle(node.firstElementChild ?? node).backgroundImage.includes('coast-cliff')),
      decorative: layer.getAttribute('aria-hidden') === 'true' && getComputedStyle(layer).pointerEvents === 'none',
      followsIsland: cells.every(cell => {
        const { x, y, width, height } = cell.getBBox();
        return cliffs.some(node => {
          const box = node.getBBox();
          return box.x <= x && box.y <= y && box.x + box.width >= x + width &&
            box.y + box.height > y + height + 10;
        });
      }),
    };
  });
  assert.deepEqual(shore, { waves:true, rocks:true, decorative:true, followsIsland:true });
  const checkSea = async () => {
    for (const [width, height] of [[676, 594], [390, 844], [568, 320]]) {
      await page.setViewportSize({ width, height });
      const sea = await page.locator('.ac-main').evaluate(main => {
        const style = getComputedStyle(main);
        const probe = document.createElement('span');
        probe.style.backgroundColor = 'var(--sea)';
        probe.style.backgroundImage = 'var(--coast-ocean)';
        main.append(probe);
        const expected = getComputedStyle(probe);
        const result = [style.backgroundColor === expected.backgroundColor,
          style.backgroundImage === expected.backgroundImage && expected.backgroundImage !== 'none'];
        probe.remove();
        return result;
      });
      assert.deepEqual(sea, [true, true], `sea at ${width}×${height}`);
    }
  };
  await checkSea();
  await page.locator('.ac-roll').click();
  await page.locator('[data-ui=army]').click();
  await page.locator('[data-site=v31]').click();
  await page.locator('[data-site=t6]').click();
  await checkSea();
});

test('dice and army orders use the same action column as the build cards', async t => {
  const page = await open(t, 676, 'conquest');
  const centers = async selector => {
    const positions = [];
    for (const [width, height] of [[1440, 840], [676, 594], [390, 844], [568, 320]]) {
      await page.setViewportSize({ width, height });
      const box = await page.locator(selector).boundingBox();
      positions.push(Math.round(box.x + box.width / 2));
    }
    return positions;
  };
  const dice = await centers('.ac-roll');
  await page.locator('.ac-roll').click();
  const builds = await centers('.ac-builds');
  await page.locator('[data-ui=army]').click();
  await page.locator('[data-site=v31]').click();
  await page.locator('[data-site=t6]').click();
  const orders = await centers('.ac-orders');
  assert.deepEqual(dice, builds);
  assert.deepEqual(orders, builds);
});

test('the Army back arrow cancels targeting before or after choosing an origin', async t => {
  const page = await open(t, 390, 'conquest');
  await page.locator('.ac-roll').click();
  const army = page.locator('[data-ui=army]');
  const back = page.getByRole('button', { name: 'Cancelar orden', exact: true });
  const room = page.locator('#amber-coast');
  const revision = await room.getAttribute('data-room-revision');
  const troops = page.locator('[data-army=v31] .army-count');
  const before = await troops.textContent();
  for (const pickOrigin of [false, true]) {
    await army.click();
    if (pickOrigin) await page.locator('[data-site=v31]').click();
    assert.ok(await back.locator('svg.lucide-arrow-left').isVisible());
    assert.equal(await back.textContent(), '');
    await back.click();
    assert.ok(await army.isVisible());
    assert.match(await army.textContent(), /2\/2/);
    assert.equal(await back.count(), 0);
    assert.equal(await page.locator('[data-site], .army-route').count(), 0);
    assert.equal(await troops.textContent(), before);
    assert.equal(await room.getAttribute('data-room-revision'), revision);
  }
});

test('Army highlights only the connecting roads between bases, not a straight line', async t => {
  const page = await open(t, 390, 'conquest-roads');
  await page.locator('.ac-roll').click();
  await page.locator('[data-ui=army]').click();
  await page.locator('[data-site=v31]').click();
  await page.locator('[data-site=v54]').click();
  assert.deepEqual(await page.locator('.edge.army-route .piece-road').evaluateAll(
    roads => roads.map(road => road.dataset.piece)), ['road-33', 'road-71']);
  assert.equal(await page.locator('.army-layer .army-route').count(), 0);
  const widths = await page.locator('.edge.army-route .edge-ink').evaluateAll(
    paths => paths.map(path => parseFloat(getComputedStyle(path).strokeWidth)));
  const roadWidth = await page.locator('[data-piece=road-33]').evaluate(
    road => parseFloat(getComputedStyle(road).strokeWidth));
  assert.ok(widths.length === 2 && widths.every(width => width > roadWidth));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.army-route').count(), 0);
});

test('the Army X cancels the whole order without moving troops or spending an order', async t => {
  const page = await open(t, 390, 'conquest');
  const army = page.locator('[data-ui=army]');
  await page.locator('.ac-roll').click();
  const troops = page.locator('[data-army=v31] .army-count');
  const before = await troops.textContent();
  await army.click();
  await page.locator('[data-site=v31]').click();
  await page.locator('[data-site=t6]').click();
  assert.equal(await page.locator('.army-layer path.army-route').count(), 1);
  await page.locator('[data-slot=carousel]').press('ArrowLeft');
  const cancel = page.locator('.ac-orders button:has(svg.lucide-x)');
  assert.equal(await cancel.getAttribute('aria-label'), 'Cancelar orden');
  assert.equal(await cancel.textContent(), '');
  await cancel.click();
  assert.ok(await army.isVisible());
  assert.match(await army.textContent(), /2\/2/);
  assert.equal(await page.locator('.ac-orders, [data-site], .army-route').count(), 0);
  assert.equal(await troops.textContent(), before);
  assert.equal(await page.locator('[data-army=t6]').count(), 0);
  await army.click();
  assert.ok(await page.locator('[data-site=v31]').isVisible());
});

test('army targeting cancels completely on one unrelated board click at any step, never on panning', async t => {
  const page = await open(t, 1280, 'conquest');
  const map = page.locator('.ac-mapwrap');
  const outside = () => map.click({position:{x:120,y:140}});
  const origin = page.locator('[data-site=v31]');
  const destination = page.locator('[data-site=t6]');
  const army = page.locator('[data-ui=army]');
  await page.locator('.ac-roll').click();
  const troops = page.locator('[data-army=v31] .army-count');
  const before = await troops.textContent();
  const cancelOutside = async () => {
    await outside();
    assert.ok(await army.isVisible());
    assert.match(await army.textContent(), /2\/2/);
    assert.equal(await page.locator('.ac-orders, [data-site], .army-route').count(), 0);
    assert.equal(await troops.textContent(), before);
    assert.equal(await page.locator('[data-army=t6]').count(), 0);
  };
  await army.click();
  const back = page.locator('#coast-command > [data-ui=army-back]:only-child');
  assert.ok(await back.isVisible());
  await origin.click();
  assert.ok(await back.isVisible());
  await page.locator('[data-army=v31] .army-ring').click();
  assert.ok(await destination.isVisible());
  await destination.click();
  await page.locator('[data-slot=carousel]').waitFor();
  await destination.click();
  await page.mouse.move(380, 240);
  await page.mouse.down();
  await page.mouse.move(430, 270, {steps:5});
  await page.mouse.up();
  assert.ok(await page.locator('[data-order=march]').isVisible());
  await cancelOutside();
  await army.click();
  await origin.click();
  await cancelOutside();
  await army.click();
  await cancelOutside();
});

test('an unrelated board click cancels troop placement and recruitment without spending troops or resources', async t => {
  const page = await open(t, 1280, 'conquest');
  const outside = () => page.locator('.ac-mapwrap').click({position:{x:120,y:140}});
  const troops = page.locator('[data-army=v31] .army-count');
  const before = await troops.textContent();
  await page.locator('[data-site=v31]').click();
  await outside();
  assert.ok(await page.locator('.ac-roll').isVisible());
  assert.equal(await troops.textContent(), before);
  await page.locator('.ac-roll').click();
  const afterRoll = await troops.textContent();
  const recruit = page.locator('[data-build=recruit]');
  await recruit.click();
  await page.locator('[data-site=v31]').click();
  await outside();
  assert.equal(await page.locator('.ac-orders, [data-site]').count(), 0);
  assert.ok(await recruit.isEnabled());
  assert.equal(await troops.textContent(), afterRoll);
});

test('an unrelated board click cancels optional construction but not required setup', async t => {
  const setup = await open(t, 1280, 'opening');
  const outside = page => page.locator('.ac-mapwrap').click({position:{x:120,y:140}});
  const choices = setup.locator('#coast-map [data-kind=vertex]');
  const before = await choices.count();
  assert.ok(before > 0);
  await outside(setup);
  assert.equal(await choices.count(), before);
  const page = await open(t, 1280, 'build');
  const city = page.locator('[data-build=city]');
  await city.click();
  await outside(page);
  assert.ok(await city.isVisible());
  assert.ok(await city.isEnabled());
  assert.equal(await page.locator('#coast-map [data-kind]').count(), 0);
});

test('a mandatory reserve stays outside the Army carousel', async t => {
  const page = await open(t, 390, 'conquest-reserve');
  await page.locator('.ac-roll').click();
  await page.locator('[data-ui=army]').click();
  await page.locator('[data-site=t6]').click();
  await page.locator('[data-site=v31]').click();
  const items = page.locator('[data-slot=carousel-item]');
  assert.deepEqual(await items.allTextContents(), ['1','2','3']);
  assert.equal(await page.locator('[data-slot=carousel-item][aria-current=true]').textContent(), '3');
  assert.match(await page.locator('.ac-orders').textContent(), /Tropas a enviar · 1 en reserva/);
  await page.locator('[data-order=march]').click();
  await page.locator('[data-army=t6][aria-label*="1 tropa"]').waitFor();
  assert.equal(await page.locator('[data-army=t6] .army-count').textContent(), '1');
});

test('Army keeps resources in place and clear of order controls on compact screens', async t => {
  const page = await open(t, 390, 'conquest');
  await page.locator('.ac-roll').click();
  const hand = page.locator('#coast-hand');
  for (const [width, height] of [[390, 844], [568, 320], [320, 568], [676, 594]]) {
    await page.setViewportSize({ width, height });
    const before = await hand.boundingBox();
    assert.ok(before);
    const checkHand = async () => {
      assert.deepEqual(await hand.boundingBox(), before, `resources at ${width}×${height}`);
      const controls = await page.locator('#coast-command').boundingBox();
      assert.ok(!controls || controls.y + controls.height <= before.y || controls.x >= before.x + before.width,
        `controls overlap resources at ${width}×${height}`);
    };
    await page.locator('[data-ui=army]').click();
    await checkHand();
    await page.locator('[data-site=v31]').click();
    await checkHand();
    await page.locator('[data-site=t6]').click();
    await page.locator('.ac-orders').waitFor();
    await checkHand();
    await page.keyboard.press('Escape');
  }
});

test('compact screens keep highlighted army sites clear of panels until confirmation', async t => {
  const page = await open(t, 320, 'conquest');
  const army = page.locator('[data-ui="army"]');
  const checkTargets = async () => {
    for (const [width, height] of [[568, 320], [320, 568]]) {
      await page.setViewportSize({ width, height });
      const blocked = await page.locator('#coast-map [data-site]').evaluateAll(sites => sites.filter(site => {
        const box = site.querySelector('.army-ring').getBoundingClientRect();
        return !site.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }).map(site => site.dataset.site));
      assert.deepEqual(blocked, [], `covered board markers at ${width}×${height}`);
    }
  };
  await checkTargets();
  await page.locator('.ac-roll').click();
  await army.click();
  await checkTargets();
  await page.locator('[data-site="v31"]').click();
  assert.equal(await page.locator('[data-order="recruit"]').count(), 0);
  await checkTargets();
  await page.locator('[data-site="t6"]').click();
  await page.locator('[data-slot=carousel]').waitFor();
  await page.locator('.ac-mapwrap').click({ position:{x:8,y:8} });
  assert.ok(await army.isVisible());
  await army.click();
  await page.locator('[data-site="v31"]').press('Enter');
  await page.locator('[data-site="t6"]').press('Space');
  await page.locator('[data-slot=carousel]').waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#coast-hand').isVisible());
  assert.ok(await page.locator('#coast-seats').isVisible());
});

test('Conquest previews exact odds and resolves only on confirmation', async t => {
  const page = await open(t, 1280, 'conquest-battle');
  await page.locator('.ac-roll').click();
  await page.locator('[data-ui="army"]').click();
  await page.locator('[data-site="v31"]').click();
  await page.locator('[data-site="t6"]').click();
  await page.locator('[data-slot=carousel]').press('ArrowLeft');
  assert.equal(await page.locator('[data-slot=carousel-item][aria-current=true]').textContent(), '5');
  assert.match(await page.locator('.ac-army-odds').textContent(), /5 vs 2 · 89[.,]0/);
  assert.match(await page.locator('[data-army="t6"]').getAttribute('aria-label'), /2 tropas/);
  await page.locator('[data-order="attack"]').dblclick();
  await page.locator('#coast-log li:has-text("Ataque")').first().waitFor();
  assert.equal(await page.locator('#coast-log li:has-text("Ataque")').count(),1);
  assert.match(await page.locator('[data-army="t6"]').getAttribute('aria-label'), /2 tropas/);
  await page.reload();
  await page.locator('[data-army="t6"]').waitFor();
  assert.equal(await page.locator('#coast-log li:has-text("Ataque")').count(),1);
});

function preserveModelFrame(page) {
  return page.addInitScript(() => {
    // Only the test needs to read the previous frame between moves.
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return get.call(this, type, type === 'webgl2' ? { ...options, preserveDrawingBuffer:true } : options);
    };
  });
}

test('Conquest renders painted 3D troops on bases and hexes with separate counts and a flat fallback', async t => {
  const page = await open(t, 1280, 'conquest-battle', preserveModelFrame);
  const layer = page.locator('#coast-map canvas.coast-models');
  await layer.waitFor();
  const troops = page.locator('#coast-map [data-piece^="troop-"]');
  assert.equal(await troops.count(), 9);
  assert.equal(await page.locator('[data-army="v31"] .army-count').textContent(), '5');
  assert.equal(await page.locator('[data-army="t6"] .army-count').textContent(), '2');
  const colors = await layer.evaluate(canvas => {
    const bounds = canvas.getBoundingClientRect();
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const ctx = copy.getContext('2d');
    ctx.drawImage(canvas, 0, 0);
    return [...document.querySelectorAll('[data-piece^="troop-"]')].map(piece => {
      const rect = piece.getBoundingClientRect();
      const x = (rect.left + rect.width / 2 - bounds.left) * canvas.width / bounds.width;
      const y = (rect.top + rect.height / 2 - bounds.top) * canvas.height / bounds.height;
      const paint = getComputedStyle(piece).getPropertyValue('--seat').trim();
      const sample = document.createElement('canvas');
      sample.width = sample.height = 1;
      const swatch = sample.getContext('2d');
      swatch.fillStyle = paint;
      swatch.fillRect(0, 0, 1, 1);
      const rgb = [...swatch.getImageData(0, 0, 1, 1).data].slice(0, 3);
      const pixels = ctx.getImageData(x - 8, y - 8, 16, 16).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] === 255 && rgb.every((v, k) => Math.abs(v - pixels[i + k]) < 32)) return paint;
      }
      return null;
    });
  });
  assert.ok(colors.every(Boolean), 'every site has a miniature painted for its owner');
  assert.equal(new Set(colors).size, 4);
  await layer.evaluate(canvas => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await layer.waitFor({ state:'detached' });
  assert.ok(await troops.evaluateAll(items => items.every(el => getComputedStyle(el).opacity === '1')));
});

test('3D miniatures follow the chart through upgrades, zoom and phone layout', async t => {
  const page = await open(t, 1280, 'build', preserveModelFrame);
  const layer = page.locator('#coast-map canvas.coast-models');
  await layer.waitFor();
  async function check() {
    await page.waitForFunction(() => {
      const canvas = document.querySelector('.coast-models');
      return canvas && Math.abs(canvas.width / canvas.height - canvas.clientWidth / canvas.clientHeight) < .01;
    });
    const result = await layer.evaluate(canvas => {
      const bounds = canvas.getBoundingClientRect();
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const ctx = copy.getContext('2d');
      ctx.drawImage(canvas, 0, 0);
      return [...document.querySelectorAll('#coast-map [data-piece]')].filter(piece => {
        const r = piece.getBoundingClientRect();
        const x = (r.left + r.width / 2 - bounds.left) * canvas.width / bounds.width;
        const y = (r.top + r.height / 2 - bounds.top) * canvas.height / bounds.height;
        return getComputedStyle(piece).opacity !== '0' || ctx.getImageData(x, y, 1, 1).data[3] < 128;
      }).map(piece => piece.dataset.piece);
    });
    assert.deepEqual(result, []);
  }
  await check();
  await page.locator('[data-build=city]').click();
  await page.locator('[data-kind=vertex]').first().press('Enter');
  await page.locator('.piece-city').waitFor();
  await setMapZoom(page, 105);
  await page.setViewportSize({ width:390, height:800 });
  await check();
  await layer.evaluate(canvas => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await layer.waitFor({ state:'detached' });
  assert.equal(await page.locator('.piece-city [data-piece]').evaluate(el => getComputedStyle(el).opacity), '1');
});

test('without WebGL the SVG pieces remain playable', async t => {
  const page = await open(t, 390, 'opening', page => page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args);
    };
  }));
  await page.locator('[data-kind=vertex]').first().press('Enter');
  // Read the live SVG in one frame: a room refresh can detach a previously resolved node.
  await page.locator('.piece-settlement [data-piece]').waitFor();
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.piece-settlement [data-piece]')).opacity), '1');
  assert.equal(await page.locator('.coast-models').count(), 0);
});

async function resolveSeven(page) {
  await page.locator('#coast-map [data-id="18"][data-kind=tile]').press('Enter');
  await page.locator('#amber-coast[data-phase=main]').waitFor();
}

test('the language dropdown shows the current language and changes it only on selection', async t => {
  const page = await open(t);
  const picker = page.getByRole('combobox', { name: 'Idioma' });
  assert.equal(await picker.getAttribute('data-slot'), 'select-trigger');
  assert.equal(await picker.textContent(), 'Español');
  await picker.click();
  const list = page.getByRole('listbox');
  await list.waitFor();
  assert.deepEqual(await list.getByRole('option').allTextContents(), ['English', 'Español']);
  await page.keyboard.press('Escape');
  await list.waitFor({ state:'hidden' });
  assert.equal(await picker.textContent(), 'Español');
  await picker.press('Space');
  await list.getByRole('option', { name:'Español' }).waitFor();
  await page.keyboard.press('ArrowUp');
  await list.locator('[role=option]:focus').filter({ hasText:'English' }).waitFor();
  await page.keyboard.press('Enter');
  const translated = page.getByRole('combobox', { name: 'Language' });
  assert.equal(await translated.textContent(), 'English');
  assert.ok(await translated.evaluate(select => select === document.activeElement));
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(new URL(page.url()).searchParams.get('lang'), 'en');
  assert.equal(await page.locator('#amber-coast').getAttribute('data-seed'), 'COBRE-27');
  await page.reload();
  assert.equal(await translated.textContent(), 'English');
});

test('one fixed match header holds table and map controls', async t => {
  const page = await open(t, 1360, 'roll');
  for (const [width,height] of [[1360,601],[320,640],[521,360],[740,360],[960,600],[961,600]]) {
    await page.setViewportSize({width,height});
    const header = page.locator('header.ac-bar');
    assert.equal(await header.evaluate(el => getComputedStyle(el).position), 'fixed');
    const box = await header.boundingBox();
    assert.deepEqual([box.x,box.y,box.width], [0,0,width]);
    assert.ok(box.height <= 56);
    const controls = width <= 960 ? ['[aria-haspopup=menu]'] :
      ['[data-ui=rules]','[data-ui=seed]','.ac-sound-trigger','.ac-zoom-trigger','[data-ui=language]','[data-ui=new]'];
    await header.locator(controls[0]).waitFor();
    assert.equal(await header.locator('button:visible').count(), controls.length);
    let right = 0;
    for (const selector of ['.ac-brand', ...controls]) {
      const item = await header.locator(selector).boundingBox();
      assert.ok(item.x >= right && item.x + item.width <= width && item.y + item.height <= box.height, selector);
      if (selector !== '.ac-brand') {
        assert.ok(Math.abs(item.y + item.height / 2 - box.height / 2) < 2, selector);
        if (selector !== controls[0]) assert.ok(item.x - right <= 32, selector);
      }
      right = item.x + item.width;
    }
    assert.ok(width - right <= 24);
  }
});

test('standings, turn clock and log share the right sidebar despite old positions', async t => {
  const page = await open(t, 1360, 'main', page => page.addInitScript(() =>
    localStorage.setItem('riskon.coast.v1.layout', JSON.stringify({positions:{players:{x:20,y:30},log:{x:40,y:50}}}))));
  const sidebar = page.locator('[data-slot=sidebar][data-side=right]');
  assert.equal(await sidebar.count(), 1);
  for (const [width,height] of [[1360,601],[320,640],[740,360]]) {
    await page.setViewportSize({width,height});
    const box = await sidebar.boundingBox();
    assert.equal(box.x + box.width, width);
    assert.equal(box.y, (await page.locator('.ac-bar').boundingBox()).height);
    assert.ok(box.y + box.height <= height);
    assert.equal(await sidebar.locator('#coast-turn-clock, #coast-seats, #coast-log').count(), 3);
    assert.equal(await sidebar.locator('.ac-grip').count(), 0);
    const players = await sidebar.locator('.ac-players').boundingBox();
    assert.ok((await sidebar.locator('.ac-journal').boundingBox()).y >= players.y + players.height);
  }
});

test('the chart fills the play area behind the docked hand', async t => {
  const page = await open(t, 1280, 'main');
  for (const [width, height] of [[1280,840], [320,640], [740,360]]) {
    await page.setViewportSize({ width, height });
    const bar = await page.locator('.ac-bar').boundingBox();
    const sidebar = await page.locator('.ac-sidebar').boundingBox();
    const playWidth = sidebar.y + sidebar.height === height ? sidebar.x : width;
    for (const selector of ['.ac-mapwrap', '#coast-map', '#coast-map .coast-chart']) {
      assert.deepEqual(await page.locator(selector).boundingBox(), { x:0, y:bar.height, width:playWidth, height:height-bar.height });
    }
    assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]), [width,height]);
    const hand = page.locator('.ac-hand-region');
    const box = await hand.boundingBox();
    assert.deepEqual([box.x, box.y + box.height], [0, height]);
    assert.ok(box.width <= playWidth && box.y >= bar.height);
    assert.equal(await page.locator('[data-widget], .ac-command, .ac-grip').count(), 0);
    await hand.locator('.ac-fold').click({ trial:true });
  }
});

test('dragging the resource heading moves neither the hand nor the chart', async t => {
  const page = await open(t, 1280, 'main');
  const map = page.locator('#coast-map');
  const board = await map.boundingBox();
  const hand = page.locator('.ac-hand-region');
  const start = await hand.boundingBox();
  const heading = await hand.locator('h2').boundingBox();
  await page.mouse.move(heading.x + 8, heading.y + 8);
  await page.mouse.down();
  await page.mouse.move(600, 400, { steps:3 });
  await page.mouse.up();
  assert.deepEqual(await hand.boundingBox(), start);
  assert.deepEqual(await map.boundingBox(), board);
  assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'), 'main');
});

test('panel fold buttons only show a background on hover', async t => {
  const page = await open(t);
  await page.locator('#coast-map [data-kind=vertex]').first().press('Enter');
  await page.locator('#coast-log').waitFor();
  for (const target of ['coast-seats', 'coast-hand', 'coast-log']) {
    const toggle = page.locator(`.ac-fold[aria-controls="${target}"]`);
    const background = () => toggle.evaluate(el => getComputedStyle(el).backgroundColor);
    for (const expanded of ['true', 'false']) {
      await page.mouse.move(0, 0);
      assert.equal(await toggle.getAttribute('aria-expanded'), expanded);
      assert.equal(await background(), 'rgba(0, 0, 0, 0)', target);
      await toggle.hover();
      assert.notEqual(await background(), 'rgba(0, 0, 0, 0)', target);
      await toggle.click();
    }
  }
});

test('the hand ignores saved coordinates and stays docked through folding, turns and resize', async t => {
  const page = await open(t);
  const hand = page.locator('.ac-hand-region');
  await page.evaluate(() => localStorage.setItem('riskon.coast.v1.layout',
    JSON.stringify({ positions:{ hand:{ x:420, y:180 } } })));
  await page.reload();
  const checkDock = async () => {
    const box = await hand.boundingBox();
    assert.deepEqual([box.x, box.y + box.height], [0, page.viewportSize().height]);
  };
  await checkDock();
  await hand.locator('.ac-fold').click();
  assert.equal(await page.locator('#coast-hand').isVisible(), false);
  await checkDock();
  await hand.locator('.ac-fold').click();
  await page.locator('#coast-map [data-kind=vertex]').first().press('Enter');
  await chooseLanguage(page, 'en');
  await checkDock();
  await page.setViewportSize({width:320, height:480});
  await checkDock();
  await page.setViewportSize({width:1280, height:840});
  await checkDock();
});

test('map zoom uses one magnifier button and the same range control as volume', async t => {
  const page = await open(t);
  const zoom = page.locator('.ac-zoom');
  const trigger = zoom.getByRole('button');
  assert.equal(await trigger.count(), 1);
  assert.equal(await trigger.textContent(), '');
  assert.equal(await trigger.locator('svg.lucide-search').count(), 1);
  const appearance = el => {
    const { width, height, padding, backgroundColor, color, border, borderRadius, accentColor } = getComputedStyle(el);
    return { width, height, padding, backgroundColor, color, border, borderRadius, accentColor };
  };
  const sound = page.locator('.ac-sound-trigger');
  assert.deepEqual(await trigger.evaluate(appearance), await sound.evaluate(appearance));
  await sound.click();
  const volume = await page.getByRole('slider', { name: 'Volumen' }).evaluate(appearance);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Zoom del mapa' }).click();
  const range = zoom.locator('input[type=range]');
  assert.deepEqual(await range.evaluate(appearance), volume);
  assert.equal(await zoom.locator('output').innerText(), '100%');
  await range.fill('126');
  assert.equal(await zoom.locator('output').innerText(), '126%');
  await page.keyboard.press('Escape');
  assert.ok(await range.isHidden());
});

test('map zoom adjusts by single points, survives language changes and restores on return', async t => {
  const page = await open(t);
  const zoom = page.locator('.ac-zoom');
  const trigger = zoom.locator('[popovertarget]');
  const slider = zoom.getByRole('slider', { name: 'Zoom', exact: true });
  const chart = page.locator('#coast-map');
  const original = await chart.boundingBox();
  const tile = chart.locator('.tile-ground').first();
  const baseWidth = (await tile.boundingBox()).width;
  await trigger.click();
  assert.equal(await slider.inputValue(), '100');
  await slider.press('ArrowRight');
  assert.equal(await zoom.locator('output').textContent(), '101%');
  assert.ok(Math.abs((await tile.boundingBox()).width / baseWidth - 1.01) < .002);
  await slider.press('End');
  assert.equal(await zoom.locator('output').textContent(), '250%');
  await slider.press('Home');
  assert.equal(await slider.inputValue(), '100');
  await slider.fill('106');
  await page.keyboard.press('Escape');
  await chooseLanguage(page, 'en');
  await page.getByRole('button', { name: 'Map zoom' }).click();
  assert.equal(await slider.inputValue(), '106');
  await page.reload();
  await trigger.click();
  assert.equal(await slider.inputValue(), '106');
  assert.ok(Math.abs((await chart.boundingBox()).width - original.width * 1.06) < 1);
  await slider.press('ArrowLeft');
  assert.equal(await zoom.locator('output').textContent(), '105%');
});

test('the toolbar has no layout reset and panel folds persist across reloads and language changes', async t => {
  const page = await open(t, 320);
  const toolbar = page.locator('.ac-charthead');
  assert.equal(await toolbar.locator('[data-ui=reset-layout]').count(), 0);
  const log = page.locator('[data-panel=log]');
  const found = () => page.locator('#coast-map [data-kind=vertex]').first().press('Enter');
  await found();
  await page.locator('#coast-log').waitFor({state:'attached'});
  const initial = await toolbar.boundingBox();
  const logDefault = await log.boundingBox();
  assert.ok(initial.y + initial.height <= logDefault.y);
  assert.equal(await log.locator('.ac-fold').getAttribute('aria-expanded'), 'false');
  await log.locator('.ac-fold').click();
  const hand = page.locator('.ac-hand-region');
  await hand.locator('.ac-fold').click();
  await page.reload();
  assert.equal(await hand.locator('.ac-fold').getAttribute('aria-expanded'), 'false');
  assert.deepEqual(await toolbar.boundingBox(), initial);
  await page.locator('#coast-log').waitFor({state:'attached'});
  assert.equal(await page.locator('#coast-log').isVisible(), true);
  await chooseLanguage(page, 'en');
  assert.equal(await toolbar.locator('[data-ui=reset-layout]').count(), 0);
  assert.equal(await hand.locator('.ac-fold').getAttribute('aria-expanded'), 'false');
  assert.equal(await log.locator('.ac-fold').getAttribute('aria-expanded'), 'true');
});

test('a room opens on a live Spanish island and accepts a founding by keyboard', async t => {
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

async function holdMove(page) {
  const post = Promise.withResolvers();
  const writes = [];
  await page.route(url => url.pathname === '/api/v1/private-room', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    writes.push(route.request().postDataJSON());
    post.resolve(route);
  });
  return { request:post.promise, writes };
}

test('optimistic founding appears before confirmation, without unlocking or replaying it', async t => {
  const page = await open(t, 390);
  const { request, writes } = await holdMove(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1500));
  const site = page.locator('[data-kind=vertex]').first();
  const vertex = Number(await site.getAttribute('data-id'));
  await site.press('Enter');
  const route = await request;
  const piece = page.locator(`[data-piece="settlement-${vertex}"]`);
  assert.equal(await piece.count(), 1);
  assert.equal(await page.locator('#coast-log li, #coast-map [data-kind]').count(), 0);
  assert.equal(await page.locator('#coast-command').getAttribute('aria-busy'), 'true');
  assert.equal(await page.locator('#amber-coast').getAttribute('data-room-revision'), '1');
  await page.clock.fastForward(400);
  await route.fallback();
  await page.locator('#amber-coast[data-phase=setup-road]').waitFor();
  assert.equal(await piece.evaluate(el => el.style.animationDelay), '-400ms');
  assert.equal(await page.locator('#coast-log li').count(), 1);
  assert.deepEqual(writes, [{ type:'move', action:{ type:'settlement', vertex }, roomId:'fixture', revision:1 }]);
});

test('optimistic city and hand roll back together on a same-revision rejection', async t => {
  const page = await open(t, 1280, 'build');
  const { request } = await holdMove(page);
  const hand = page.locator('#coast-hand');
  const before = await hand.innerText();
  await page.locator('[data-build=city]').click();
  const site = page.locator('[data-kind=vertex]').first();
  const id = await site.getAttribute('data-id');
  await site.press('Enter');
  const route = await request;
  assert.equal(await page.locator(`[data-piece="city-${id}"]`).count(), 1);
  assert.deepEqual(await hand.locator('[data-resource=wheat] b, [data-resource=ore] b').allTextContents(), ['1','1']);
  await route.fulfill({ status:429, json:{ error:'rate_limited' } });
  await page.locator('#coast-command[aria-busy=false]').waitFor({ state:'attached' });
  assert.equal(await hand.innerText(), before);
  assert.equal(await page.locator('.piece-city').count(), 0);
  assert.equal(await page.locator(`[data-piece="settlement-${id}"]`).count(), 1);
  assert.equal(await site.getAttribute('data-id'), id);
});

test('optimistic placement yields to a different move at the next revision', async t => {
  const page = await open(t);
  const { request, writes } = await holdMove(page);
  const sites = page.locator('[data-kind=vertex]');
  const other = Number(await sites.nth(1).getAttribute('data-id'));
  await sites.first().press('Enter');
  const route = await request;
  const proposed = writes[0].action.vertex;
  assert.equal(await page.locator(`[data-piece="settlement-${proposed}"]`).count(), 1);
  moves.get(page)(0, { type:'settlement', vertex:other });
  await route.fulfill({ status:409, json:{ error:'stale_room' } });
  await page.locator('#amber-coast[data-phase=setup-road]').waitFor();
  assert.equal(await page.locator(`[data-piece="settlement-${proposed}"]`).count(), 0);
  assert.equal(await page.locator(`[data-piece="settlement-${other}"]`).count(), 1);
  assert.equal(writes.length, 1);
});

test('optimistic move with a lost reply is reconciled by reading, never resent', async t => {
  const page = await open(t);
  const { request, writes } = await holdMove(page);
  await page.locator('[data-kind=vertex]').first().press('Enter');
  const route = await request;
  assert.equal(await page.locator('.piece-settlement').count(), 1);
  moves.get(page)(0, writes[0].action);
  await route.abort();
  await page.locator('#amber-coast[data-phase=setup-road]').waitFor();
  assert.equal(await page.locator('.piece-settlement').count(), 1);
  assert.equal(await page.locator('#coast-log li').count(), 1);
  assert.equal(writes.length, 1);
});

test('optimistic feedback for a roll never invents dice or a receipt', async t => {
  const page = await open(t, 1280, 'roll');
  const { request, writes } = await holdMove(page);
  const log = page.locator('#coast-log');
  const before = await log.innerText();
  await page.locator('.ac-roll').click();
  const route = await request;
  await page.locator('.ac-roll').evaluate(button => button.click());
  assert.equal(await page.locator('#coast-turn-title').textContent(), 'Enviando jugada…');
  assert.equal(await page.locator('#coast-result').count(), 0);
  assert.equal(await log.innerText(), before);
  await route.fallback();
  await page.locator('#amber-coast[data-phase=robber]').waitFor();
  assert.notEqual(await log.innerText(), before);
  assert.equal(writes.length, 1);
});

for (const stage of ['opening', 'main']) {
  test(`players stay in a single list ${stage === 'main' ? 'with' : 'without'} dice`, async t => {
    const page = await open(t, 840, stage);
    assert.equal(await page.locator('#coast-result').isVisible(), stage === 'main');
    for (const [width, height] of [[840, 640], [844, 390], [320, 640], [600, 640], [1280, 840]]) {
      await page.setViewportSize({ width, height });
      const rows = await page.locator('#coast-seats .ac-seat').evaluateAll(items =>
        items.map(item => item.getBoundingClientRect().toJSON()));
      assert.equal(rows.length, 4);
      for (const [i, row] of rows.entries()) {
        assert.equal(row.left, rows[0].left, `player ${i} at ${width}×${height}`);
        assert.equal(row.width, rows[0].width);
        if (i) assert.ok(row.top >= rows[i-1].bottom);
      }
      if (width <= 600) {
        const toolbar = await page.locator('.ac-charthead').boundingBox();
        assert.ok(toolbar.y + toolbar.height <= rows[0].top);
      }
    }
  });
}

test('individual player cards mark only the current seat with a gold border', async t => {
  const page = await open(t);
  const seats = page.locator('#coast-seats');
  const cards = seats.locator('[data-slot=card]');
  assert.equal(await cards.count(), 4);
  const highlight = await seats.evaluate(list => {
    const swatch = document.createElement('span');
    swatch.style.color = 'var(--gold)';
    list.after(swatch);
    const color = getComputedStyle(swatch).color;
    swatch.remove();
    return color;
  });
  async function checkCards(active) {
    assert.equal(await page.locator('.ac-players h2').innerText(), active === 0 ? 'Ubica un poblado' : 'Turno de Mar');
    const styles = await cards.evaluateAll(items => items.map(item => {
      const css = getComputedStyle(item);
      return { width: css.borderWidth, color: css.borderColor, style: css.borderStyle };
    }));
    assert.equal(await seats.locator('[aria-current=true]').count(), 1);
    assert.equal(await seats.locator('[aria-current=true] strong').innerText(), active === 0 ? 'Tú' : 'Mar');
    for (const [id, card] of styles.entries()) {
      assert.equal(card.style, 'solid');
      if (id === active) {
        assert.equal(card.color, highlight);
        assert.ok(parseFloat(card.width) >= 2);
      } else {
        assert.notEqual(card.color, highlight);
      }
    }
  }
  await checkCards(0);
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  await page.locator('#coast-map [data-kind=edge]').first().click();
  await page.locator('#amber-coast[data-actor="1"]').waitFor();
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
  await page.locator('#amber-coast[data-actor="1"]').waitFor();
  assert.equal(await desk.locator('h2').count(), 0);
  assert.equal(await page.locator('[data-ui="advance"]').count(), 0);
  assert.equal(await desk.isVisible(), false);
  assert.equal(await map.locator('[data-kind]').count(), 0);
  await page.clock.fastForward(2500);
  assert.equal(await page.locator('#amber-coast').getAttribute('data-phase'), 'setup-settlement');
});

test('the seed button briefly replaces the question mark only after copying the seed', async t => {
  const page = await open(t);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(value) {
        if (window.copiedSeed) throw new Error('Clipboard blocked');
        await new Promise(resolve => { window.confirmCopy = resolve; });
        window.copiedSeed = value;
      },
    } });
  });
  const seed = page.locator('[data-ui=seed]');
  const question = seed.locator('.ac-icon');
  const check = seed.locator('svg.lucide-check');
  const before = await seed.boundingBox();
  await seed.click();
  assert.equal(await check.isVisible(), false);
  assert.equal(await page.evaluate(() => typeof window.confirmCopy), 'function');
  await page.evaluate(() => window.confirmCopy());
  assert.equal(await page.evaluate(() => window.copiedSeed), 'COBRE-27');
  assert.ok(await check.isVisible());
  assert.ok(await question.isHidden());
  assert.deepEqual(await seed.boundingBox(), before);
  await check.waitFor({ state: 'hidden', timeout: 3000 });
  assert.ok(await question.isVisible());
  await seed.press('Enter');
  assert.ok(await check.isHidden());
  assert.ok(await question.isVisible());
  assert.match(await page.locator('#coast-seed').innerText(), /COBRE-27/);
});

test('the mobile match menu has one shadcn language Select with keyboard navigation', async t => {
  const page = await open(t, 320);
  const trigger = page.getByRole('button', { name: 'Menú de la partida' });
  await trigger.press('Enter');
  const menu = page.getByRole('menu');
  const picker = menu.getByRole('combobox', { name: 'Idioma' });
  assert.equal(await picker.count(), 1);
  assert.equal(await picker.getAttribute('data-slot'), 'select-trigger');
  assert.equal(await picker.textContent(), 'Español');
  assert.equal(await menu.getByRole('menuitem', { name: /English|Español/ }).count(), 0);
  const row = menu.getByRole('group').filter({ has: page.getByRole('combobox') });
  assert.equal(await row.innerText(), 'Español');
  assert.ok(await row.locator('svg.lucide-languages').isVisible());
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowUp');
  await menu.locator('[role=combobox]:focus').waitFor();
  await page.keyboard.press('Enter');
  const list = page.getByRole('listbox');
  await list.waitFor();
  assert.deepEqual(await list.getByRole('option').allTextContents(), ['English', 'Español']);
  await page.keyboard.press('Escape');
  await list.waitFor({ state:'hidden' });
  assert.ok(await menu.isVisible());
  assert.equal(await picker.textContent(), 'Español');
  await picker.press('Space');
  await list.waitFor();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.locator('html[lang=en]').waitFor();
  await menu.waitFor({ state:'hidden' });
  assert.equal(await page.locator('#amber-coast').getAttribute('data-seed'), 'COBRE-27');
  await page.getByRole('button', { name:'Match menu' }).click();
  const translated = menu.getByRole('combobox', { name:'Language' });
  assert.equal(await translated.textContent(), 'English');
  assert.equal(await row.innerText(), 'English');
});

test('the mobile match menu exposes every tool and keeps leaving behind confirmation', async t => {
  const page = await open(t, 320);
  const trigger = page.getByRole('button', { name: 'Menú de la partida' });
  assert.ok(await trigger.isVisible());
  await trigger.press('Enter');
  const menu = page.getByRole('menu');
  assert.equal(await menu.getAttribute('data-slot'), 'dropdown-menu-content');
  assert.match(await menu.innerText(), /COBRE-27/);
  assert.doesNotMatch(await menu.innerText(), /Nueva isla/);
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async value => { window.copiedSeed = value; } },
  }));
  await menuAction(page, /Copiar semilla/);
  assert.equal(await page.evaluate(() => window.copiedSeed), 'COBRE-27');
  await page.keyboard.press('Escape');
  await setMapZoom(page, 126);
  assert.equal(await page.locator('.ac-zoom output').textContent(), '126%');
  await menuAction(page, 'Reglas');
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /Cómo se juega/);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await chooseLanguage(page, 'en');
  await page.locator('.ac-match-bar [aria-haspopup=menu]:focus').waitFor();
  await page.setViewportSize({ width: 568, height: 320 });
  await menuAction(page, 'Leave room');
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /Leave the private room/);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#amber-coast').getAttribute('data-seed'), 'COBRE-27');
});

test('the log appears only after a move and panels omit numbered subtitles, round badge and speed toggle', async t => {
  const page = await open(t);
  const deskHeader = page.locator('.ac-side-head, #coast-round, #coast-command .ac-kicker');
  assert.equal(await deskHeader.count(), 0);
  const journal = page.locator('.ac-journal, #coast-log, .ac-log-empty');
  assert.equal(await journal.count(), 0);
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  await page.locator('#coast-log').waitFor();
  for (const [lang, headings] of [['es', ['Tus recursos','Ubica un camino','Bitácora']], ['en', ['Your resources','Place a road','Voyage log']]]) {
    await chooseLanguage(page, lang);
    assert.equal(await deskHeader.count(), 0);
    assert.equal(await page.locator('#coast-command').isVisible(), false);
    assert.ok(await page.locator('#coast-map [data-kind=edge]').count() > 0);
    assert.deepEqual(await page.locator('.ac-hand h2, .ac-players h2, .ac-journal h2').allTextContents(), headings);
    assert.equal(await page.locator('.ac-hand .ac-kicker, .ac-players .ac-kicker, .ac-journal .ac-kicker, [data-ui=speed]').count(), 0);
    assert.equal(await page.locator('#coast-log li').count(), 1);
  }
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
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#coast-map')?.style.transform === 'translate(0px, 0px)');
  await page.locator('#coast-map [data-kind="vertex"][data-id]').first().click();
  await page.waitForFunction(() => document.querySelector('#amber-coast').dataset.phase === 'setup-road');
  await setMapZoom(page, 150);
  const wrap = page.locator('.ac-mapwrap');
  const scrollbarWidth = () => wrap.evaluate(e => getComputedStyle(e).scrollbarWidth);
  const frameWidth = () => wrap.evaluate(e => getComputedStyle(e, '::after').borderWidth);
  assert.equal(await frameWidth(), '0px', 'zooming must not draw a frame over the sea');
  assert.equal(await scrollbarWidth(), 'none');
  const scrollPosition = () => wrap.evaluate(e => [e.scrollLeft, e.scrollTop]);
  const [left, top] = await scrollPosition();
  const box = await wrap.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 58, box.y + box.height / 2 + 34, {steps: 5});
  assert.equal(await scrollbarWidth(), 'none');
  await page.mouse.up();
  const [newLeft, newTop] = await scrollPosition();
  assert.notEqual(newLeft, left, 'zoomed drag should pan horizontally');
  assert.notEqual(newTop, top, 'zoomed drag should pan vertically');
  await setMapZoom(page, 100);
  assert.equal(await frameWidth(), '0px');
  assert.equal(await scrollbarWidth(), 'none');
  assert.equal((await page.locator('#coast-map').boundingBox()).width, before.width);
});

test('special cards share the resource hand without scrolling or covering turn actions', async t => {
  const page = await open(t, 320, 'monopoly');
  const command = page.locator('#coast-command');
  const hand = page.locator('#coast-hand');
  for (const [width, height] of [[320, 640], [640, 320], [670, 700], [844, 390], [1280, 620], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => {
      const actions = document.querySelector('#coast-command').getBoundingClientRect();
      const hand = document.querySelector('.ac-hand-region').getBoundingClientRect();
      return actions.bottom <= hand.top || actions.left >= hand.right;
    });
    assert.deepEqual(await command.evaluate(el => [
      getComputedStyle(el).overflow, el.scrollHeight <= el.clientHeight, el.scrollWidth <= el.clientWidth,
    ]), ['visible', true, true]);
    assert.equal(await hand.locator('[data-card]').count(), 5);
    assert.equal(await hand.locator('[data-card=vp]').isDisabled(), true);
    const cards = await hand.locator('[data-resource], [data-card]').evaluateAll(items => items.map(item => {
      const icon = item.querySelector('.ac-icon');
      const box = item.getBoundingClientRect();
      const art = icon.getBoundingClientRect();
      const style = getComputedStyle(icon);
      return {
        shape: { x:box.x, width:box.width, height:box.height, iconWidth:art.width, iconHeight:art.height },
        sprite: style.backgroundImage === 'none' ? null : style.backgroundImage + style.backgroundPosition,
        count: item.querySelector('b').textContent,
      };
    }));
    assert.deepEqual(cards.slice(5).map(card => card.shape), cards.slice(0,5).map(card => card.shape));
    const specials = cards.slice(5);
    assert.ok(specials.every(card => card.sprite && card.shape.iconWidth > 0));
    assert.equal(new Set(specials.map(card => card.sprite)).size, 5);
    assert.deepEqual(specials.map(card => card.count), ['2', '1', '1', '1', '1']);
    assert.equal(await hand.evaluate(el => [el, ...el.querySelectorAll('[data-card]')].every(card =>
      card.scrollWidth <= card.clientWidth && card.scrollHeight <= card.clientHeight)), true);
    assert.equal(await page.locator('#coast-command button, #coast-hand [data-card]').evaluateAll(items =>
      items.every(item => {
        const box = item.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width/2, box.y + box.height/2);
        return item.contains(hit) || item.disabled;
      })), true, `unobstructed controls at ${width}×${height}`);
  }
});

test('Monopoly explains what every rival gives up in both languages', async t => {
  const page = await open(t, 360, 'monopoly');
  await page.locator('[data-card=monopoly]').click();
  const form = page.locator('#coast-card');
  assert.match(await form.innerText(), /Elige un recurso\. Tus rivales te darán todas sus cartas de ese tipo\./);
  await page.keyboard.press('Escape');
  await chooseLanguage(page, 'en');
  await page.locator('[data-card=monopoly]').click();
  assert.match(await form.innerText(), /Choose a resource\. Your opponents give you all their cards of that type\./);
});

test('Monopoly shows five illustrated cards and submits only the confirmed resource', async t => {
  const page = await open(t, 320, 'monopoly');
  await page.locator('[data-card=monopoly]').click();
  const form = page.locator('#coast-card');
  assert.equal(await form.getByRole('combobox').count(), 0);
  assert.equal(await form.getByRole('radio').count(), 5);
  const submit = form.getByRole('button', { name:'Jugar carta' });
  assert.ok(await submit.isDisabled());
  assert.equal(await form.evaluate(el => el.checkValidity()), false);
  for (const name of ['Madera', 'Ladrillo', 'Lana', 'Trigo', 'Mineral']) {
    const card = form.locator('label').filter({ hasText:name });
    assert.ok(await card.locator('.ac-icon').isVisible());
    assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  assert.ok(await page.locator('#coast-dialog').evaluate(el => el.scrollWidth <= el.clientWidth));
  await form.getByRole('radio', { name:'Madera' }).click();
  await form.getByRole('radio', { name:'Mineral' }).click();
  assert.ok(await form.getByRole('radio', { name:'Mineral' }).isChecked());
  assert.equal(await form.getByRole('radio', { checked:true }).count(), 1);
  assert.equal(await form.evaluate(el => el.checkValidity()), true);
  const sent = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/api/v1/private-room'));
  await submit.click();
  assert.deepEqual((await sent).postDataJSON().action, { type:'monopoly', resource:'ore' });
  await form.waitFor({ state:'hidden' });
});

test('Year of Plenty still requires a pair and submits the chosen resources', async t => {
  const page = await open(t, 360, 'monopoly');
  await page.locator('[data-card=plenty]').click();
  const form = page.locator('#coast-card');
  const picker = form.getByRole('combobox', { name: 'Elige recursos' });
  assert.equal(await picker.getAttribute('data-slot'), 'select-trigger');
  assert.equal(await form.evaluate(el => el.checkValidity()), false);
  await picker.click();
  await page.getByRole('option', { name:'Madera + Ladrillo', exact:true }).click();
  assert.equal(await form.evaluate(el => el.checkValidity()), true);
  const sent = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/api/v1/private-room'));
  await form.locator('[type=submit]').click();
  assert.deepEqual((await sent).postDataJSON().action, { type:'plenty', first:'wood', second:'brick' });
  await form.waitFor({ state:'hidden' });
});

test('building and special choices use the resource card layout and keep their costs and counts', async t => {
  const page = await open(t, 1440, 'build');
  const builds = page.locator('[data-build]');
  assert.deepEqual(await builds.evaluateAll(cards => cards.map(card =>
    [...card.querySelectorAll('.ac-cost')].map(cost => cost.title))), [
    ['1 Madera','1 Ladrillo'], ['1 Madera','1 Ladrillo','1 Lana','1 Trigo'],
    ['2 Trigo','3 Mineral'], ['1 Lana','1 Trigo','1 Mineral'],
  ]);
  const special = page.locator('[data-build=buy]');
  assert.equal(await special.locator('span:nth-child(2)').first().textContent(), 'Especial');
  await special.click();
  assert.equal(await page.locator('[data-ui=dev] b').innerText(), '1');
  assert.match(await page.locator('#coast-log li').first().textContent(), /Compra: Especial/);
  const cards = page.locator('[data-build], [data-ui=dev]');
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height:720 });
    assert.equal(await cards.evaluateAll(items => {
      const resource = document.querySelector('#coast-hand [data-resource]');
      const reference = getComputedStyle(resource);
      const resourceArt = resource.querySelector('.ac-icon').getBoundingClientRect();
      return items.length === 5 && items.every(item => {
        const style = getComputedStyle(item);
        const art = item.querySelector('.ac-icon').getBoundingClientRect();
        const aligned = item.hasAttribute('data-card')
          ? item.offsetWidth === resource.offsetWidth && item.offsetHeight === resource.offsetHeight &&
            art.width === resourceArt.width && art.left === resourceArt.left
          : art.width >= 28 && Math.abs(art.left + art.width/2 - item.getBoundingClientRect().left - item.offsetWidth/2) < 1;
        return style.borderTopWidth === reference.borderTopWidth && style.borderRadius === reference.borderRadius &&
          style.backgroundImage.includes('gradient') && aligned &&
          item.scrollWidth <= item.clientWidth && item.scrollHeight <= item.clientHeight;
      });
    }), true);
  }
});

test('the roll shows only loose dice in the action area, above the hand on phones', async t => {
  const page = await open(t, 1440, 'roll');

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
  assert.ok(desktop.x > 720 && desktop.y > 840 * .75 && desktop.width < 180);
  await roll.hover();
  assert.deepEqual(await frame(), bare);
  for (const [width,height] of [[1360,601],[844,390],[640,320]]) {
    await page.setViewportSize({width,height});
    const box = await roll.boundingBox();
    assert.ok(box.x > width/2 && box.y + box.height > height * .85);
    await roll.click({trial:true});
  }
  await page.setViewportSize({ width:320, height:640 });
  const mobile = await roll.boundingBox();
  const hand = await page.locator('.ac-hand-region').boundingBox();
  assert.ok(Math.abs(mobile.x + mobile.width / 2 - 160) < 1);
  assert.ok(mobile.y + mobile.height <= hand.y);
  await roll.locator('.ac-die').first().click();
  await page.locator('#coast-result .ac-die').first().waitFor();
  assert.equal(await roll.count(), 0);
  assert.match(await page.locator('#coast-live').innerText(), /Tirada: 3 \+ 4 = 7/);
});

// Placement now starts at input, not at the response. Freeze both the JS
// timestamp used on redraw and CSS playback while we sample the keyframes.
async function freezePlacement(page) {
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1500));
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = '.coast-chart .is-placing { animation-play-state: paused !important; }';
    document.head.append(style);
  });
}

async function checkTargetPulse(page, selector) {
  const targets = page.locator(selector);
  await targets.first().waitFor();
  const count = await targets.count();
  const pulsing = await page.locator('#coast-map').evaluate(map =>
    map.getAnimations({ subtree:true }).filter(a => a.animationName === 'ac-target-pulse').length);
  assert.equal(pulsing, count, 'only current choices should pulse');
  const samples = await targets.evaluateAll(nodes => nodes.map(node => {
    const pulse = node.getAnimations().find(a => a.animationName === 'ac-target-pulse');
    if (!pulse) return false;
    const { duration, iterations } = pulse.effect.getTiming();
    pulse.currentTime = 0;
    const low = Number(getComputedStyle(node).strokeOpacity);
    pulse.currentTime = duration / 2;
    return iterations === Infinity && Number(getComputedStyle(node).strokeOpacity) > low;
  }));
  assert.ok(samples.every(Boolean));
}

test('target pulse follows opening sites and roads, with a steady reduced-motion outline', async t => {
  const page = await open(t, 390);
  const site = page.locator('.target-vertex').first();
  assert.ok(await site.evaluate(el => Number(getComputedStyle(el).strokeOpacity) >= .7));
  assert.equal(await site.evaluate(el => getComputedStyle(el).animationName), 'none');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await checkTargetPulse(page, '.vertex-dot + .target-vertex');
  await site.press('Enter');
  await checkTargetPulse(page, '.target-edge');
});

test('target pulse marks the legal site after selecting the settlement card', async t => {
  const page = await open(t, 1280, 'expansion');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.locator('[data-build=settlement]').click();
  await checkTargetPulse(page, '.vertex-dot + .target-vertex[data-id="19"]');
});

test('target pulse surrounds only upgradeable houses and stops on cancel', async t => {
  const page = await open(t, 1280, 'build');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.locator('[data-build=city]').click();
  await checkTargetPulse(page, '.piece-settlement.seat-0 + .target-vertex');
  await page.locator('.ac-mapwrap').click({ position:{ x:120, y:140 } });
  assert.equal(await page.locator('.target-vertex').count(), 0);
});

test('target pulse marks available reinforcement rings', async t => {
  const page = await open(t, 390, 'conquest-reinforce');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await checkTargetPulse(page, '[data-site] .army-ring');
});

async function checkPlacement(piece, motion) {
  const result = await piece.evaluate((el, motion) => {
    const animations = el.getAnimations({ subtree: true });
    const animation = animations.find(a => a.animationName === motion);
    if (!animation) return animations.map(a => a.animationName);
    const { duration } = animation.effect.getTiming();
    const target = animation.effect.target;
    const sample = progress => {
      animation.currentTime = progress * duration;
      const { transform, strokeDashoffset, filter } = getComputedStyle(target);
      return { transform, strokeDashoffset, filter };
    };
    return { duration, midway:sample(.45), landed:sample(1) };
  }, motion);
  assert.ok(result.duration >= 1000, `Expected a readable ${motion} animation: ${JSON.stringify(result)}`);
  const property = motion === 'ac-place-road' ? 'strokeDashoffset' : motion === 'ac-place-glow' ? 'filter' : 'transform';
  assert.notEqual(result.midway[property], result.landed[property]);
  assert.equal(result.landed.transform, 'none');
  if (motion === 'ac-place-glow') assert.equal(result.midway.transform, 'none');
}

test('placement: a house lands on a phone', async t => {
  const page = await open(t, 390);
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await freezePlacement(page);
  await page.locator('[data-kind=vertex]').first().press('Enter');
  await page.locator('#amber-coast[data-phase=setup-road]').waitFor();
  await checkPlacement(page.locator('.piece-settlement'), 'ac-place-house');
});

test('placement: the road draws in without restarting the house landing', async t => {
  const page = await open(t);
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await freezePlacement(page);
  await page.locator('[data-kind=vertex]').first().press('Enter');
  await page.locator('.piece-settlement').waitFor();
  await page.clock.fastForward(400);
  await page.locator('[data-kind=edge]').first().press('Enter');
  await page.locator('#amber-coast[data-actor="1"]').waitFor();
  await checkPlacement(page.locator('.piece-road'), 'ac-place-road');
  const delay = await page.locator('.piece-settlement').evaluate(el =>
    el.getAnimations({ subtree:true })[0]?.effect.getTiming().delay);
  assert.equal(delay, -400);
});

test('placement: only the upgraded city rises, not the existing pieces', async t => {
  const page = await open(t, 1280, 'build');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.locator('[data-build=city]').click();
  await freezePlacement(page);
  await page.locator('[data-kind=vertex]').first().press('Enter');
  await page.locator('#coast-command[aria-busy=false]').waitFor({ state:'attached' });
  await checkPlacement(page.locator('.piece-city'), 'ac-place-city');
  assert.equal(await page.locator('.piece-settlement, .piece-road, .robber').evaluateAll(
    els => els.flatMap(el => el.getAnimations({ subtree:true })).length), 0);
});

test('placement: reduced motion highlights the new piece in place', async t => {
  const page = await open(t);
  await freezePlacement(page);
  await page.locator('[data-kind=vertex]').first().press('Enter');
  await page.locator('#amber-coast[data-phase=setup-road]').waitFor();
  await checkPlacement(page.locator('.piece-settlement'), 'ac-place-glow');
});

test('discard opens a folded resource hand on mobile and restores it after confirmation', async t => {
  const page = await open(t, 320, 'discard', page => page.addInitScript(() => {
    localStorage.setItem('riskon.coast.v1.layout', JSON.stringify({ folded:{ hand:true } }));
  }));
  const hand = page.locator('#coast-hand');
  assert.equal(await hand.isVisible(), true);
  const heading = page.locator('.ac-hand h2');
  assert.equal(await heading.textContent(), 'Descarta 4 recursos');
  for (let i = 0; i < 3; i++) await hand.locator('[data-resource=wood]').click();
  await page.setViewportSize({ width:640, height:320 });
  await hand.locator('[data-resource=wood]').click();
  await hand.getByRole('button', { name:'Descartar', exact:true }).click();
  await page.locator('#amber-coast[data-phase=robber]').waitFor();
  assert.equal(await hand.isVisible(), false);
  assert.equal(await heading.textContent(), 'Tus recursos');
  await page.setViewportSize({ width:320, height:640 });
  await page.locator('.ac-hand .ac-fold').click();
  assert.equal(await hand.locator('[data-resource=wood] b').textContent(), '0');
});

test('discard, robber placement and theft show the next action without stealing pointer input', async t => {
  const page = await open(t, 1280, 'discard');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  const title = page.locator('#coast-turn-title');
  const hand = page.locator('#coast-hand');
  const card = resource => hand.locator(`[data-resource=${resource}]`);
  const submit = hand.getByRole('button', { name:'Descartar', exact:true });
  const revision = () => page.locator('#amber-coast').getAttribute('data-room-revision').then(Number);
  const before = await revision();
  assert.equal(await title.textContent(), 'Descarta 4 cartas');
  assert.equal(await page.locator('#coast-command button').count(), 0);
  assert.ok(await card('sheep').isDisabled());
  await card('brick').click();
  assert.ok(await card('brick').isDisabled());
  await card('wood').press('Enter');
  await card('wood').press('Space');
  assert.match(await hand.getByRole('status').textContent(), /3\s*\/\s*4/);
  assert.ok(await submit.isDisabled());
  await card('ore').click();
  assert.ok(await card('wheat').isDisabled());
  await hand.getByRole('button', { name:/Quitar.*Mineral/ }).click();
  assert.ok(await submit.isDisabled());
  await card('wheat').click();
  assert.equal(await revision(), before);
  await submit.click();
  await page.locator('#amber-coast[data-phase=robber]').waitFor();
  assert.equal(await revision(), before + 1);
  assert.equal(await hand.locator('button').count(), 0);
  assert.deepEqual(await hand.locator('[data-resource] b').allTextContents(), ['2','0','0','1','2']);
  const tile = page.locator('#coast-map [data-id="18"][data-kind=tile]');
  await tile.hover();
  assert.equal(await title.textContent(), 'Coloca al pirata');
  const pointer = page.locator('.ac-robber-pointer');
  const rect = await tile.boundingBox();
  for (const x of [Math.floor(rect.x + rect.width/2), 550]) {
    await page.mouse.move(x, 410);
    const box = await pointer.boundingBox();
    assert.ok(box && Math.abs(box.x - x) < 20 && Math.abs(box.y - 410) < 40);
  }
  assert.equal(await pointer.evaluate(el => getComputedStyle(el).backgroundImage),
    await page.locator('.mark-robber').first().evaluate(el => getComputedStyle(el).backgroundImage));
  await freezePlacement(page);
  await tile.click();
  await page.locator('#amber-coast[data-phase=main]').waitFor();
  assert.equal(await pointer.isVisible(), false);
  await checkPlacement(page.locator('[data-tile-id="18"] .robber'), 'ac-place-robber');
  assert.equal(await title.textContent(), 'Construye, comercia o termina el turno');
  assert.match(await page.locator('#coast-log').textContent(), /Movimiento del pirata/);
  await chooseLanguage(page, 'en');
  assert.match(await page.locator('#coast-log').textContent(), /Moved the pirate/);
});

test('placing the robber with one target completes the theft in one move', async t => {
  const page = await open(t, 1280, 'roll');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.locator('.ac-roll').click();
  const board = page.locator('#amber-coast');
  await page.locator('#amber-coast[data-phase=robber]').waitFor();
  await checkTargetPulse(page, '.target-tile');
  const before = Number(await board.getAttribute('data-room-revision'));
  await page.locator('#coast-map [data-id="18"][data-kind=tile]').click();
  await page.locator('#amber-coast[data-phase=main]').waitFor();
  assert.equal(Number(await board.getAttribute('data-room-revision')), before + 1);
  const flights = await harvestFlights(page);
  assert.deepEqual(flights.map(f => [f.tile, f.resource]), [['18', 'wheat']]);
  checkFlight(flights[0], 'ac-throw');
});

test('placing the robber without stealing a card shows no resource flight', async t => {
  const page = await open(t, 1280, 'roll');
  await page.locator('.ac-roll').click();
  await page.locator('#coast-map [data-id="2"][data-kind=tile]').click();
  await page.locator('#amber-coast[data-phase=main]').waitFor();
  assert.equal(await page.locator('[data-harvest-tile]').count(), 0);
});

test('two robber targets have the same outline and shadow as Trade', async t => {
  const page = await open(t, 1280, 'roll');
  await page.locator('.ac-roll').click();
  await page.locator('#coast-map [data-id="8"][data-kind=tile]').click();
  await page.locator('#amber-coast[data-phase=steal]').waitFor();
  assert.equal(await page.locator('#coast-turn-title').textContent(), 'Elige a quién robar');
  const targets = page.locator('#coast-command [data-ui=act]');
  assert.deepEqual(await targets.allTextContents(), ['Mar', 'Luz']);
  const outline = button => {
    const style = getComputedStyle(button);
    return [style.border, style.boxShadow];
  };
  const borders = await Promise.all([targets.first().evaluate(outline), targets.last().evaluate(outline)]);
  assert.equal(await page.locator('[data-harvest-tile]').count(), 0);
  await targets.last().press('Enter');
  await page.locator('#amber-coast[data-phase=main]').waitFor();
  const flights = await harvestFlights(page);
  assert.deepEqual(flights.map(f => [f.tile, f.resource]), [['8', 'wheat']]);
  checkFlight(flights[0], 'ac-glide');
  const trade = await page.locator('#coast-command [data-ui=trade]').evaluate(outline);
  assert.deepEqual(borders, [trade, trade]);
});

test('ready dice bounce until hover and resume on leaving unless motion is reduced', async t => {
  const page = await open(t, 1280, 'roll');
  const roll = page.locator('.ac-roll');
  const bouncing = () => roll.locator('.ac-die').evaluateAll(dice =>
    dice.map(die => die.getAnimations().some(a => a.effect.getTiming().iterations === Infinity)));
  assert.deepEqual(await bouncing(), [false,false]);
  await page.emulateMedia({ reducedMotion:'no-preference' });
  assert.deepEqual(await bouncing(), [true,true]);
  await roll.hover();
  assert.deepEqual(await bouncing(), [false,false]);
  await page.mouse.move(0,0);
  assert.deepEqual(await bouncing(), [true,true]);
});

test('the two large dice tumble once on your roll and land on the recorded faces', async t => {
  const page = await open(t, 1280, 'roll');
  await page.emulateMedia({ reducedMotion:'no-preference' });

  const roll = page.getByRole('button', { name:'Lanzar dados' });
  const dice = roll.locator('.ac-die');
  assert.equal(await dice.count(), 2);
  await roll.hover();
  const origins = await dice.evaluateAll(dice => dice.map(die => {
    const box = die.getBoundingClientRect();
    return { x:box.x + box.width/2, y:box.y + box.height/2, width:box.width };
  }));
  for (const box of origins) assert.ok(box.width >= 48);
  await dice.last().click();
  await page.locator('#coast-result .ac-die').first().waitFor();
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
    return { x, y, distance, faces, duration:flight.effect.getTiming().duration };
  }));
  for (const [i, flight] of throws.entries()) {
    assert.equal(flight.duration, [1500,1620][i]);
    assert.ok(Math.abs(flight.x - origins[i].x) < 5 && Math.abs(flight.y - origins[i].y) < 5);
    assert.ok(flight.distance > 100);
    assert.deepEqual(flight.faces.sort(), [1,2,3,4,5,6]);
  }
  assert.match(await page.locator('#coast-live').innerText(), /Tirada: 3 \+ 4 = 7/);
  assert.deepEqual(await result.evaluateAll(dice => dice.map(d => d.querySelectorAll(':scope > svg circle').length)), [3,4]);
  assert.equal(await page.locator('#coast-command').isVisible(), false);
  await resolveSeven(page);
  assert.equal(await result.evaluateAll(dice => dice.flatMap(d => d.getAnimations()).length), 0);
  assert.equal(await page.locator('.ac-dice').count(), 0);
  assert.doesNotMatch(await page.locator('#coast-command').innerText(), /Última tirada/);
});

test('with reduced motion both dice turn gently throughout the straight flight to the seat', async t => {
  const page = await open(t, 320, 'roll');
  const pair = page.locator('.ac-roll .ac-die');
  const origins = await pair.evaluateAll(dice => dice.map(die => {
    const r = die.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  }));
  await pair.first().click();
  const result = page.locator('#coast-result');
  await result.waitFor();
  const flights = await result.locator('.ac-die').evaluateAll(dice => dice.map(die => {
    const [flight] = die.getAnimations();
    const duration = flight.effect.getTiming().duration;
    flight.pause();
    const center = fraction => {
      flight.currentTime = duration * fraction;
      const r = die.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    };
    const sides = [...die.querySelectorAll('.ac-die-side')];
    const samples = [0, .1, .5, .9, 1].map(fraction => {
      const position = center(fraction);
      const rotation = new DOMMatrix(getComputedStyle(die).transform);
      const front = sides.find(side => {
        const style = getComputedStyle(side);
        return style.display !== 'none' && rotation.multiply(new DOMMatrix(style.transform)).m33 > .999;
      });
      return { position, facing:front?.querySelectorAll('circle').length, tilt:rotation.m23 };
    });
    flight.finish();
    return { samples, duration };
  }));
  assert.equal(flights.length, 2);
  for (const [i, {samples, duration}] of flights.entries()) {
    const [start,,mid,,end] = samples.map(s => s.position);
    assert.ok(Math.hypot(start[0]-origins[i][0], start[1]-origins[i][1]) < 2);
    assert.ok(Math.hypot(end[0]-start[0], end[1]-start[1]) > 100);
    assert.ok(mid.every((value, axis) => Math.abs(value - (start[axis]+end[axis])/2) < 2));
    assert.equal(duration, 1500);
    assert.equal(samples[0].facing, [3,5][i]);
    assert.equal(samples[4].facing, [3,4][i]);
    assert.ok(Math.abs(samples[1].tilt - samples[0].tilt) > .001);
    assert.ok(Math.abs(samples[3].tilt - samples[4].tilt) > .001);
    assert.notEqual(samples[2].tilt, samples[1].tilt);
  }
  await result.locator('.is-tossed').first().waitFor({ state:'detached' });
  assert.match(await result.getAttribute('aria-label'), /3 \+ 4 = 7/);
});

test('a seven keeps the flying dice above the pirate pointer', async t => {
  const page = await open(t, 390, 'roll');
  await page.locator('.ac-roll').click();
  const die = page.locator('#coast-result .is-tossed').last();
  const onTop = await die.evaluate(die => {
    const [flight] = die.getAnimations();
    flight.pause();
    flight.currentTime = flight.effect.getTiming().duration * .15;
    const pointer = document.querySelector('.ac-robber-pointer');
    const box = die.getBoundingClientRect();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    // Place the cursor artwork over the die and hit-test their paint order.
    pointer.style.transform = `translate(${x - 16}px, ${y + 16}px)`;
    pointer.style.pointerEvents = die.style.pointerEvents = 'auto';
    return document.elementsFromPoint(x, y)
      .filter(el => el === pointer || el === die).map(el => el === die ? 'die' : 'pirate');
  });
  assert.deepEqual(onTop, ['die', 'pirate']);
});

test('the roll stays put on redraw and rival dice stay still beside their own seat', async t => {
  const page = await open(t, 1280, 'main');
  const result = page.locator('#coast-result');
  assert.equal(await result.count(), 1);
  await result.locator('.is-tossed').first().waitFor({ state:'detached' });
  assert.equal(await result.evaluate(el => el.getAnimations({ subtree:true }).length), 0);
  for (const width of [320, 600]) {
    await page.setViewportSize({width,height:640});
    const row = await page.locator('#coast-seats li').first().boundingBox();
    const mobile = await result.boundingBox();
    assert.ok(mobile.x + mobile.width <= row.x);
    assert.ok(mobile.y < row.y + row.height && mobile.y + mobile.height > row.y);
  }
  await page.setViewportSize({width:1280,height:840});
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.getByRole('button', { name:/Terminar turno/ }).click();
  await result.waitFor({ state:'detached' });
  assert.equal(await result.count(), 0);
  assert.equal(await page.locator('#coast-command button').count(), 0);
  moves.get(page)(1, { type:'roll' });
  await page.clock.fastForward(1500);
  await result.waitFor();
  assert.match(await page.locator('#coast-live').innerText(), /Mar · Tirada: 2 \+ 2 = 4/);
  assert.deepEqual(await result.locator('.ac-die').evaluateAll(dice => dice.map(d => d.querySelectorAll('circle').length)), [2,2]);
  assert.equal(await result.evaluate(el => el.getAnimations({ subtree:true }).length), 0);
  const seat = await page.locator('#coast-seats li').filter({ hasText:'Mar' }).boundingBox();
  const box = await result.boundingBox();
  assert.ok(box.x + box.width < seat.x && Math.abs(box.y + box.height/2 - seat.y - seat.height/2) < 2);
  assert.equal(await page.locator('#coast-command').isVisible(), false);
});

async function tradeIcon(page, name, tone, icon) {
  const button = page.getByRole('button', { name, exact:true });
  assert.equal(await button.innerText(), '');
  assert.equal(await button.getAttribute('title'), name);
  assert.ok(await button.locator(`svg.lucide.lucide-${icon}[aria-hidden=true]`).isVisible(), name);
  const [r,g,b] = await button.evaluate(el => {
    // Browsers serialize preset paints as OKLCH or OKLab, not just rgb().
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = getComputedStyle(el).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data);
  });
  if (tone === 'green') assert.ok(g > r && g > b);
  if (tone === 'red') assert.ok(r > g && r > b);
  if (tone === 'gray') assert.ok(Math.max(r,g,b) - Math.min(r,g,b) <= 25);
}

test('open trade edits cards directly and lets the author pass or confirm beside the dice', async t => {
  const page = await open(t, 1280, 'trading');
  const move = moves.get(page);
  const button = name => page.getByRole('button', { name, exact:true });
  await button('Comerciar').click();
  assert.equal(await button('Mar').count(), 0);
  const add = button('Dar Madera');
  await add.click();
  await add.click();
  assert.ok(await add.isDisabled());
  await button('Dar menos Madera').click();
  assert.ok(await add.isEnabled());
  await button('Pedir Ladrillo').click();
  await button('Pedir Ladrillo').click({ button:'right' });
  assert.ok(await button('Enviar oferta').isDisabled());
  await button('Pedir Ladrillo').click();
  await button('Enviar oferta').click();
  const offer = page.locator('#coast-incoming');
  await offer.waitFor();
  assert.equal(await offer.locator('.ac-lot.ac-brick').evaluate(el => getComputedStyle(el).opacity), '1');
  const row = await page.locator('#coast-seats [aria-current=true]').boundingBox();
  const box = await offer.boundingBox();
  assert.ok(box.x + box.width < row.x && box.y < row.y + row.height && box.y + box.height > row.y);
  const bar = await page.locator('.ac-bar').boundingBox();
  assert.ok(box.y >= bar.y + bar.height);
  assert.equal(await offer.locator('#coast-result .ac-die').count(), 2);
  assert.deepEqual((await offer.locator('.ac-bundle').allInnerTexts()).map(s => s.replace(/\s+/g,' ').trim()),
    ['Entregas 1 Madera', 'Pides 1 Ladrillo']);
  move(1, { type:'accept' });
  move(2, { type:'accept' });
  move(3, { type:'decline' });
  await button('Pasar: Mar').waitFor();
  await tradeIcon(page, 'Pasar: Mar', 'gray', 'skip-forward');
  await tradeIcon(page, 'Confirmar: Sol', 'green', 'check');
  await tradeIcon(page, 'Retirar oferta', 'red', 'undo-2');
  assert.equal(await page.locator('#coast-hand .ac-wood b').innerText(), '2');
  await button('Pasar: Mar').click();
  await button('Pasar: Mar').waitFor({ state:'detached' });
  await page.setViewportSize({ width:320, height:640 });
  await button('Confirmar: Sol').click();
  await offer.waitFor({ state:'detached' });
  assert.equal(await page.locator('#coast-hand .ac-wood b').innerText(), '1');
  assert.equal(await page.locator('#coast-hand .ac-brick b').innerText(), '1');
});

test('an incoming trade dims only requested resources the viewer cannot supply', async t => {
  const page = await open(t, 390, 'short-offer');
  const offer = page.locator('#coast-incoming');
  await offer.getByText('No tienes suficientes recursos').waitFor();
  const opacity = resource => offer.locator(`.ac-lot.ac-${resource}`).evaluate(el => getComputedStyle(el).opacity);
  assert.equal(await opacity('wood'), '0.48');
  assert.equal(await opacity('ore'), '0.48');
  assert.equal(await opacity('brick'), '1');
  assert.equal(await opacity('sheep'), '1');
});

test('an incoming trade sits left of its sender and stays actionable on a phone', async t => {
  const page = await open(t, 1280, 'offer');
  assert.equal(await page.locator('#coast-turn-title').textContent(), 'Responde a la oferta');
  const offer = page.locator('#coast-incoming');
  const players = page.locator('.ac-players');
  const sender = players.locator('li').filter({ hasText: 'Sol' });
  assert.doesNotMatch(await page.locator('#coast-command').innerText(), /Oferta de|Recibes|Rechazar/);
  assert.equal(await offer.locator('.ac-lot .ac-icon').count(), 2);
  assert.equal(await offer.locator('bdi').innerText(), 'Sol');
  assert.equal(await offer.locator('#coast-result .ac-die').count(), 2);
  const terms = await offer.locator('.ac-bundle').allInnerTexts();
  assert.deepEqual(terms.map(text => text.replace(/\s+/g, ' ').trim()), ['Recibes 1 Lana', 'Entregas 1 Ladrillo']);
  const row = await sender.boundingBox(), box = await offer.boundingBox();
  assert.ok(box.x + box.width < (await players.boundingBox()).x);
  assert.ok(Math.abs(box.y + box.height/2 - row.y - row.height/2) < 2);
  await page.setViewportSize({width:320,height:640});
  await page.waitForFunction(() => {
    const box = document.querySelector('#coast-incoming').getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
  });
  const mobile = await offer.boundingBox(), table = await players.boundingBox();
  assert.ok(mobile.y >= table.y + table.height || mobile.y + mobile.height <= table.y);
  await tradeIcon(page, 'Aceptar oferta', 'green', 'check');
  await tradeIcon(page, 'Rechazar', 'red', 'x');
  await offer.getByRole('button', {name:'Aceptar oferta'}).click();
  await offer.getByText('Esperando confirmación').waitFor();
  assert.equal(await page.locator('#coast-hand .ac-sheep b').innerText(), '0');
  assert.equal(await page.locator('#coast-hand .ac-brick b').innerText(), '1');
  moves.get(page)(2, {type:'confirm', player:0});
  await offer.waitFor({ state:'detached' });
  assert.equal(await page.locator('#coast-result').isVisible(), true);
  assert.equal(await sender.getAttribute('aria-details'), 'coast-callout');
  assert.equal(await page.locator('#coast-hand .ac-sheep b').innerText(), '1');
  assert.equal(await page.locator('#coast-hand .ac-brick b').innerText(), '0');
  assert.match(await page.locator('#coast-log').innerText(), /Intercambio confirmado/);
});

test('Back is a secondary button aligned with the turn actions and cancels placement', async t => {
  const page = await open(t, 1280, 'build');
  const actions = page.locator('.ac-actions');
  const before = await actions.boundingBox();
  await page.locator('[data-build=city]').click();
  assert.equal(await page.locator('#coast-turn-title').textContent(), 'Ubica una ciudad');
  const back = page.getByRole('button', { name: 'Volver' });
  assert.equal(await back.getAttribute('data-variant'), 'secondary');
  assert.equal(await back.evaluate(el => getComputedStyle(el).textDecorationLine), 'none');
  assert.deepEqual(await back.boundingBox(), before);
  await back.click();
  assert.equal(await actions.isVisible(), true);
  assert.equal(await page.locator('#coast-map [data-kind]').count(), 0);
});

test('turn controls and the trade dialog show game data without instructions', async t => {
  const page = await open(t, 320, 'roll');
  assert.equal(await page.locator('#coast-turn-title').textContent(), 'Lanza los dados');
  const instructions = page.locator('#coast-command p');
  const rollText = await instructions.allTextContents();
  await page.getByRole('button', { name: 'Lanzar dados' }).click();
  await resolveSeven(page);
  await t.test('roll and main turn have no instructions or turn heading', async () => {
    assert.equal(await page.locator('#coast-command h2').count(), 0);
    assert.deepEqual([...rollText, ...await instructions.allTextContents()], []);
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
test('turn clock shares 90 seconds across setup actions and waits for the server at expiry', async t => {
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
  await page.locator('#coast-map [data-kind=vertex]').first().press('Enter');
  await page.locator('#amber-coast[data-phase=setup-road]').waitFor();
  await chooseLanguage(page, 'en');
  assert.equal(await page.getByRole('progressbar',{name:'Turn time remaining'}).getAttribute('aria-valuenow'),'50');
  await page.clock.fastForward(44_999);
  await page.clock.fastForward(1);
  await page.locator('#coast-turn-clock [aria-valuenow="0"]').waitFor();
  // No server revision: the client must not submit a move for the next seat.
  assert.equal(await page.locator('#amber-coast').getAttribute('data-actor'),'0');
});

async function harvestFlights(page, viewer = 0) {
  const tokens = page.locator('[data-harvest-tile]');
  await tokens.first().waitFor({ state:'attached' });
  return tokens.evaluateAll((tokens,viewer) => {
    function center(element) {
      const rect = element.getBoundingClientRect();
      return [rect.left + rect.width/2, rect.top + rect.height/2];
    }
    const seat = center(document.querySelector('#coast-seats .s'+viewer+' .ac-seat'));
    return tokens.map(token => {
      const { harvestTile:tile, harvestResource:resource } = token.dataset;
      const source = center(document.querySelector('[data-tile-id="'+tile+'"]'));
      const animations = token.getAnimations();
      const animation = animations[0];
      const { duration, delay } = animation.effect.getTiming();
      function at(progress) {
        for (const effect of animations) {
          effect.pause();
          effect.currentTime = delay + duration * progress;
        }
        return center(token);
      }
      return { tile, resource, source, seat, duration, delay, motion:animation.animationName,
        start:at(0), middle:at(.5), opacity:getComputedStyle(token).opacity, end:at(.99999) };
    });
  }, viewer);
}

function checkFlight(flight, motion) {
  const near = (a,b) => a.every((value,i) => Math.abs(value-b[i]) < 1);
  assert.ok(near(flight.start,flight.source), 'launch from the paying hex');
  assert.ok(near(flight.end,flight.seat), 'land on the receiving player');
  assert.ok(!near(flight.middle,flight.start) && !near(flight.middle,flight.end));
  assert.equal(flight.opacity,'1');
  assert.equal(flight.duration,1500);
  assert.equal(flight.motion,motion);
}

test('harvest flies from each paid setup tile to the player card', async t => {
  const page = await open(t,1440,'harvest');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.locator('#coast-map [data-id="54"][data-kind=vertex]').press('Enter');
  const flights = await harvestFlights(page);
  assert.deepEqual(flights.map(f=>[f.tile,f.resource]), [['14','wheat'],['16','sheep']]);
  const grant = page.locator('#coast-log li').first();
  assert.deepEqual(await grant.locator('[role=img]').evaluateAll(items =>
    items.map(item => item.getAttribute('aria-label'))), ['+1 Lana', '+1 Trigo']);
  for (const flight of flights) {
    checkFlight(flight,'ac-throw');
    assert.equal(flight.delay,0);
  }
  await page.locator('[data-harvest-tile]').evaluateAll(tokens =>
    tokens.forEach(token => token.getAnimations().forEach(animation => animation.play())));
  await page.locator('[data-harvest-tile]').first().waitFor({ state:'detached' });
});

test('harvest glides to the guest on a rival roll with reduced motion on phones', async t => {
  const page = await open(t,320,'guest-harvest');
  const hand = () => page.locator('#coast-hand [data-resource] b').evaluateAll(
    cards => cards.reduce((n,b)=>n+Number(b.textContent),0));
  const before = await hand();
  moves.get(page)(0,{ type:'roll' });
  await page.clock.fastForward(1500);
  const flights = await harvestFlights(page,2);
  assert.equal(await hand(),before+2);
  assert.deepEqual(flights.map(f=>[f.tile,f.resource]).sort(), [['0','wheat'],['6','wood']]);
  await page.locator('[data-panel=log] .ac-fold').click();
  const roll = page.locator('#coast-log li').first();
  assert.equal(await roll.isVisible(), true);
  assert.match(await roll.innerText(), /Tirada: 3 \+ 3 = 6 · tu mano: \+1\s+\+1/);
  assert.doesNotMatch(await roll.innerText(), /Madera|Trigo/);
  assert.deepEqual(await roll.locator('[role=img]').evaluateAll(items => items.map(item =>
    [item.getAttribute('aria-label'), item.querySelector('.ac-icon').style.backgroundPosition])),
    [['+1 Madera','0% 0%'], ['+1 Trigo','75% 0%']]);
  assert.match(await page.locator('#coast-live').textContent(), /tu mano: \+1 Madera, \+1 Trigo/);
  for (const flight of flights) {
    checkFlight(flight,'ac-glide');
    assert.equal(flight.delay,0);
  }
});

test('harvest waits for both dice and follows the first die at the same pace', async t => {
  const page = await open(t,1280,'paying-roll');
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.locator('.ac-roll').click();
  const dice = await page.locator('#coast-result .is-tossed').evaluateAll(dice => dice.map(die => {
    const animation = die.getAnimations()[0];
    return { motion:animation.animationName, duration:animation.effect.getTiming().duration };
  }));
  assert.equal(dice.length,2);
  const flights = await harvestFlights(page);
  assert.deepEqual(flights.map(f=>[f.tile,f.resource]), [['6','wood']]);
  const roll = page.locator('#coast-log li').first();
  assert.equal(await roll.locator('.ac-icon').count(), 1);
  assert.equal(await roll.getByRole('img', {name:'+1 Madera'}).isVisible(), true);
  checkFlight(flights[0],dice[0].motion);
  assert.equal(flights[0].duration,dice[0].duration);
  assert.equal(flights[0].delay,dice[1].duration);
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
        // Keep the short cue in the sample window across a slow 3D redraw.
        analyser.fftSize = 32768;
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
  await roomFixture(page);
  await page.goto(web.origin+'/?lang=en');
  await setMapZoom(page, 105);
  await setMapZoom(page, 100);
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
  await page.locator('#amber-coast[data-actor="1"]').waitFor();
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
  await roomFixture(page);
  await page.goto(web.origin+'/?lang=en');
  // Release in the confirmation frame, not after a browser round trip that
  // can take longer than the mixer's 500 ms deadline on software WebGL.
  await page.locator('#amber-coast[data-phase=setup-settlement]').evaluate(root => {
    const observer = new MutationObserver(() => {
      if (root.dataset.phase !== 'setup-road') return;
      observer.disconnect();
      window.beforeRelease = plays;
      releaseAudio();
    });
    observer.observe(root, { attributes:true, attributeFilter:['data-phase'] });
  });
  await page.locator('#coast-map [data-kind=vertex]').first().click();
  await page.locator('#amber-coast[data-phase=setup-road]').waitFor();
  assert.equal(await page.evaluate(()=>beforeRelease), 0);
  assert.equal(await page.evaluate(()=>plays), 1);
});

async function listenForCues(page) {
  await page.evaluate(()=>{
    window.cues = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      cues.push(this.buffer.duration);
      return start.apply(this,args);
    };
  });
  await setMapZoom(page, 105);
}

const pirateCueDuration = 1.39;

test('discard prompt sounds once before card selection and differs from pirate placement', async t => {
  const page = await open(t, 1280, 'roll-to-discard');
  await listenForCues(page);
  await page.locator('.ac-roll').click();
  await page.locator('#amber-coast[data-phase=discard]').waitFor();
  assert.deepEqual(await page.evaluate(()=>cues), [.76, .54]);
  const hand = page.locator('#coast-hand');
  for (let i = 0; i < 4; i++) await hand.locator('[data-resource=wood]').click();
  assert.deepEqual(await page.evaluate(()=>cues), [.76, .54]);
  await hand.getByRole('button', { name:'Descartar', exact:true }).click();
  await page.locator('#amber-coast[data-phase=robber]').waitFor();
  assert.deepEqual(await page.evaluate(()=>cues), [.76, .54, pirateCueDuration]);
});

test('a seven sounds the placement prompt separately from the roll and the move', async t => {
  const page = await open(t, 1280, 'roll');
  await listenForCues(page);
  await page.locator('.ac-roll').click();
  await page.locator('#amber-coast[data-phase=robber]').waitFor();
  assert.deepEqual(await page.evaluate(()=>cues), [.76, pirateCueDuration]);
  await chooseLanguage(page, 'en');
  assert.equal(await page.locator('#coast-turn-title').textContent(), 'Place the pirate');
  await page.locator('#coast-map [data-id="18"][data-kind=tile]').click();
  await page.locator('#amber-coast[data-phase=main]').waitFor();
  assert.deepEqual(await page.evaluate(()=>cues), [.76, pirateCueDuration, .51]);
});

test('only the turn owner hears seconds ten through one while a guest discards', async t => {
  for (const stage of ['waiting-for-discard', 'guest-discard']) {
    const page = await open(t, 1280, stage);
    await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1500));
    await page.reload();
    await page.locator('#amber-coast[data-phase=discard]').waitFor();
    await listenForCues(page);
    await page.clock.fastForward(79_000);
    assert.deepEqual(await page.evaluate(()=>cues), []);
    const expected = [];
    for (let second = 10; second >= 0; second--) {
      await page.clock.fastForward(1000);
      if (stage === 'waiting-for-discard' && second > 0) expected.push(second === 10 ? .35 : .14);
      assert.deepEqual(await page.evaluate(()=>cues), expected, stage + ': ' + second);
    }
  }
});

test('setup countdown skips missed seconds without replay on redraw', async t => {
  const page = await open(t);
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1500));
  await page.reload();
  await page.locator('#amber-coast[data-room-revision]').waitFor();
  await listenForCues(page);
  await page.clock.fastForward(81_000);
  assert.deepEqual(await page.evaluate(()=>cues), [.14]);
  await chooseLanguage(page, 'en');
  assert.deepEqual(await page.evaluate(()=>cues), [.14]);
  await page.clock.fastForward(3000);
  assert.deepEqual(await page.evaluate(()=>cues), [.14, .14]);
});

test('sound controls retain volume and mute across repaint and language changes', async t => {
  const page = await open(t, 320);
  await menuAction(page, 'Configuración de sonido');
  const volume = page.getByRole('slider', { name: 'Volumen' });
  assert.equal(await volume.inputValue(), '60');
  await volume.fill('25');
  await page.getByRole('button', { name: 'Silenciar' }).click();
  await page.keyboard.press('Escape');
  await chooseLanguage(page, 'en');
  await menuAction(page, 'Sound settings');
  assert.equal(await volume.count(), 0);
  await page.reload();
  await menuAction(page, 'Sound settings');
  assert.equal(await page.getByRole('slider', { name: 'Volume' }).inputValue(), '25');
  await page.getByRole('button', { name: 'Unmute' }).click();
  await page.reload();
  await menuAction(page, 'Sound settings');
  assert.equal(await page.getByRole('slider', { name: 'Volume' }).inputValue(), '25');
});
