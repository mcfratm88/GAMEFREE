const { test, expect } = require('@playwright/test');

const catalogTitles = [
  'Space Attack', 'Dama Italiana', 'Scacchi Classici', 'Super Mario Bros.',
  'Snake Retrò Classico', 'Street Rivals', 'Asphalt 8: Airborne',
  'Texas Hold’em Poker', 'Scopa Napoletana', 'Mahjong Solitaire',
  'Spider Solitaire', '2048', 'Memory Challenge', 'Neon Breakout',
  'Pac-Man', 'Tetris', 'Bubble Shooter', 'Space Invaders',
  '8 Ball Pool 3D', 'Minigolf 3D Pro – Realistic Premium 2.0'
];

test('every catalog game player stays within the visible viewport on desktop and mobile', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  for (const viewport of [{ width: 1365, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('http://127.0.0.1:4173/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#gamesGrid .game-card')).toHaveCount(20, { timeout: 15000 });

    for (const title of catalogTitles) {
      const card = page.locator('#gamesGrid .game-card').filter({ hasText: title }).first();
      await expect(card, 'Catalog card missing: ' + title).toBeVisible();
      await card.click();
      await expect(page.locator('#playModal')).toBeVisible();
      await page.waitForTimeout(120);

      const layout = await page.evaluate(() => {
        const player = document.querySelector('#playModalContainer');
        const rect = player?.getBoundingClientRect();
        const frame = document.querySelector('#playCustomFrame');
        let frameOverflow = null;
        try {
          const doc = frame?.contentDocument;
          if (doc?.documentElement) {
            frameOverflow = {
              vertical: doc.documentElement.scrollHeight - doc.documentElement.clientHeight,
              horizontal: doc.documentElement.scrollWidth - doc.documentElement.clientWidth
            };
          }
        } catch (_) {}
        return {
          viewport: { width: innerWidth, height: innerHeight },
          player: rect ? { top: rect.top, bottom: rect.bottom, height: rect.height, width: rect.width } : null,
          frameOverflow,
          pageOverflow: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - innerHeight,
          pageOverflowY: getComputedStyle(document.body).overflowY,
          localFrames: Array.from(document.querySelectorAll('#playModalContainer iframe')).map(el => {
            try {
              const d = el.contentDocument;
              return d?.documentElement ? {
                src: el.getAttribute('src') || 'local',
                vertical: d.documentElement.scrollHeight - d.documentElement.clientHeight,
                horizontal: d.documentElement.scrollWidth - d.documentElement.clientWidth
              } : null;
            } catch (_) { return null; }
          }).filter(Boolean)
        };
      });

      console.log('[PLAYNEX_GAME_VIEWPORT]', JSON.stringify({ title, ...layout }));
      expect(layout.player, title + ': player container missing').not.toBeNull();
      expect(layout.player.top, title + ': player starts above the viewport').toBeGreaterThanOrEqual(-2);
      expect(layout.player.bottom, title + ': player extends below the viewport').toBeLessThanOrEqual(viewport.height + 16);
      expect(layout.pageOverflowY, title + ': body allows page scrolling while game is open').toBe('hidden');
      if (layout.frameOverflow) {
        expect(layout.frameOverflow.vertical, title + ': game iframe has vertical scrolling').toBeLessThanOrEqual(32);
        expect(layout.frameOverflow.horizontal, title + ': game iframe has horizontal scrolling').toBeLessThanOrEqual(32);
      }
      for (const frame of layout.localFrames) {
        expect(frame.vertical, title + ': local frame scrolls vertically (' + frame.src + ')').toBeLessThanOrEqual(32);
        expect(frame.horizontal, title + ': local frame scrolls horizontally (' + frame.src + ')').toBeLessThanOrEqual(32);
      }
      await page.locator('#closePlayModalBtn').click();
      await expect(page.locator('#playModal')).toBeHidden();
    }
  }

  expect(pageErrors).toEqual([]);
});
