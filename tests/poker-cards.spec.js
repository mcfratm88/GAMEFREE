const { test, expect } = require('@playwright/test');

for (const file of ['poker-preview.html', 'poker-guest.html']) {
  for (const viewport of [
    { name: 'normal embedded desktop', width: 1100, height: 560 },
    { name: 'normal embedded compact', width: 900, height: 480 },
    { name: 'fullscreen desktop', width: 1920, height: 1080 },
    { name: 'normal mobile', width: 390, height: 640 }
  ]) {
    test(`Poker seats do not overlap in ${viewport.name} (${file})`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(`http://127.0.0.1:4173/${file}`, { waitUntil: 'domcontentloaded' });
      await page.locator('#playCpu').click();
      await expect(page.locator('#pokerTable')).toBeVisible();
      await expect(page.locator('#pokerTable .seat')).toHaveCount(6, { timeout: 15000 });
      await expect(page.locator('#topSeats .seat:first-child .cards .card')).toHaveCount(2, { timeout: 15000 });
      await page.waitForTimeout(500);
      const seats = await page.locator('#pokerTable .seat').evaluateAll(nodes => nodes.map(el => {
        const r = el.getBoundingClientRect();
        return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};
      }));
      expect(seats).toHaveLength(6);
      for (let i=0;i<seats.length;i++) for (let j=i+1;j<seats.length;j++) {
        const a=seats[i],b=seats[j];
        const overlapX=Math.min(a.right,b.right)-Math.max(a.left,b.left);
        const overlapY=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        expect(overlapX > 2 && overlapY > 2, `Seats ${i} and ${j} overlap: ${JSON.stringify({a,b})}`).toBe(false);
      }
      for (const s of seats) {
        expect(s.width).toBeGreaterThan(0);
        expect(s.height).toBeGreaterThan(0);
      }
      if (viewport.width > 760 && viewport.height <= 700) {
        const overlapsCenter = await page.locator('#pokerTable').evaluate(table => {
          const center = table.querySelector(':scope > .center').getBoundingClientRect();
          return ['#topSeats .seat:first-child .cards', '#bottomSeats .seat:first-child .cards']
            .map(selector => {
              const cards = table.querySelector(selector).getBoundingClientRect();
              const overlapX = Math.min(cards.right, center.right) - Math.max(cards.left, center.left);
              const overlapY = Math.min(cards.bottom, center.bottom) - Math.max(cards.top, center.top);
              return overlapX > 1 && overlapY > 1;
            });
        });
        expect(overlapsCenter, 'Player hole cards must stay clear of the community-card area').toEqual([false, false]);
      }
      expect(errors).toEqual([]);
    });
  }
}
