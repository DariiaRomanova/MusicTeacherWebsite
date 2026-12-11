export const supportedLocales = ['es', 'en', 'ru', 'uk'] as const;

export type Locale = (typeof supportedLocales)[number];
