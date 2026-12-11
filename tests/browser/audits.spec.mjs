import { test, expect } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';

test('locale preference, direct URLs, storage failure, and 720 CSS-pixel reflow', async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:4322',
    locale: 'ru-RU',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/');
  await expect(page).toHaveURL(/\/ru\/$/);
  await page.locator('.language-switcher summary').click();
  await page.locator('a[data-locale=uk]').click();
  await page.goto('/');
  await expect(page).toHaveURL(/\/uk\/$/);
  // 1440 physical pixels at 200% browser zoom give a 720 CSS-pixel viewport.
  // This checks equivalent layout reflow, not native browser zoom controls.
  await page.setViewportSize({ width: 720, height: 500 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await context.close();
  const blocked = await browser.newContext({ baseURL: 'http://127.0.0.1:4322', locale: 'de-DE' });
  await blocked.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('Storage disabled');
      },
    });
  });
  const fallback = await blocked.newPage();
  await fallback.goto('/');
  await expect(fallback).toHaveURL(/\/en\/$/);
  await blocked.close();
});

test('production CSP over an HTTPS fixture permits scripts, fonts, art, and controls', async ({
  page,
}) => {
  const config = await readFile('netlify.toml', 'utf8');
  const policy = config.match(/Content-Security-Policy = "([^"]+)"/)[1];
  const violations = [];
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (event) =>
      window.__csp.push(event.violatedDirective),
    );
  });
  // Full HTTPS policy, including upgrade-insecure-requests. This reserved fixture
  // is fulfilled entirely from local preview; no real domain/network is used.
  await page.route('https://csp-test.invalid/**', async (route) => {
    const url = new URL(route.request().url());
    // A separate local request avoids forwarding the fixture Host header
    // (Firefox preserves it in route.fetch, which correctly triggers Vite's guard).
    const response = await page.request.get(`http://127.0.0.1:4322${url.pathname}${url.search}`);
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': policy },
    });
  });
  page.on('pageerror', (error) => violations.push(error.message));
  await page.goto('https://csp-test.invalid/en/');
  await expect(page.locator('#submit')).toBeEnabled();
  await page.locator('.faq-list summary').first().click();
  await page.locator('.hero-media img').evaluate((image) => image.decode());
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
  expect(violations).toEqual([]);
});

test('mobile lab measurements: three cold contexts per locale', async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'CDP throttling is specific to Chromium; no field CWV claim.',
  );
  test.setTimeout(180_000);
  const results = [];
  for (const locale of ['es', 'en', 'ru', 'uk']) {
    for (let run = 1; run <= 3; run++) {
      const context = await browser.newContext({
        baseURL: 'http://127.0.0.1:4322',
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 150,
        downloadThroughput: 200_000,
        uploadThroughput: 93_750,
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.addInitScript(() => {
        window.__lab = { lcp: 0, cls: 0, interactions: [] };
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) window.__lab.lcp = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if (!entry.hadRecentInput) window.__lab.cls += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if (entry.interactionId) window.__lab.interactions.push(entry.duration);
        }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
      });
      await page.goto(`/${locale}/`);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.hero-media img').evaluate((image) => image.decode());
      await page.waitForTimeout(1000);
      const initial = await page.evaluate(() => ({
        ...window.__lab,
        bytes: performance
          .getEntriesByType('resource')
          .reduce((total, entry) => total + entry.encodedBodySize, 0),
      }));
      await page.locator('.faq-list summary').first().click();
      await page.waitForTimeout(200);
      const interactions = await page.evaluate(() => window.__lab.interactions);
      results.push({ locale, run, ...initial, interactions });
      await context.close();
    }
  }
  await mkdir('test-results', { recursive: true });
  await writeFile(
    'test-results/performance.json',
    JSON.stringify(
      {
        browser: browser.version(),
        profile: {
          width: 375,
          height: 812,
          cpu: 4,
          latency: 150,
          downloadBytesPerSecond: 200000,
          reducedMotion: true,
        },
        results,
      },
      null,
      2,
    ),
  );
  for (const locale of ['es', 'en', 'ru', 'uk']) {
    const samples = results.filter((sample) => sample.locale === locale);
    const median = (key) => samples.map((sample) => sample[key]).sort((a, b) => a - b)[1];
    expect(median('lcp'), `${locale} lab LCP`).toBeLessThanOrEqual(2500);
    expect(median('cls'), `${locale} lab CLS`).toBeLessThanOrEqual(0.1);
  }
});
