import type { ContactPayload } from '../contracts/contact.ts';

export type Delivery = { state: 'sent'; messageId: number } | { state: 'failed' | 'unknown' };
export function telegramText(data: ContactPayload, id: string, now: number): string {
  return [
    `Music lesson enquiry · ${id}`,
    new Date(now).toISOString(),
    `Name: ${data.name}`,
    `${data.method}: ${data.contact}`,
    ...(['goal', 'service', 'format', 'audience', 'language', 'locale'] as const)
      .filter((key) => data[key])
      .map((key) => `${key}: ${data[key]}`),
    data.message ? `Message:\n${data.message}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
export async function sendTelegram(
  data: ContactPayload,
  id: string,
  now: number,
  token: string,
  chatId: string,
  fetcher: typeof fetch = fetch,
): Promise<Delivery> {
  try {
    const response = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: telegramText(data, id, now),
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(8_000),
      redirect: 'error',
    });
    const result: unknown = await response.json();
    if (result && typeof result === 'object' && 'ok' in result) {
      const body = result as {
        ok: unknown;
        result?: { message_id?: unknown };
        error_code?: unknown;
      };
      if (response.ok && body.ok === true && Number.isSafeInteger(body.result?.message_id))
        return { state: 'sent', messageId: body.result!.message_id as number };
      // Only a definitive Telegram rejection is safe to retry. Unknown HTTP/proxy errors are not.
      if (body.ok === false && [400, 401, 403, 429].includes(Number(body.error_code)))
        return { state: 'failed' };
    }
  } catch {
    /* Never log the exception: it may contain a token-bearing URL. */
  }
  return { state: 'unknown' };
}
