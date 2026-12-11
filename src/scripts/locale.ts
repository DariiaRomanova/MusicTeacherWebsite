import { supportedLocales } from '../i18n/locales';
import type { Locale } from '../i18n/locales';
const supported = (value: string | null | undefined): value is Locale =>
  supportedLocales.includes(value as Locale);
export function chooseLocale(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem('music-locale');
  } catch {
    /* Storage is optional. */
  }
  const browser = navigator.languages
    .map((value) => value.toLowerCase().split('-')[0])
    .find(supported);
  const locale = supported(saved) ? saved : (browser ?? 'en');
  window.location.replace(`/${locale}/${window.location.hash}`);
}
export function initLocaleLinks(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[data-locale]').forEach((link) => {
    link.addEventListener('click', () => {
      try {
        localStorage.setItem('music-locale', link.dataset['locale']!);
      } catch {
        /* Navigation still works. */
      }
      const current = new URL(link.href);
      current.hash = window.location.hash;
      link.href = current.href;
    });
  });
}
