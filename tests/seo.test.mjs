import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';
import test from 'node:test';
const require = createRequire(import.meta.url);
const packagePath = require.resolve('astro/package.json');
const { bin } = JSON.parse(await readFile(packagePath, 'utf8'));
const cli = resolve(dirname(packagePath), bin.astro);
const origin = 'https://music-test.invalid'; // Reserved test fixture, never a public site.
const run = promisify(execFile);
const env = {
  ...process.env,
  SITE_URL: origin,
  ENABLE_INDEXING: 'true',
  RELEASE_APPROVED: 'true',
  ASTRO_TELEMETRY_DISABLED: '1',
};

test('indexing requires an explicit release flag', async () => {
  await assert.rejects(
    run(process.execPath, [cli, 'build', '--outDir', '.cache/seo-rejected'], {
      env: { ...env, RELEASE_APPROVED: 'false' },
      timeout: 30_000,
      windowsHide: true,
    }),
    (error) => `${error.stdout}${error.stderr}`.includes('Indexing requires'),
  );
});
test('canonical, reciprocal hreflang, OG and sitemap use one configured origin', async () => {
  await run(process.execPath, [cli, 'build', '--outDir', '.cache/seo-build'], {
    env,
    timeout: 30_000,
    windowsHide: true,
  });
  for (const locale of ['es', 'en', 'ru', 'uk']) {
    const html = await readFile(`.cache/seo-build/${locale}/index.html`, 'utf8');
    assert.ok(html.includes(`rel="canonical" href="${origin}/${locale}/"`));
    for (const alternate of ['es', 'en', 'ru', 'uk'])
      assert.ok(html.includes(`hreflang="${alternate}" href="${origin}/${alternate}/"`));
    assert.ok(html.includes(`hreflang="x-default" href="${origin}/"`));
    assert.ok(html.includes(`property="og:url" content="${origin}/${locale}/"`));
    assert.match(html, /name="robots" content="index, follow"/);
    const legal = await readFile(`.cache/seo-build/${locale}/privacy/index.html`, 'utf8');
    assert.match(legal, /noindex, nofollow/);
  }
  const sitemap = await readFile('.cache/seo-build/sitemap.xml', 'utf8');
  assert.equal((sitemap.match(/<loc>/g) || []).length, 4);
  assert.ok(
    (await readFile('.cache/seo-build/robots.txt', 'utf8')).includes(
      `Sitemap: ${origin}/sitemap.xml`,
    ),
  );
});
