export const site = {
  phone: '+34 643 923 766',
  telephone: 'tel:+34643923766',
  telegram: 'https://t.me/daria_o_romanova',
  telegramName: '@daria_o_romanova',
  whatsapp: 'https://wa.me/34643923766',
  prices: { home: 35, online: 20 },
  duration: 60,
  trialDiscount: 0.5,
  consultationDuration: 15,
  minimumAge: 4,
  teachingLanguages: ['ru', 'uk', 'en'],
} as const;

export const services = ['piano', 'theory', 'vocal', 'performance'] as const;
export const formats = ['home', 'online'] as const;
