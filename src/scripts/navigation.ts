export function initNavigation(): void {
  const toggle = document.querySelector<HTMLButtonElement>('.menu-toggle');
  const menu = document.querySelector<HTMLElement>('#mobile-menu');
  if (!toggle || !menu) return;
  toggle.hidden = false;
  menu.hidden = true;
  const close = () => {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  };
  document.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (
      url.origin !== location.origin ||
      url.pathname !== location.pathname ||
      url.search !== location.search ||
      !url.hash
    )
      return;
    let id: string;
    try {
      id = decodeURIComponent(url.hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    close();
    // Close the menu before measuring the sticky header. Native activation can
    // otherwise be cancelled when the clicked mobile link becomes hidden.
    const header = document.querySelector<HTMLElement>('.header');
    const top =
      id === 'top'
        ? 0
        : Math.max(
            0,
            target.getBoundingClientRect().top +
              scrollY -
              (header?.getBoundingClientRect().height ?? 0) -
              16,
          );
    document.dispatchEvent(
      new CustomEvent('site:anchor-navigation', { detail: { id, keyboard: event.detail === 0 } }),
    );
    if (location.hash !== url.hash) history.pushState(null, '', url.hash);
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    const reduce =
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('motion-off');
    window.scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' });
  });
  toggle.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  menu.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) {
      close();
      toggle.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!(event.target as Element).closest('.header')) close();
  });
  const header = document.querySelector<HTMLElement>('.header');
  header?.addEventListener('focusout', (event) => {
    // activeElement can temporarily be body between focusout and focusin.
    // relatedTarget identifies the destination without closing under a pointer.
    if (!(event.relatedTarget instanceof Node) || !header.contains(event.relatedTarget)) close();
  });
  matchMedia('(min-width:1101px)').addEventListener('change', close);
}
export function initFloatingContact(): void {
  const widget = document.querySelector<HTMLElement>('.floating-contact');
  const button = widget?.querySelector<HTMLButtonElement>('.floating-contact-trigger');
  const panel = widget?.querySelector<HTMLElement>('.floating-contact-panel');
  if (!widget || !button || !panel) return;
  widget.hidden = false;
  const close = () => {
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', button.dataset['open']!);
    button.title = button.dataset['open']!;
  };
  button.addEventListener('click', () => {
    if (!panel.hidden) {
      close();
      return;
    }
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', button.dataset['close']!);
    button.title = button.dataset['close']!;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      close();
      button.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!widget.contains(event.target as Node)) close();
  });
  panel.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) close();
  });
  widget.addEventListener('focusout', (event) => {
    if (!(event.relatedTarget instanceof Node) || !widget.contains(event.relatedTarget)) close();
  });
}
