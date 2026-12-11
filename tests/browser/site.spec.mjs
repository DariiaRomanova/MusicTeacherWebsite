import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const locales = ['es', 'en', 'ru', 'uk'];
const widths = [320, 375, 480, 767, 768, 900, 901, 1017, 1100, 1101, 1440, 1920, 2560];
test('automated WCAG audit: four locales, closed and expanded controls', async ({ page }) => {
  for (const locale of locales) {
    await page.goto(`/${locale}/`);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator('#more').evaluate((element) => (element.open = true));
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      report.violations.map((item) => ({
        id: item.id,
        nodes: item.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  }
});
for (const locale of locales) {
  test(`${locale}: responsive boundaries, images, anchors, FAQ and localized form`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/${locale}/`);
    await page.locator('h1').waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(70);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `Overflow ${locale} ${width}`,
      ).toBe(true);
      const heading = await page.locator('h1').boundingBox();
      expect(heading.width).toBeGreaterThan(100);
      if (width === 375 || width === 1440)
        await page.screenshot({
          path: `test-results/screenshots/${test.info().project.name}-${locale}-${width}.png`,
          fullPage: true,
        });
    }
    await page.setViewportSize({ width: 375, height: 812 });
    const toggle = page.locator('.menu-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await page.locator('.faq-list summary').first().click();
    await expect(page.locator('.faq-list details').first()).toHaveAttribute('open', '');
    await page.locator('.hero [data-goal=consultation]').click();
    await expect(page.locator('#goal')).toHaveValue('consultation');
    await page.locator('#goal').selectOption('question');
    await page.locator('.hero [data-goal=trial]').click();
    await expect(page.locator('#goal')).toHaveValue('question');
    await page.locator('#submit').click();
    await expect(page.locator('#form-status')).toHaveAttribute('data-state', 'unavailable');
    const floating = page.locator('.floating-contact-trigger');
    await page.locator('#name').blur();
    await page.locator('#footer').scrollIntoViewIfNeeded();
    await page.locator('#footer .motion-toggle').focus();
    await floating.click();
    await expect(floating).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(floating).toBeFocused();
    await page.locator('.language-switcher summary').click();
    await page.locator('a[data-locale=en]').click();
    await expect(page).toHaveURL(/\/en\/#contact$/);
    expect(errors).toEqual([]);
  });
}
test('form validates, retains data, checks uncertain operation, and confirms only a server success', async ({
  page,
}) => {
  await page.goto('/en/');
  await page.locator('#request').evaluate((form) => (form.dataset.enabled = 'true'));
  let calls = 0;
  let outcome = 'unknown';
  const actions = [];
  await page.route('**/api/contact', async (route) => {
    calls++;
    if (route.request().method() === 'GET') return route.fulfill({ json: { token: 'test-key' } });
    actions.push(route.request().postDataJSON().action);
    return route.fulfill({ status: outcome === 'sent' ? 200 : 202, json: { state: outcome } });
  });
  await page.locator('#submit').click();
  await expect(page.locator('#name')).toHaveAttribute('aria-invalid', 'true');
  expect(calls).toBe(0);
  await page.locator('#name').fill('Єва');
  await page.locator('#contact-value').fill('@music_user');
  await page.locator('#submit').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state', 'unknown');
  await expect(page.locator('#name')).toHaveValue('Єва');
  await expect(page.locator('#name')).toBeDisabled();
  outcome = 'sent';
  await page.locator('#submit').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state', 'sent');
  expect(actions).toEqual(['submit', 'status']);
  await expect(page.locator('#submit')).toBeDisabled();
});
test('offline and definitive rejection preserve values; retry uses the same operation', async ({
  page,
  context,
}) => {
  await page.goto('/en/');
  await page.locator('#request').evaluate((form) => (form.dataset.enabled = 'true'));
  await page.locator('#name').fill('Eva');
  await page.locator('#contact-value').fill('@music_user');
  await context.setOffline(true);
  await page.locator('#submit').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state', 'offline');
  await context.setOffline(false);
  let attempt = 0;
  const keys = [];
  await page.route('**/api/contact', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { token: 'same-key' } });
    const body = route.request().postDataJSON();
    keys.push(body.token);
    attempt++;
    if (attempt === 2) expect(body.retry).toBe(true);
    return route.fulfill({
      status: attempt === 1 ? 502 : 200,
      json: { state: attempt === 1 ? 'failed' : 'sent' },
    });
  });
  await page.locator('#submit').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state', 'failed');
  await page.locator('#submit').click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-state', 'sent');
  expect(keys).toEqual(['same-key', 'same-key']);
});
test('keyboard, reduced motion, no-JS contacts and locale entry', async ({ page, browser }) => {
  await page.goto('/ru/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#home')).toBeFocused();
  await expect(page.locator('html')).toHaveClass(/motion-off/);
  await page.mouse.move(150, 200);
  expect(
    await page
      .locator('.trail-note')
      .evaluateAll((notes) => notes.flatMap((note) => note.getAnimations()).length),
  ).toBe(0);
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 800 },
  });
  const plain = await context.newPage();
  await plain.goto('http://127.0.0.1:4322/');
  await expect(plain.locator('[data-locale]')).toHaveCount(4);
  await plain.goto('http://127.0.0.1:4322/es/');
  await expect(plain.locator('#contact a[href="https://t.me/daria_o_romanova"]')).toBeVisible();
  await expect(plain.locator('#submit')).toBeDisabled();
  await context.close();
});
