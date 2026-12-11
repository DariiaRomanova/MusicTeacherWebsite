import { validateContact, limits } from '../contracts/contact.ts';
import { issueOperation, verifyOperation, deliverOperation } from './submissions.ts';
import type { OperationStore } from './submissions.ts';
import { sendTelegram } from './telegram.ts';

export interface ContactConfig {
  enabled: boolean;
  secret: string;
  botToken: string;
  chatId: string;
  origin: string;
}
function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
async function boundedJSON(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Empty body');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limits.bodyBytes) {
        await reader.cancel();
        throw new Error('Body too large');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function createContactHandler(
  config: ContactConfig,
  getStore: () => OperationStore,
  fetcher: typeof fetch = fetch,
) {
  return async (request: Request): Promise<Response> => {
    if (!['GET', 'POST'].includes(request.method))
      return new Response(null, {
        status: 405,
        headers: { Allow: 'GET, POST', 'Cache-Control': 'no-store' },
      });
    if (
      !config.enabled ||
      config.secret.length < 32 ||
      !config.botToken ||
      !config.chatId ||
      !config.origin
    )
      return json({ state: 'unavailable' }, 503);
    const origin = request.headers.get('origin');
    if (
      (origin && origin !== config.origin) ||
      request.headers.get('sec-fetch-site') === 'cross-site'
    )
      return json({ state: 'invalid' }, 403);
    if (request.method === 'GET') return json({ token: issueOperation(config.secret) });
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
      return json({ state: 'invalid' }, 415);
    let raw: Record<string, unknown>;
    try {
      const body = await boundedJSON(request);
      if (!body || typeof body !== 'object' || Array.isArray(body))
        return json({ state: 'invalid' }, 400);
      raw = body as Record<string, unknown>;
    } catch {
      return json({ state: 'invalid' }, 400);
    }
    const operation = verifyOperation(raw['token'], config.secret);
    if (!operation) return json({ state: 'expired' }, 400);
    try {
      if (raw['action'] === 'status') {
        const stored = await getStore().read(operation.id);
        return json(
          { state: stored?.data.state ?? 'unavailable', id: operation.id },
          stored ? 200 : 404,
        );
      }
      const validation = validateContact(raw['data']);
      if (!validation.data) return json({ state: 'invalid', errors: validation.errors }, 422);
      const data = validation.data;
      const result = await deliverOperation(
        getStore(),
        operation,
        data,
        config.secret,
        () => sendTelegram(data, operation.id, Date.now(), config.botToken, config.chatId, fetcher),
        raw['retry'] === true,
      );
      return json(
        result,
        result.state === 'conflict'
          ? 409
          : result.state === 'sent'
            ? 200
            : result.state === 'failed'
              ? 502
              : 202,
      );
    } catch {
      return json({ state: 'unavailable', id: operation.id }, 503);
    }
  };
}
