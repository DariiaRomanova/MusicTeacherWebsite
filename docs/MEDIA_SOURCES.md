# Происхождение ресурсов

Ресурсы выделены из точного локального снимка
[EDITORIAL_PULSE.html](reference/EDITORIAL_PULSE.html), без выполнения его скриптов.
Исходник и остальные эталоны не изменены. Вся страница и её демонстрационная логика
не входят в сайт.

| Ресурсы в src/assets                                         | Источник и назначение                                                                        |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| images/hero-microphone-piano.webp                            | Утверждённая иллюстрация DS-34, 1672×941                                                     |
| images/piano.webp, theory.webp, vocal.webp, performance.webp | Иллюстрации направлений DS-39, 1774×887                                                      |
| images/teacher-placeholder.webp                              | Иллюстрация 1024×1536; явно подписана, не портрет преподавателя                              |
| images/valencia.webp, online.webp                            | Художественные иллюстрации 1448×1086                                                         |
| images/contact-vinyl.webp                                    | Оригинальный рисунок кнопки DS-32/39, 1024×1024; сохранён, но больше не используется кнопкой |
| images/pathetique-decorative.png                             | Декоративный рисунок 1080×236, не исполнительская партитура                                  |
| decorative/flow-desktop.svg, flow-mobile.svg                 | Точные SVG-композиции Musical Flow DS-38                                                     |
| decorative/faq-staff.svg                                     | Утверждённый стан и контур Noto Music; лицензия в fonts/NotoMusic-OFL.txt                    |

По прямой правке пользователя от 11.12.2026 VinylArtwork.astro перерисован как
самостоятельный SVG без растровой подложки и фильтра вырезания. Прежний
images/contact-vinyl.webp сохранён как исходный ресурс из прототипа и в текущей
кнопке больше не используется. Происхождение остальных ресурсов не изменилось;
подробности нового решения — [UI_REVISIONS.md](UI_REVISIONS.md).
Hero и карточки используют штатную оптимизацию Astro, width/height/srcset;
приоритетный Hero, отложенные нижние изображения. public/social-card.webp — копия
утверждённого Hero для OG. favicon.svg — простая векторная нота в палитре проекта.

Право на публичное использование предоставленных иллюстраций должен подтвердить
владелец перед выпуском. Отсутствующие архив MUSIC_MEDIA.zip, оригинальный портрет,
диплом, видео и отзывы не выдуманы. Декоративная партитура в прототипе ссылается на
[Mutopia, Sonata op.13](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=299);
это справка, а не доказательство подлинности рисунка или юридическая проверка.

## Шрифты

Реально загружены Google Fonts Manrope v23 (400–700) и Montserrat v31 (600–650),
WOFF2: latin, latin-ext, cyrillic, cyrillic-ext. CSS сохраняет unicode-range;
браузер подгружает только нужные подмножества. Нет внешних запросов шрифтов во время
работы сайта. Английский, испанский, русский, украинский и € покрываются этими
подмножествами. Условия SIL OFL 1.1 сохранены в src/assets/fonts/*-OFL.txt.

Источники: [Google Fonts CSS API](https://fonts.googleapis.com/css2?family=Manrope:wght@400..700&family=Montserrat:wght@600..650&display=swap),
[Manrope OFL](https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt),
[Montserrat OFL](https://github.com/google/fonts/blob/main/ofl/montserrat/OFL.txt),
[Noto Music OFL](https://github.com/google/fonts/blob/main/ofl/notomusic/OFL.txt).
Дата получения — 10.12.2026. Точные URL WOFF2 и SHA-256 ресурсов сохранены в
[asset-manifest.json](asset-manifest.json). Это не вымышленные копии пропущенных
медиа; все перечисленные файлы существуют.
