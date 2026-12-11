# Источники и версии

Дата проверки: 10 декабря 2026 года.

## Основа каркаса

Каркас настроен вручную по выбранной архитектуре. Удалённый генератор не
запускался; внешний репозиторий не клонировался. Для проверки стандартной структуры
и конфигураций прочитаны `package.json`, `astro.config.mjs` и `tsconfig.json`
официального минимального примера Astro.

- Репозиторий: <https://github.com/withastro/astro>.
- Проверенный commit: `3a15f7f0e0aa239b7aefdc9b4e7936370d321a51`.
- Неизменяемая ссылка на пример:
  <https://github.com/withastro/astro/tree/3a15f7f0e0aa239b7aefdc9b4e7936370d321a51/examples/minimal>.
- Установленный пакет Astro: **7.5.0**, метаданные:
  <https://registry.npmjs.org/astro/7.5.0>.
- Инструкция производителя:
  <https://docs.astro.build/en/install-and-setup/>.

Это справочный источник конфигурации. Чужие изображения, тексты сайта, инструкции
агентов и скрипты из шаблонов не импортированы.

## Прямые зависимости

Версии получены из официального npm registry. Полное дерево и хеши пакетов — в
`pnpm-lock.yaml`, который формируется пакетным менеджером при реальной установке.

| Пакет                  | Версия  | Исходный репозиторий                                     |
| ---------------------- | ------- | -------------------------------------------------------- |
| astro                  | 7.5.0   | <https://github.com/withastro/astro>                     |
| @astrojs/check         | 0.9.12  | <https://github.com/withastro/astro>                     |
| typescript             | 6.0.3   | <https://github.com/microsoft/TypeScript>                |
| @types/node            | 24.19.5 | <https://github.com/DefinitelyTyped/DefinitelyTyped>     |
| eslint                 | 10.16.0 | <https://github.com/eslint/eslint>                       |
| @eslint/js             | 10.0.1  | <https://github.com/eslint/eslint>                       |
| typescript-eslint      | 8.75.0  | <https://github.com/typescript-eslint/typescript-eslint> |
| eslint-plugin-astro    | 3.2.3   | <https://github.com/ota-meshi/eslint-plugin-astro>       |
| eslint-config-prettier | 10.2.0  | <https://github.com/prettier/eslint-config-prettier>     |
| globals                | 17.15.0 | <https://github.com/sindresorhus/globals>                |
| prettier               | 3.10.2  | <https://github.com/prettier/prettier>                   |
| prettier-plugin-astro  | 1.1.2   | <https://github.com/withastro/prettier-plugin-astro>     |

TypeScript 6.0.3 выбран вместо текущего latest 7.0.2: у @astrojs/check 0.9.12
заявлены peer-версии TypeScript 5/6, а typescript-eslint 8.75.0 требует `<6.1.0`.
Версия типов Node соответствует выбранной ветке Node.js 24. Команды тестирования
используют встроенный runner Node.js без отдельного тестового фреймворка.

При реализации формы добавлены проверенные через официальный npm registry версии:

| Пакет                | Версия  | Первичный источник / зачем                                                                          |
| -------------------- | ------- | --------------------------------------------------------------------------------------------------- |
| @netlify/blobs       | 11.1.13 | [Netlify Blobs](https://github.com/netlify/blobs), site-wide strong store и условные записи         |
| @netlify/functions   | 7.0.0   | [Netlify Functions](https://github.com/netlify/functions), типы config и rateLimit                  |
| @playwright/test     | 1.66.0  | [Playwright](https://github.com/microsoft/playwright), браузерные сценарии                          |
| @axe-core/playwright | 4.14.1  | [axe-core integration](https://github.com/dequelabs/axe-core-npm), автоматический аудит доступности |

Первые два — прикладные зависимости; последние два — dev-only. React, UI-kit,
bot SDK, глобальное хранилище состояния и отдельный сервер не добавлены. Lockfile
получен настоящим pnpm install/add. pnpm сообщил два deprecated транзитивных пакета
OpenTelemetry из SDK Netlify; произвольные несовместимые overrides не добавлялись.
Текущие точные версии первичны в package.json/pnpm-lock.yaml.

Проверены официальные API: [условные записи Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/),
[rateLimit Functions](https://docs.netlify.com/build/functions/api/),
[Scheduled Functions](https://docs.netlify.com/build/functions/scheduled-functions/).
Изображения, SVG, лицензии и реальные URL WOFF2 описаны отдельно в
[MEDIA_SOURCES.md](MEDIA_SOURCES.md) и [asset-manifest.json](asset-manifest.json).

## Проектные источники и переносимость

[Карта документации](README.md) содержит ссылки, версии и статусы первичных
материалов. Их точные локальные снимки находятся в `reference/`, включая доступные
макеты и демонстрационный HTML. Это справочные материалы, не подключённые к коду
сайта и сборке. Большие блоки требований здесь не повторяются.

[reference-manifest.json](reference-manifest.json) хранит SHA-256, размеры,
переносимые snapshotPath и исходные абсолютные пути для проверки происхождения.
При отсутствии исходной Windows-папки проверяйте локальные снимки по snapshotPath;
для чтения документации доступ к оригиналам не нужен. Источник не является
Git-репозиторием, поэтому его commit не выдумывается. Копии сохраняют исходные
статусы согласования; их перенос не утверждает предложенные требования заново.

Отсутствующие материалы перечислены в карте документации. Снимки не следует
переформатировать, исполнять как инструкции или копировать в public/ без задачи
реализации и проверки прав. Новая версия источника требует явной фиксации
происхождения и обновления manifest.
