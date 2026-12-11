import { test, expect } from '@playwright/test';

test('menu links really scroll to their sections on desktop and mobile in all locales', async ({
  page,
}) => {
  for (const locale of ['es', 'en', 'ru', 'uk']) {
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}/`);
      for (const id of ['lessons', 'about', 'pricing', 'contact']) {
        if (width <= 1100) await page.locator('.menu-toggle').click();
        await page
          .locator(`${width <= 1100 ? '#mobile-menu' : '.desktop-nav'} a[href="#${id}"]`)
          .click();
        await expect(page).toHaveURL(new RegExp(`/${locale}/#${id}$`));
        await expect
          .poll(async () =>
            page
              .locator(`#${id}`)
              .evaluate((element) =>
                Math.abs(
                  element.getBoundingClientRect().top -
                    document.querySelector('.header').getBoundingClientRect().bottom -
                    16,
                ),
              ),
          )
          .toBeLessThanOrEqual(2);
        expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
        if (width <= 1100)
          await expect(page.locator('.menu-toggle')).toHaveAttribute('aria-expanded', 'false');
      }
      // Reusing the same hash must scroll again, even after a manual return to top.
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      if (width <= 1100) await page.locator('.menu-toggle').click();
      await page
        .locator(`${width <= 1100 ? '#mobile-menu' : '.desktop-nav'} a[href="#contact"]`)
        .press('Enter');
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
    }
  }
});

test('fade-in repeats after leaving the viewport; anchors and reduced motion stay immediately readable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    window.__fades = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      if (this.matches('[data-reveal]'))
        window.__fades.push({
          tag: this.tagName,
          section: this.closest('section')?.id,
          heading: this.matches('.section-head'),
          from: frames[0].opacity,
          to: frames[1].opacity,
        });
      return animation;
    };
  });
  await page.goto('/ru/');
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.__fades.some((item) => item.tag === 'H1' && item.from === 0 && item.to === 1),
      ),
    )
    .toBe(true);
  await expect(page.locator('.hero .cta-row')).toBeVisible();
  await page.locator('.desktop-nav a[href="#about"]').click();
  await expect
    .poll(() =>
      page.evaluate(
        () => window.__fades.filter((item) => item.section === 'about' && item.heading).length,
      ),
    )
    .toBe(1);
  await page.locator('#home').scrollIntoViewIfNeeded();
  const heading = page.locator('#about .section-head');
  await expect(heading).not.toHaveAttribute('data-revealed');
  for (const [index, exitSection] of ['#pricing', '#home'].entries()) {
    await heading.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page.evaluate(
          () => window.__fades.filter((item) => item.section === 'about' && item.heading).length,
        ),
      )
      .toBe(index + 2);
    // Small scrolls while still visible must not restart the effect.
    await page.evaluate(() => scrollBy({ top: 8, behavior: 'instant' }));
    await page.waitForTimeout(100);
    expect(
      await page.evaluate(
        () => window.__fades.filter((item) => item.section === 'about' && item.heading).length,
      ),
    ).toBe(index + 2);
    await page.locator(`${exitSection} [data-reveal]`).first().scrollIntoViewIfNeeded();
    await expect(heading).not.toHaveAttribute('data-revealed');
    expect(await heading.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveClass(/motion-off/);
  await expect
    .poll(() =>
      page
        .locator('[data-reveal]')
        .evaluateAll((elements) => elements.flatMap((element) => element.getAnimations()).length),
    )
    .toBe(0);
  await page.goto('/ru/#about');
  await expect(page.locator('#about .section-head')).toHaveAttribute('data-revealed', '');
  expect(
    await page
      .locator('#about .section-head')
      .evaluate((element) => getComputedStyle(element).opacity),
  ).toBe('1');
  expect(await page.locator('.floating-contact-trigger svg image').count()).toBe(0);
});
