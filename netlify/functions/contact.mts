import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import { createContactHandler } from '../../src/server/contact-handler.ts';
import type { Operation, OperationStore } from '../../src/server/submissions.ts';

export default async function handler(request: Request): Promise<Response> {
  const env = process.env;
  const config = {
    enabled: env['CONTACT_ENABLED'] === 'true',
    secret: env['CONTACT_OPERATION_SECRET'] ?? '',
    botToken: env['TELEGRAM_BOT_TOKEN'] ?? '',
    chatId: env['TELEGRAM_CHAT_ID'] ?? '',
    origin: env['SITE_URL'] ?? '',
  };
  return createContactHandler(config, (): OperationStore => {
    const store = getStore({ name: 'contact-operations', consistency: 'strong' });
    return {
      async read(id) {
        const result = await store.getWithMetadata(id, { type: 'json' });
        if (result && !result.etag) throw new Error('Missing storage ETag');
        return result ? { data: result.data as Operation, etag: result.etag! } : null;
      },
      async write(id, data, condition) {
        return store.setJSON(id, data, condition);
      },
    };
  })(request);
}
export const config: Config = {
  path: '/api/contact',
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
