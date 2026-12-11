import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import type { Operation } from '../../src/server/submissions.ts';
import { operationLifetime } from '../../src/server/submissions.ts';

export default async function cleanup(): Promise<void> {
  const days = Number(process.env['CONTACT_RETENTION_DAYS']);
  // No deletion until an explicit retention value has been configured.
  if (!Number.isInteger(days) || days < 2 || days > 30) return;
  const cutoff = Date.now() - days * 86_400_000;
  const store = getStore({ name: 'contact-operations', consistency: 'strong' });
  for await (const page of store.list({ paginate: true })) {
    for (const blob of page.blobs) {
      const record = (await store.get(blob.key, { type: 'json' })) as Operation | null;
      if (record && record.createdAt < cutoff && record.expiresAt < Date.now() - operationLifetime)
        await store.delete(blob.key);
    }
  }
}
export const config: Config = { schedule: '0 3 * * *' };
