import assert from 'node:assert/strict';
import test from 'node:test';
import { site, services } from '../src/data/site.ts';
import { en } from '../src/i18n/messages/en.ts';
import { es } from '../src/i18n/messages/es.ts';
import { ru } from '../src/i18n/messages/ru.ts';
import { uk } from '../src/i18n/messages/uk.ts';

function shape(value) {
  return Array.isArray(value)
    ? value.map(shape)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)]))
      : typeof value;
}
test('four dictionaries have equal keys, array lengths and value types', () => {
  for (const text of [es, ru, uk]) assert.deepEqual(shape(text), shape(en));
  assert.equal(en.lessons.titles.length, services.length);
});
test('common commercial facts match the approved requirements', () => {
  assert.deepEqual(site.prices, { home: 35, online: 20 });
  assert.equal(site.prices.home * site.trialDiscount, 17.5);
  assert.equal(site.prices.online * site.trialDiscount, 10);
  assert.deepEqual(site.teachingLanguages, ['ru', 'uk', 'en']);
  assert.equal(site.minimumAge, 4);
  assert.equal(site.duration, 60);
  assert.equal(site.consultationDuration, 15);
  assert.equal(site.telephone, 'tel:+34643923766');
  assert.equal(site.whatsapp, 'https://wa.me/34643923766');
});
