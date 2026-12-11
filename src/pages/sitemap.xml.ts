import type { APIRoute } from 'astro';
import { indexingEnabled, siteUrl } from '../data/seo';
import { supportedLocales } from '../i18n/locales';
export const GET: APIRoute = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${indexingEnabled ? supportedLocales.map((locale) => `<url><loc>${siteUrl}/${locale}/</loc></url>`).join('') : ''}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
