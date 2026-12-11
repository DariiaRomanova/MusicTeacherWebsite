import { validateContact } from '../contracts/contact';
import type { ContactPayload, ContactStatus } from '../contracts/contact';

export function initForm(): void {
  const candidate = document.querySelector<HTMLFormElement>('#request');
  if (!candidate) return;
  const form = candidate;
  const submit = form.querySelector<HTMLButtonElement>('#submit')!;
  const fields = form.querySelector<HTMLFieldSetElement>('fieldset')!;
  const status = form.querySelector<HTMLElement>('#form-status')!;
  const newRequest = form.querySelector<HTMLButtonElement>('.new-request')!;
  const messages = JSON.parse(form.dataset['messages']!) as Record<string, string>;
  let token: string | undefined;
  let payload: ContactPayload | undefined;
  let busy = false;
  let uncertain = false;
  let state: ContactStatus | undefined;
  const edited = new Set<string>();
  const control = (name: string) =>
    form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
  function show(next: ContactStatus): void {
    state = next;
    status.textContent = messages[next] ?? messages['failed']!;
    status.dataset['state'] = next;
    status.hidden = false;
    submit.textContent =
      next === 'sending'
        ? form.dataset['sending']!
        : uncertain
          ? form.dataset['retry']!
          : form.dataset['submit']!;
  }
  function retainToken(value: string | undefined): void {
    token = value;
    try {
      if (value) sessionStorage.setItem('music-operation', value);
      else sessionStorage.removeItem('music-operation');
    } catch {
      /* In-tab protection remains available. */
    }
  }
  function reset(): void {
    retainToken(undefined);
    payload = undefined;
    uncertain = false;
    state = undefined;
    fields.disabled = false;
    newRequest.hidden = true;
    submit.disabled = false;
    submit.textContent = form.dataset['submit']!;
    status.hidden = true;
  }
  try {
    const saved = sessionStorage.getItem('music-operation');
    if (saved) {
      token = saved;
      uncertain = true;
      fields.disabled = true;
      newRequest.hidden = false;
      show('unknown');
    }
  } catch {
    /* Storage is optional. */
  }
  submit.disabled = false;
  form.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement;
    edited.add(target.name);
  });
  const method = control('method');
  method.addEventListener('change', () => {
    const contact = control('contact') as HTMLInputElement;
    contact.type = method.value === 'email' ? 'email' : method.value === 'phone' ? 'tel' : 'text';
    contact.autocomplete =
      method.value === 'email' ? 'email' : method.value === 'phone' ? 'tel' : 'off';
    contact.placeholder =
      method.value === 'telegram'
        ? '@username'
        : method.value === 'phone'
          ? '+34 …'
          : 'name@example.org';
  });
  document
    .querySelectorAll<HTMLAnchorElement>(
      '[data-goal],[data-service],[data-show-format],.form-shortcut',
    )
    .forEach((link) =>
      link.addEventListener('click', () => {
        if (!uncertain) {
          for (const key of ['goal', 'service'] as const) {
            const value = link.dataset[key];
            if (value && !edited.has(key)) control(key).value = value;
          }
        }
        const more = form.querySelector<HTMLDetailsElement>('#more')!;
        if (link.dataset['service'] || link.hasAttribute('data-show-format')) more.open = true;
        window.setTimeout(() => {
          if (!uncertain) control('name').focus({ preventScroll: true });
        }, 0);
      }),
    );
  newRequest.addEventListener('click', () => {
    if (uncertain && !window.confirm(messages['unknown'])) return;
    reset();
    control('name').focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    if (form.dataset['enabled'] !== 'true') {
      show('unavailable');
      return;
    }
    if (!navigator.onLine) {
      show('offline');
      return;
    }
    const retrying = state === 'failed' && payload !== undefined;
    if (!uncertain && !retrying) {
      const input = Object.fromEntries(new FormData(form));
      input['locale'] = form.dataset['locale']!;
      const validation = validateContact(input);
      form.querySelectorAll<HTMLElement>('.field').forEach((field) => {
        field.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
        field.querySelector<HTMLElement>('.error-text')?.setAttribute('hidden', '');
      });
      if (!validation.data) {
        for (const key of Object.keys(validation.errors)) {
          const name = key === 'contact' ? 'contact-value' : key;
          const element = form.querySelector<HTMLElement>(`#${name}`);
          element?.setAttribute('aria-invalid', 'true');
          form.querySelector(`#${name}-error`)?.removeAttribute('hidden');
          element?.closest('details')?.setAttribute('open', '');
        }
        show('invalid');
        const invalid = form.querySelector<HTMLElement>('[aria-invalid=true]');
        invalid?.focus();
        return;
      }
      payload = validation.data;
    }
    busy = true;
    fields.disabled = true;
    submit.disabled = true;
    show('sending');
    let postStarted = false;
    try {
      if (!token) {
        const keyResponse = await fetch('/api/contact', {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        });
        if (!keyResponse.ok) {
          show(keyResponse.status === 429 ? 'rate_limited' : 'unavailable');
          return;
        }
        const key = (await keyResponse.json()) as { token?: string };
        if (!key.token) throw new Error('Missing operation key');
        retainToken(key.token);
      }
      const action = uncertain ? 'status' : 'submit';
      postStarted = true;
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ token, action, data: payload, retry: retrying }),
        signal: AbortSignal.timeout(12_000),
      });
      if (response.status === 429) {
        show('rate_limited');
        return;
      }
      const result = (await response.json()) as { state?: ContactStatus };
      const next = result.state && result.state in messages ? result.state : 'unknown';
      if (next === 'sent') {
        uncertain = false;
        fields.disabled = true;
        newRequest.hidden = false;
        retainToken(undefined);
        show('sent');
        form.dispatchEvent(new CustomEvent('contact:success', { bubbles: true }));
      } else if (
        ['sending', 'unknown', 'conflict', 'expired'].includes(next) ||
        (action === 'status' && next === 'unavailable')
      ) {
        uncertain = true;
        fields.disabled = true;
        newRequest.hidden = false;
        show(next === 'sending' ? 'unknown' : next);
      } else if (next === 'failed') {
        uncertain = false;
        fields.disabled = true;
        newRequest.hidden = false;
        show('failed');
      } else {
        show(next);
      }
    } catch {
      if (postStarted) {
        uncertain = true;
        fields.disabled = true;
        newRequest.hidden = false;
        show('unknown');
      } else show('unavailable');
    } finally {
      busy = false;
      if (!uncertain && state !== 'sent' && state !== 'failed') fields.disabled = false;
      submit.disabled = state === 'sent';
      submit.textContent = uncertain ? form.dataset['retry']! : form.dataset['submit']!;
    }
  });
}
