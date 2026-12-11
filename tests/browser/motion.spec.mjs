import { test, expect } from '@playwright/test';

test('motion preferences, bounded notes, press release and contact attention', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/');
  await expect(page.locator('.motion-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(50, 150);
  await page.mouse.move(500, 350, { steps: 30 });
  await expect(page.locator('.trail-note')).toHaveCount(18);
  expect(
    await page
      .locator('.trail-note')
      .evaluateAll((notes) => notes.flatMap((note) => note.getAnimations()).length),
  ).toBeLessThanOrEqual(18);
  const action = page.locator('.hero [data-goal=trial]');
  await action.dispatchEvent('pointerdown', { button: 0 });
  await expect(action).toHaveClass(/is-pressed/);
  await page.dispatchEvent('body', 'pointercancel');
  await expect(action).not.toHaveClass(/is-pressed/);
  await expect(page.locator('.floating-contact')).toHaveClass(/is-playing/, { timeout: 6000 });
  await page.locator('.floating-contact-trigger').focus();
  await expect(page.locator('.floating-contact')).not.toHaveClass(/is-playing/);
  await page.locator('.motion-toggle').click();
  await expect(page.locator('html')).toHaveClass(/motion-off/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/motion-off/);
  await page.locator('.motion-toggle').click();
  await expect(page.locator('html')).not.toHaveClass(/motion-off/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveClass(/motion-off/);
  expect(
    await page
      .locator('.trail-note')
      .evaluateAll((notes) => notes.flatMap((note) => note.getAnimations()).length),
  ).toBe(0);
});
