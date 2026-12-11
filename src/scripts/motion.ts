export function initMotion(): void {
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const button = document.querySelector<HTMLButtonElement>('.motion-toggle');
  let preference = true;
  try {
    preference = localStorage.getItem('music-motion') !== 'off';
  } catch {
    /* Optional preference. */
  }
  let observer: IntersectionObserver | undefined;
  const reveals = new WeakMap<Element, Animation>();
  const layer = document.createElement('div');
  layer.className = 'note-trail';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const pool = Array.from({ length: 18 }, () => {
    const note = document.createElement('span');
    note.className = 'trail-note';
    layer.append(note);
    return note;
  });
  let active: HTMLElement | undefined;
  let next = 0;
  let lastTime = 0;
  let lastX = 0;
  let lastY = 0;
  let attention: ReturnType<typeof setTimeout> | undefined;
  let playing: ReturnType<typeof setTimeout> | undefined;
  const widget = document.querySelector<HTMLElement>('.floating-contact');
  const allowed = () => preference && !system.matches && !document.hidden;
  function showImmediately(root: Element): void {
    const elements = [...root.querySelectorAll('[data-reveal]')];
    if (root.matches('[data-reveal]')) elements.push(root);
    for (const element of elements) {
      element.setAttribute('data-revealed', '');
      element.getAnimations().forEach((animation) => animation.finish());
    }
  }
  function showAnchor(): void {
    try {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) showImmediately(target);
    } catch {
      /* Malformed fragments must not interrupt the page. */
    }
  }
  showAnchor();
  document.addEventListener('site:anchor-navigation', (event) => {
    const { id, keyboard } = (event as CustomEvent<{ id: string; keyboard: boolean }>).detail;
    const target = document.getElementById(id);
    if (target && (keyboard || !allowed())) showImmediately(target);
  });
  window.addEventListener('hashchange', showAnchor);
  window.addEventListener('popstate', showAnchor);
  document.addEventListener('beforematch', (event) => {
    if (event.target instanceof Element)
      showImmediately(event.target.closest('section') ?? event.target);
  });
  function stopAttention(): void {
    clearTimeout(attention);
    clearTimeout(playing);
    widget?.classList.remove('is-playing');
  }
  function scheduleAttention(): void {
    stopAttention();
    if (!allowed() || !widget) return;
    const tick = () => {
      const editing = document.activeElement?.matches('input,textarea,select');
      if (
        allowed() &&
        !editing &&
        !widget.matches(':hover,:focus-within') &&
        widget.querySelector('[aria-expanded=true]') === null
      ) {
        widget.classList.add('is-playing');
        playing = setTimeout(() => widget.classList.remove('is-playing'), 640);
      }
      if (allowed()) attention = setTimeout(tick, 4000);
    };
    attention = setTimeout(tick, 4000);
  }
  function update(): void {
    const enabled = allowed();
    document.documentElement.classList.toggle('motion-off', !enabled);
    if (button) {
      button.hidden = false;
      button.setAttribute('aria-pressed', String(enabled));
      button.querySelector('span')!.textContent = enabled
        ? button.dataset['on']!
        : button.dataset['off']!;
    }
    active?.classList.remove('is-pressed');
    active = undefined;
    pool.forEach((note) => note.getAnimations().forEach((animation) => animation.cancel()));
    observer?.disconnect();
    if (!enabled)
      document
        .querySelectorAll('[data-reveal]')
        .forEach((element) => element.getAnimations().forEach((animation) => animation.finish()));
    if (enabled && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const [index, entry] of entries.entries()) {
            if (!entry.isIntersecting) {
              // Re-arm only after fully leaving the viewport, in either direction.
              entry.target.removeAttribute('data-revealed');
              reveals.get(entry.target)?.cancel();
              reveals.delete(entry.target);
              continue;
            }
            if (entry.isIntersecting) {
              if (entry.target.hasAttribute('data-revealed')) continue;
              entry.target.setAttribute('data-revealed', '');
              reveals.set(
                entry.target,
                entry.target.animate([{ opacity: 0 }, { opacity: 1 }], {
                  duration: entry.target.closest('#home') ? 1800 : 1400,
                  delay: Math.min(index * 100, 300),
                  fill: 'backwards',
                  easing: 'ease-in-out',
                }),
              );
            }
          }
        },
        { threshold: [0, 0.08] },
      );
      document.querySelectorAll('[data-reveal]').forEach((element) => {
        observer?.observe(element);
      });
    }
    scheduleAttention();
  }
  button?.addEventListener('click', () => {
    preference = system.matches ? false : !preference;
    try {
      localStorage.setItem('music-motion', preference ? 'on' : 'off');
    } catch {
      /* Optional preference. */
    }
    update();
  });
  system.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  document.addEventListener(
    'pointermove',
    (event) => {
      if (
        !allowed() ||
        !fine.matches ||
        event.pointerType === 'touch' ||
        event.timeStamp - lastTime < 60 ||
        Math.hypot(event.clientX - lastX, event.clientY - lastY) < 28
      )
        return;
      lastTime = event.timeStamp;
      lastX = event.clientX;
      lastY = event.clientY;
      const note = pool[next++ % pool.length]!;
      note.getAnimations().forEach((animation) => animation.cancel());
      note.textContent = next % 2 ? '♪' : '♫';
      note.style.left = `${event.clientX}px`;
      note.style.top = `${event.clientY}px`;
      note.animate(
        [
          { opacity: 0.85, transform: 'translate(-50%,-50%)' },
          { opacity: 0, transform: 'translate(-50%,-76px) scale(.7)' },
        ],
        { duration: 650, easing: 'ease-out' },
      );
    },
    { passive: true },
  );
  const release = () => {
    active?.classList.remove('is-pressed');
    active = undefined;
  };
  const press = (target: EventTarget | null) => {
    release();
    if (!allowed()) return;
    active = (target as Element | null)?.closest<HTMLElement>('a,button,summary') ?? undefined;
    active?.classList.add('is-pressed');
  };
  document.addEventListener('pointerdown', (event) => {
    if (event.button === 0) press(event.target);
  });
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  document.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) press(event.target);
  });
  document.addEventListener('keyup', release);
  document.addEventListener('focusout', release);
  document.addEventListener('focusin', () => {
    const target = document.activeElement?.closest('[data-reveal]');
    if (target) showImmediately(target);
  });
  widget?.addEventListener('pointerenter', stopAttention);
  widget?.addEventListener('pointerleave', scheduleAttention);
  widget?.addEventListener('focusin', stopAttention);
  widget?.addEventListener('focusout', scheduleAttention);
  document.addEventListener('focusin', (event) => {
    if ((event.target as Element).matches('input,select,textarea')) stopAttention();
  });
  update();
}
