import { en } from './messages/en';
import { es } from './messages/es';
import { ru } from './messages/ru';
import { uk } from './messages/uk';
import type { Locale } from './locales';
export const messages = { en, es, ru, uk };
export const localeNames: Record<Locale, string> = {
  es: 'Español',
  en: 'English',
  ru: 'Русский',
  uk: 'Українська',
};
export const anchors = ['lessons', 'about', 'pricing', 'contact'] as const;
export type { Messages } from './messages/en';
