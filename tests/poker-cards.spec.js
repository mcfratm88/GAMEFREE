const { test, expect } = require('@playwright/test');

for (const file of ['poker-preview.html', 'poker-guest.html']) {
  test(`Poker cards remain visible in ${file}`, async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto(`http://127.0.0.1:4173/${file}`, { waitUntil: 'domcontentloaded' });
    await page.locator('#playCpu').click();
    const localCards = page.locator('#topSeats .seat').first().locator('.cards .card');
    await expect(localCards).toHaveCount(2, { timeout: 15000 });
    await expect(localCards.first()).toBeVisible();
    await expect(localCards.last()).toBeVisible();
    await page.waitForTimeout(1800);
    const cardState = await localCards.evaluateAll(cards => cards.map(card => ({
      visible: !!(card.offsetWidth && card.offsetHeight),
      imageLoaded: !!card.querySelector('img')?.naturalWidth,
      fallback: !!card.querySelector('.card-fallback'),
      text: card.textContent.trim()
    })));
    expect(cardState.every(card => card.visible)).toBe(true);
    expect(cardState.every(card => card.imageLoaded || card.fallback)).toBe(true);
    expect(pageErrors).toEqual([]);
  });
}
