const { test, expect } = require('@playwright/test');

test('garage loads and track selector opens', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:4173/asphalt-preview.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#game-canvas')).toBeVisible();
  await expect(page.locator('#route-load-status')).toContainText('GARAGE 3D PRONTO', { timeout: 60000 });
  await page.locator('#open-track-choice').click();
  await expect(page.locator('#track-choice-panel')).toBeVisible();
  await expect(page.locator('#levels-grid')).not.toBeEmpty();
  expect(pageErrors).toEqual([]);
});

test('first career level enters the race HUD', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:4173/asphalt-preview.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#route-load-status')).toContainText('GARAGE 3D PRONTO', { timeout: 60000 });
  await page.locator('#open-track-choice').click();
  await expect(page.locator('#levels-grid')).not.toBeEmpty();
  await page.locator('#levels-grid').locator('button', { hasText: 'GAREGGIA' }).first().click();
  await expect(page.locator('#race-loading-overlay')).toBeHidden({ timeout: 120000 });
  await expect(page.locator('#race-hud')).toBeVisible({ timeout: 30000 });
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('#hud-speed')).not.toHaveText('0', { timeout: 10000 });
  await page.waitForTimeout(1200);
  const speedBeforeBrake = Number(await page.locator('#hud-speed').innerText());
  expect(speedBeforeBrake).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowDown');
  const speedAfterBrake = Number(await page.locator('#hud-speed').innerText());
  expect(speedAfterBrake).toBeLessThan(speedBeforeBrake);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowLeft');
  await expect(page.locator('#hud-speed')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
