import assert from 'node:assert/strict';
import test from 'node:test';
import { validateContact } from '../src/contracts/contact.ts';
import { createContactHandler } from '../src/server/contact-handler.ts';
import {
  issueOperation,
  verifyOperation,
  deliverOperation,
  operationLifetime,
} from '../src/server/submissions.ts';
import { sendTelegram } from '../src/server/telegram.ts';

const secret = 'test-only-secret-with-at-least-32-characters';
const data = {
  name: 'Дарія',
  contact: '@music_user',
  method: 'telegram',
  message: 'Вітаю! <script>text only</script>',
  website: '',
  goal: 'trial',
  format: '',
  service: 'piano',
  audience: '',
  language: 'uk',
  locale: 'uk',
};
class MemoryStore {
  records = new Map();
  version = 0;
  failRead = false;
  failFinal = false;
  async read(id) {
    if (this.failRead) throw Error('Unavailable');
    return structuredClone(this.records.get(id) ?? null);
  }
  async write(id, data, condition) {
    if (this.failFinal && data.state === 'sent') throw Error('Unavailable');
    const old = this.records.get(id);
    if (
      (condition.onlyIfNew && old) ||
      (condition.onlyIfMatch && old?.etag !== condition.onlyIfMatch)
    )
      return { modified: false };
    const etag = String(++this.version);
    this.records.set(id, { data: structuredClone(data), etag });
    return { modified: true, etag };
  }
}
test('validation: Unicode, all methods, optional selections, trims, and hostile inputs', () => {
  assert.equal(validateContact(data).data.name, 'Дарія');
  assert.equal(validateContact({ ...data, name: '  Éva  ' }).data.name, 'Éva');
  for (const [method, contact] of [
    ['phone', '+34 (643) 923-766'],
    ['email', 'éva@example.org'],
    ['telegram', 'music_user'],
  ])
    assert.ok(validateContact({ ...data, method, contact }).data);
  for (const change of [
    { name: '' },
    { name: 'a'.repeat(101) },
    { contact: 'a'.repeat(255) },
    { message: 'a'.repeat(1001) },
    { method: 'fax' },
    { locale: 'de' },
    { language: 'es' },
    { website: 'spam' },
    { method: 'email', contact: 'bad@' },
    { method: 'phone', contact: '123' },
  ])
    assert.equal(validateContact({ ...data, ...change }).data, undefined);
  assert.equal(validateContact(null).data, undefined);
});
test('signed keys reject tampering, expiry, future keys, and incorrect secrets', () => {
  const now = Date.now();
  const token = issueOperation(secret, now);
  assert.ok(verifyOperation(token, secret, now));
  assert.equal(verifyOperation(token + 'x', secret, now), null);
  assert.equal(verifyOperation(token, 'different', now), null);
  assert.equal(verifyOperation(token, secret, now + operationLifetime), null);
});
test('concurrent identical submissions cause one delivery and cached success', async () => {
  const store = new MemoryStore();
  const operation = verifyOperation(issueOperation(secret), secret);
  let calls = 0;
  const deliver = async () => {
    calls++;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { state: 'sent', messageId: 42 };
  };
  const results = await Promise.all(
    Array.from({ length: 12 }, () => deliverOperation(store, operation, data, secret, deliver)),
  );
  assert.equal(calls, 1);
  assert.ok(results.some((result) => result.state === 'sent'));
  assert.equal((await deliverOperation(store, operation, data, secret, deliver)).state, 'sent');
  assert.equal(calls, 1);
  assert.equal(
    (await deliverOperation(store, operation, { ...data, name: 'Other' }, secret, deliver)).state,
    'conflict',
  );
  assert.equal(calls, 1);
  const record = store.records.get(operation.id).data;
  assert.ok(!JSON.stringify(record).includes(data.contact));
  assert.ok(!JSON.stringify(record).includes(data.message));
});
test('ambiguous delivery or lost status write never automatically sends again', async () => {
  for (const lostWrite of [false, true]) {
    const store = new MemoryStore();
    store.failFinal = lostWrite;
    const operation = verifyOperation(issueOperation(secret), secret);
    let calls = 0;
    const deliver = async () => {
      calls++;
      return lostWrite ? { state: 'sent', messageId: 1 } : { state: 'unknown' };
    };
    assert.equal(
      (await deliverOperation(store, operation, data, secret, deliver)).state,
      'unknown',
    );
    await deliverOperation(store, operation, data, secret, deliver, true);
    assert.equal(calls, 1);
  }
});
test('definitive rejection can retry once through a new atomic claim', async () => {
  const store = new MemoryStore();
  const operation = verifyOperation(issueOperation(secret), secret);
  let calls = 0;
  await deliverOperation(store, operation, data, secret, async () => {
    calls++;
    return { state: 'failed' };
  });
  const retry = () =>
    deliverOperation(
      store,
      operation,
      data,
      secret,
      async () => {
        calls++;
        return { state: 'sent', messageId: 1 };
      },
      true,
    );
  await Promise.all([retry(), retry()]);
  assert.equal(calls, 2);
});
test('Telegram treats text as plain text and distinguishes explicit rejection from ambiguity', async () => {
  let body;
  const mock = async (_url, options) => {
    body = JSON.parse(options.body);
    return Response.json({ ok: true, result: { message_id: 7 } });
  };
  assert.deepEqual(await sendTelegram(data, 'id', Date.now(), 'test', 'test', mock), {
    state: 'sent',
    messageId: 7,
  });
  assert.equal(body.parse_mode, undefined);
  assert.ok(body.text.includes(data.message));
  assert.equal(
    (
      await sendTelegram(data, 'id', 0, 'test', 'test', async () =>
        Response.json({ ok: false, error_code: 403 }, { status: 403 }),
      )
    ).state,
    'failed',
  );
  assert.equal(
    (
      await sendTelegram(data, 'id', 0, 'test', 'test', async () => {
        throw Error('timeout');
      })
    ).state,
    'unknown',
  );
});
test('HTTP handler fails closed, validates origin/body and does not send if storage fails', async () => {
  const store = new MemoryStore();
  let calls = 0;
  const config = {
    enabled: true,
    secret,
    botToken: 'test',
    chatId: 'test',
    origin: 'https://test.invalid',
  };
  const handler = createContactHandler(
    config,
    () => store,
    async () => {
      calls++;
      return Response.json({ ok: true, result: { message_id: 9 } });
    },
  );
  const token = (await (await handler(new Request(config.origin + '/api/contact'))).json()).token;
  const request = (body, headers = {}) =>
    new Request(config.origin + '/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  assert.equal(
    (await handler(request({ token, data }, { Origin: 'https://bad.invalid' }))).status,
    403,
  );
  assert.equal((await handler(request('x'.repeat(20_000)))).status, 400);
  assert.equal((await handler(request({ token, data: { ...data, name: '' } }))).status, 422);
  assert.equal(calls, 0);
  store.failRead = true;
  assert.equal((await handler(request({ token, data }))).status, 503);
  assert.equal(calls, 0);
  store.failRead = false;
  assert.equal((await handler(request({ token, data }))).status, 200);
  assert.equal(calls, 1);
  assert.equal((await handler(request({ token, data }))).status, 200);
  assert.equal(calls, 1);
  assert.equal((await handler(request({ token, action: 'status' }))).status, 200);
  assert.equal(
    (
      await createContactHandler(
        { ...config, enabled: false },
        () => store,
      )(new Request(config.origin))
    ).status,
    503,
  );
});
