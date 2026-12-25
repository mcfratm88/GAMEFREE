const { test, expect } = require('@playwright/test');

const gameTitles = [
  "Space Attack",
  "Dama Italiana",
  "Scacchi Classici",
  "Ten Dent Keep",
  "Rivali delle Alpi",
  "Texas Hold’em Poker",
  "Scopa Napoletana",
  "Mahjong Solitaire",
  "Spider Solitaire",
  "ParolaSegreta",
  "8 Ball Pool 3D",
  "Minigolf 3D Pro – Realistic Premium 2.0"
];

async function openHome(page) {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:4173/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const diagnostics = await page.evaluate(() => ({
    title: document.title,
    readyState: document.readyState,
    gridExists: !!document.querySelector('#gamesGrid'),
    gridHtml: document.querySelector('#gamesGrid')?.innerHTML?.slice(0, 1200) || null,
    gameCount: document.querySelectorAll('#gamesGrid .game-card').length,
    authInit: window.__GAMEFREE_AUTH_INIT__ || null,
    scripts: [...document.scripts].map(script => ({src: script.src, type: script.type})).slice(-12)
  }));
  if (diagnostics.gameCount !== gameTitles.length) {
    throw new Error('Homepage initialization diagnostic: ' + JSON.stringify({diagnostics, pageErrors}));
  }
  return pageErrors;
}

test('PlayNex homepage renders the complete game catalog', async ({ page }) => {
  const pageErrors = await openHome(page);
  await expect(page.locator('#homeHero')).toBeVisible();
  await expect(page.locator('#searchInput')).toBeVisible();
  await expect(page.locator('#gameCount')).toContainText(String(gameTitles.length));
  await expect(page.locator('#gamesGrid .game-card')).toHaveCount(gameTitles.length);
  expect(pageErrors).toEqual([]);
});

test('catalog search filters games and recovers when cleared', async ({ page }) => {
  const pageErrors = await openHome(page);
  const search = page.locator('#searchInput');
  await search.fill('Texas Hold’em Poker');
  await expect(page.locator('#gamesGrid .game-card')).toHaveCount(1);
  await expect(page.locator('#gamesGrid .game-card')).toContainText('Texas Hold’em Poker');
  await search.fill('playnex-game-that-does-not-exist');
  await expect(page.locator('#gamesGrid .game-card')).toHaveCount(0);
  await search.fill('');
  await expect(page.locator('#gamesGrid .game-card')).toHaveCount(gameTitles.length);
  expect(pageErrors).toEqual([]);
});

test('all catalog games are present in the homepage grid', async ({ page }) => {
  const pageErrors = await openHome(page);
  const cards = page.locator('#gamesGrid .game-card');
  await expect(cards).toHaveCount(gameTitles.length);
  for (const title of gameTitles) {
    await expect(cards.filter({ hasText: title }).first(), 'Catalog card missing: ' + title).toBeVisible();
  }
  expect(pageErrors).toEqual([]);
});

test('Texas Hold’em Poker opens inside the player without vertical overflow on desktop and mobile', async ({ page }) => {
  const pageErrors = await openHome(page);
  for (const viewport of [{ width: 1365, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const card = page.locator('#gamesGrid .game-card').filter({ hasText: 'Texas Hold’em Poker' }).first();
    await card.click();
    await expect(page.locator('#playModal')).toBeVisible();
    const pokerFrame = page.frameLocator('#playCustomFrame');
    // I giochi locali si avviano automaticamente quando vengono selezionati:
    // non cliccare il pulsante PLAY già nascosto dopo l'avvio.
    await expect(pokerFrame.locator('#modeScreen')).toBeVisible({ timeout: 30000 });
    const activation = await pokerFrame.locator('#playCpu').evaluate(button => {
      const mode = document.querySelector('#modeScreen');
      const table = document.querySelector('#pokerTable');
      const handler = button.onclick;
      button.click();
      return {
        hasClickHandler: typeof handler === 'function',
        modeDisplay: mode.style.display,
        tableDisplay: table.style.display,
        tableComputedDisplay: getComputedStyle(table).display
      };
    });
    console.log('[PLAYNEX_POKER_ACTIVATION]', JSON.stringify(activation));
    expect(activation.hasClickHandler, 'Poker CPU button has no initialized click handler').toBe(true);
    expect(activation.modeDisplay, 'Poker mode screen did not close').toBe('none');
    expect(activation.tableDisplay, 'Poker table did not receive its visible display style').toBe('flex');
    const poker = pokerFrame.locator('#pokerTable');
    await expect(poker).toBeVisible({ timeout: 15000 });
    const dimensions = await poker.evaluate(table => {
      const rect = element => {
        const r = element.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height };
      };
      const controls = document.querySelector('#pokerControls');
      const required = ['#fold', '#checkCall', '#raise', '#amount', '#soundToggle', '#newHand', '#restart'];
      const controlItems = required.map(selector => {
        const element = controls.querySelector(selector);
        const r = element?.getBoundingClientRect();
        const style = element ? getComputedStyle(element) : null;
        return { selector, present: !!element, visible: !!element && style.display !== 'none' && style.visibility !== 'hidden' && r.width > 0 && r.height > 0, top: r?.top ?? null, bottom: r?.bottom ?? null };
      });
      const seats = [...table.querySelectorAll('.seat')].map((seat, index) => ({ index, ...rect(seat) }));
      const center = rect(table.querySelector(':scope > .center'));
      const intersects = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      const overlaps = [];
      for (let i = 0; i < seats.length; i++) {
        if (intersects(seats[i], center)) overlaps.push('seat-' + seats[i].index + '-center');
        for (let k = i + 1; k < seats.length; k++) if (intersects(seats[i], seats[k])) overlaps.push('seat-' + seats[i].index + '-seat-' + seats[k].index);
      }
      return {
        table: rect(table),
        controls: rect(controls),
        seats,
        center,
        overlaps,
        controlItems,
        game: rect(document.querySelector('.game')),
        header: rect(document.querySelector('.top')),
        viewportHeight: window.innerHeight,
        documentHeight: document.documentElement.scrollHeight,
        documentClientHeight: document.documentElement.clientHeight
      };
    });
    console.log('[PLAYNEX_POKER_LAYOUT]', JSON.stringify(dimensions));
    expect(dimensions.table.bottom, 'Poker table exceeds viewport at ' + viewport.width + 'px').toBeLessThanOrEqual(dimensions.viewportHeight + 12);
    expect(dimensions.overlaps, 'Poker seats overlap each other or the center cards at ' + viewport.width + 'px: ' + dimensions.overlaps.join(', ')).toEqual([]);
    expect(dimensions.documentHeight - dimensions.documentClientHeight, 'Poker document overflows at ' + viewport.width + 'px').toBeLessThanOrEqual(24);
    for (const item of dimensions.controlItems) {
      expect(item.present && item.visible, 'Required Poker control is missing or hidden: ' + item.selector + ' at ' + viewport.width + 'px').toBe(true);
      expect(item.top, 'Poker control starts above its panel: ' + item.selector).toBeGreaterThanOrEqual(dimensions.controls.top - 1);
      expect(item.bottom, 'Poker control is clipped below its panel: ' + item.selector).toBeLessThanOrEqual(dimensions.controls.bottom + 1);
    }
    await page.locator('#closePlayModalBtn').click();
    await expect(page.locator('#playModal')).toBeHidden();
  }
  expect(pageErrors).toEqual([]);
});


test('Spider Solitaire launches the current Nilo /play URL and clears its load timeout', async ({ page }) => {
  const pageErrors = await openHome(page);
  const spiderCard = page.locator('#gamesGrid .game-card').filter({ hasText: 'Spider Solitaire' }).first();
  await spiderCard.click();
  await expect(page.locator('#playModal')).toBeVisible();
  await expect(page.locator('#playStartScreen')).toBeVisible();
  await expect(page.locator('#playStartButton')).toBeEnabled();

  const frame = page.locator('#playCustomFrame');
  const pendingUrl = await frame.evaluate(el => el.dataset.pendingUrl || '');
  expect(pendingUrl).toMatch(/^https:\/\/play\.nilo\.io\/play\/6AKXtsPfsyBTMYOZnf5a\/session\//);
  await expect(page.locator('#playOpenExternalLink')).toHaveAttribute('href', pendingUrl);

  await page.locator('#playStartButton').click();
  await expect(frame).toHaveAttribute('src', pendingUrl);
  await frame.evaluate(el => el.dispatchEvent(new Event('load')));
  const loadState = await frame.evaluate(el => ({
    timeoutCleared: el._playgiochiLoadTimeout === null,
    visible: !el.classList.contains('hidden')
  }));
  expect(loadState.timeoutCleared).toBe(true);
  expect(loadState.visible).toBe(true);
  await expect(page.locator('#playStartScreen')).toBeHidden();
  expect(pageErrors).toEqual([]);
});
