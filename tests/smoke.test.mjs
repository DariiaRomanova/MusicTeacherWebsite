import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const packagePath = require.resolve('astro/package.json');
const { bin } = JSON.parse(await readFile(packagePath, 'utf8'));
const cli = resolve(dirname(packagePath), bin.astro);

async function availablePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

async function startServer(command) {
  const port = await availablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    [
      cli,
      command,
      ...(command === 'dev' ? ['--ignore-lock'] : []),
      '--host',
      '127.0.0.1',
      '--port',
      `${port}`,
    ],
    {
      cwd: root,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', NO_COLOR: '1' },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let output = '';
  let spawnError;
  child.stdout.on('data', (data) => (output += data));
  child.stderr.on('data', (data) => (output += data));
  child.on('error', (error) => (spawnError = error));

  async function stop() {
    if (child.exitCode !== null || child.signalCode !== null || spawnError) return;
    const closed = once(child, 'close');
    child.kill();
    await closed;
  }

  try {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (spawnError) throw spawnError;
      if (child.exitCode !== null) throw new Error(`${command} exited early:\n${output}`);
      try {
        const response = await fetch(baseUrl, { signal: AbortSignal.timeout(5_000) });
        if (response.ok) return { baseUrl, stop };
        throw new Error(`${command} returned HTTP ${response.status}:\n${await response.text()}`);
      } catch (error) {
        if (!(error instanceof TypeError) && error.name !== 'TimeoutError') throw error;
      }
      await delay(100);
    }
    throw new Error(`${command} did not start within 30 seconds:\n${output}`);
  } catch (error) {
    await stop();
    throw error;
  }
}

async function verifyShell(baseUrl) {
  const response = await fetch(baseUrl, { signal: AbortSignal.timeout(10_000) });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  const html = await response.text();
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<html\s+lang="en"/);
  assert.match(html, /<meta\s+name="robots"\s+content="noindex, nofollow"/);
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<main\s/);
  for (const locale of ['es', 'en', 'ru', 'uk']) {
    const localized = await fetch(`${baseUrl}/${locale}/`);
    assert.equal(localized.status, 200);
    const page = await localized.text();
    assert.match(page, new RegExp(`<html\\s+lang="${locale}"`));
    assert.equal((page.match(/<h1(?:\s|>)/g) || []).length, 1);
    for (const section of [
      'home',
      'lessons',
      'about',
      'pricing',
      'start',
      'faq',
      'contact',
      'footer',
    ])
      assert.ok(page.includes(`id="${section}"`));
    assert.ok(page.includes('tel:+34643923766'));
    assert.ok(!page.includes('data-demo'));
    assert.equal((await fetch(`${baseUrl}/${locale}/privacy/`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/${locale}/legal-notice/`)).status, 200);
  }
  assert.match(await (await fetch(`${baseUrl}/robots.txt`)).text(), /Disallow: \//);
  assert.equal((await fetch(`${baseUrl}/missing-page`)).status, 404);

  for (const [, assetPath] of html.matchAll(/href="(\/_astro\/[^"?#]+\.css)"/g)) {
    const asset = await fetch(new URL(assetPath, baseUrl), {
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(asset.status, 200, `Missing stylesheet: ${assetPath}`);
    assert.match(asset.headers.get('content-type'), /text\/css/);
  }
}

test(
  'Local development: four complete locales, legal drafts, assets and 404 work over HTTP',
  { timeout: 90_000 },
  async (t) => {
    const server = await startServer('dev');
    t.after(server.stop);
    await verifyShell(server.baseUrl);
  },
);

test(
  'Production preview: built HTML and its stylesheet are served',
  { timeout: 45_000 },
  async (t) => {
    const server = await startServer('preview');
    t.after(server.stop);
    await verifyShell(server.baseUrl);
  },
);
