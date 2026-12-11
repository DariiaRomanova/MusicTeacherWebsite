import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { ContactPayload } from '../contracts/contact.ts';
import type { Delivery } from './telegram.ts';

export const operationLifetime = 24 * 60 * 60 * 1000;
export interface Operation {
  id: string;
  fingerprint: string;
  state: 'sending' | 'sent' | 'failed' | 'unknown';
  createdAt: number;
  expiresAt: number;
  updatedAt: number;
  messageId?: number;
}
export interface StoredOperation {
  data: Operation;
  etag: string;
}
export interface OperationStore {
  read(id: string): Promise<StoredOperation | null>;
  write(
    id: string,
    data: Operation,
    condition: { onlyIfNew: true } | { onlyIfMatch: string },
  ): Promise<{ modified: boolean; etag?: string }>;
}
function hmac(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('base64url');
}
export function issueOperation(secret: string, now = Date.now()): string {
  const body = `${randomUUID()}.${now + operationLifetime}`;
  return `${body}.${hmac(body, secret)}`;
}
export function verifyOperation(
  token: unknown,
  secret: string,
  now = Date.now(),
): { id: string; expiresAt: number } | null {
  if (typeof token !== 'string' || token.length > 200) return null;
  const match = /^([\da-f-]{36})\.(\d{13})\.([\w-]{43})$/.exec(token);
  if (!match) return null;
  const [, id, expiry, signature] = match;
  const expected = hmac(`${id}.${expiry}`, secret);
  if (!timingSafeEqual(Buffer.from(signature!), Buffer.from(expected))) return null;
  const expiresAt = Number(expiry);
  if (expiresAt <= now || expiresAt > now + operationLifetime) return null;
  return { id: id!, expiresAt };
}
export function payloadFingerprint(data: ContactPayload, secret: string): string {
  return hmac(JSON.stringify(data), secret);
}
export async function deliverOperation(
  store: OperationStore,
  operation: { id: string; expiresAt: number },
  data: ContactPayload,
  secret: string,
  deliver: () => Promise<Delivery>,
  retry = false,
  now = Date.now(),
): Promise<{ state: Operation['state'] | 'conflict'; id: string }> {
  const fingerprint = payloadFingerprint(data, secret);
  let stored = await store.read(operation.id);
  if (stored) {
    if (stored.data.fingerprint !== fingerprint) return { state: 'conflict', id: operation.id };
    if (stored.data.state !== 'failed' || !retry)
      return { state: stored.data.state, id: operation.id };
    const claim = await store.write(
      operation.id,
      { ...stored.data, state: 'sending', updatedAt: now },
      { onlyIfMatch: stored.etag },
    );
    if (!claim.modified) {
      const current = await store.read(operation.id);
      return { state: current?.data.state ?? 'unknown', id: operation.id };
    }
    stored = { data: { ...stored.data, state: 'sending', updatedAt: now }, etag: claim.etag ?? '' };
  } else {
    const record: Operation = {
      ...operation,
      fingerprint,
      state: 'sending',
      createdAt: now,
      updatedAt: now,
    };
    const claim = await store.write(operation.id, record, { onlyIfNew: true });
    if (!claim.modified) {
      const current = await store.read(operation.id);
      return {
        state: current?.data.fingerprint === fingerprint ? current.data.state : 'conflict',
        id: operation.id,
      };
    }
    stored = { data: record, etag: claim.etag ?? '' };
  }
  // An absent ETag must not weaken the conditional-write guarantee.
  if (!stored.etag) return { state: 'unknown', id: operation.id };
  const result = await deliver();
  const final: Operation = {
    ...stored.data,
    state: result.state,
    updatedAt: now,
    ...(result.state === 'sent' ? { messageId: result.messageId } : {}),
  };
  try {
    const saved = await store.write(operation.id, final, { onlyIfMatch: stored.etag });
    return { state: saved.modified ? result.state : 'unknown', id: operation.id };
  } catch {
    return { state: 'unknown', id: operation.id };
  }
}
