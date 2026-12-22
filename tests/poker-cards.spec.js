const { test, expect } = require('@playwright/test');

for (const file of ['poker-preview.html', 'poker-guest.html']) {
  for (const viewport of [
    { name: 'desktop', width: 1440, height: 1100 },
    { name: 'mobile', width: 390, height: 844 }
  ]) {
    test(`Poker table and cards fit in ${viewport.name} layout (${file})`, async ({ page }) => {
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(`http://127.0.0.1:4173/${file}`, { waitUntil: 'domcontentloaded' });
      await page.locator('#playCpu').click();

      const table = page.locator('#pokerTable');
      await expect(table).toBeVisible();
      const seats = page.locator('#pokerTable .seat');
      await expect(seats).toHaveCount(6, { timeout: 15000 });
      const localCards = page.locator('#topSeats .seat').first().locator('.cards .card');
      await expect(localCards).toHaveCount(2, { timeout: 15000 });
      await expect(localCards.first()).toBeVisible();
      await expect(localCards.last()).toBeVisible();

      await page.waitForTimeout(1200);
      const geometry = await page.evaluate(() => {
        const rect = el => {
          const r = el.getBoundingClientRect();
          return { left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height };
        };
        const table = document.querySelector('#pokerTable');
        const tr = rect(table);
        const seatRects = [...document.querySelectorAll('#pokerTable .seat')].map(rect);
        const board = rect(document.querySelector('#pokerTable>.center'));
        const cards = [...document.querySelectorAll('#topSeats .seat:first-child .cards .card')].map(el => ({
          rect:rect(el), imageLoaded:!!el.querySelector('img')?.naturalWidth,
          fallback:!!el.querySelector('.card-fallback')
        }));
        return { tr, seatRects, board, cards, viewport:{width:innerWidth,height:innerHeight} };
      });
      expect(geometry.seatRects).toHaveLength(6);
      for (const seat of geometry.seatRects) {
        expect(seat.left).toBeGreaterThanOrEqual(geometry.tr.left - 1);
        expect(seat.right).toBeLessThanOrEqual(geometry.tr.right + 1);
        expect(seat.top).toBeGreaterThanOrEqual(geometry.tr.top - 1);
        expect(seat.bottom).toBeLessThanOrEqual(geometry.tr.bottom + 1);
      }
      for (const card of geometry.cards) {
        expect(card.rect.width).toBeGreaterThan(0);
        expect(card.rect.height).toBeGreaterThan(0);
        expect(card.imageLoaded || card.fallback).toBe(true);
      }
      expect(pageErrors).toEqual([]);
    });
  }
}
