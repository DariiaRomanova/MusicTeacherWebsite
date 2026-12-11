export const limits = { name: 100, contact: 254, message: 1000, bodyBytes: 16_384 } as const;
export const choices = {
  method: ['telegram', 'phone', 'email'],
  goal: ['', 'trial', 'consultation', 'question'],
  service: ['', 'piano', 'theory', 'vocal', 'performance'],
  format: ['', 'home', 'online'],
  audience: ['', 'self', 'child', 'other'],
  language: ['', 'ru', 'uk', 'en'],
  locale: ['es', 'en', 'ru', 'uk'],
} as const;
export type ContactPayload = { name: string; contact: string; message: string; website: string } & {
  [K in keyof typeof choices]: (typeof choices)[K][number];
};
export type FieldErrors = Partial<Record<keyof ContactPayload, string>>;
export type ContactStatus =
  | 'sending'
  | 'sent'
  | 'failed'
  | 'unknown'
  | 'invalid'
  | 'offline'
  | 'rate_limited'
  | 'unavailable'
  | 'conflict'
  | 'expired';

export function validateContact(input: unknown): { data?: ContactPayload; errors: FieldErrors } {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return { errors: { name: 'invalid' } };
  const raw = input as Record<string, unknown>;
  const errors: FieldErrors = {};
  const strings: Record<string, string> = {};
  for (const key of ['name', 'contact', 'message', 'website'] as const) {
    const value = raw[key] ?? '';
    if (typeof value !== 'string') errors[key] = 'invalid';
    strings[key] = typeof value === 'string' ? value.trim() : '';
  }
  const name = strings['name']!;
  const contact = strings['contact']!;
  const hasControl = (text: string) =>
    Array.from(text).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
  if (!name || name.length > limits.name || hasControl(name)) errors.name = 'invalid';
  if (!contact || contact.length > limits.contact || hasControl(contact))
    errors.contact = 'invalid';
  if (strings['message']!.length > limits.message) errors.message = 'invalid';
  if (strings['website']) errors.website = 'invalid';
  const values: Record<string, string> = {};
  for (const key of Object.keys(choices) as (keyof typeof choices)[]) {
    const value = raw[key] ?? '';
    if (typeof value !== 'string' || !(choices[key] as readonly string[]).includes(value))
      errors[key] = 'invalid';
    else values[key] = value;
  }
  if (values['method'] === 'telegram' && !/^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(contact))
    errors.contact = 'invalid';
  if (
    values['method'] === 'phone' &&
    (!/^\+?[\d\s().-]+$/.test(contact) || !/^\d{7,15}$/.test(contact.replace(/\D/g, '')))
  )
    errors.contact = 'invalid';
  if (values['method'] === 'email' && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(contact))
    errors.contact = 'invalid';
  if (Object.keys(errors).length) return { errors };
  return { data: { ...strings, ...values } as ContactPayload, errors };
}
