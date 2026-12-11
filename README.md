# Music Teacher Website

A multilingual website for a music teacher, built with Astro, TypeScript, and CSS.
The site presents lessons, teaching approach, pricing, and contact options in
Spanish, English, Russian, and Ukrainian.

## Features

- Four language versions with dedicated URLs: `/es/`, `/en/`, `/ru/`, and `/uk/`.
- Responsive layouts for lessons, biography, pricing, getting started, FAQ, and contacts.
- Accessible desktop and mobile navigation, keyboard support, and native FAQ controls.
- Repeatable fade-in effects and musical interactions, with a motion toggle and
  support for `prefers-reduced-motion`.
- Optimized images, self-hosted fonts, and static HTML generated at build time.
- Shared content data, typed translations, and configurable SEO metadata.
- A serverless contact handler for Telegram delivery, with server-side validation
  and duplicate-submission protection.

The frontend is implemented locally. Contact delivery and search indexing are
disabled by default; production configuration and content approval are still
required. See [Project status](docs/STATUS.md).

## Stack

| Area            | Technology                                         |
| --------------- | -------------------------------------------------- |
| Site            | Astro 7.5.0, TypeScript 6.0.3, CSS                 |
| Contact backend | Netlify Functions, Netlify Blobs, Telegram Bot API |
| Code quality    | ESLint, Prettier, Astro check, TypeScript          |
| Tests           | Node.js test runner, Playwright, axe               |

Package versions are pinned in [package.json](package.json) and
[pnpm-lock.yaml](pnpm-lock.yaml).

## Getting started

Use Node.js **24.22.3** and pnpm **11.25.0**.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the Russian version](http://127.0.0.1:4321/ru/) or choose another locale.
The root URL selects a saved language preference, the browser language, or English
as a fallback. Without JavaScript, it displays language links.

On Windows PowerShell, use `pnpm.cmd` if `pnpm` is unavailable.

### Production build

```sh
pnpm build
pnpm preview
```

The static output is written to `dist/`. Use the URL printed in the terminal.
Building and previewing do not publish the site.

Astro allows one preview process per project. Stop a manually started preview
before running another preview or browser tests.

## Development commands

| Command             | Purpose                                                            |
| ------------------- | ------------------------------------------------------------------ |
| `pnpm dev`          | Start the local development server                                 |
| `pnpm typecheck`    | Check Astro components and TypeScript                              |
| `pnpm lint`         | Run ESLint with zero warnings allowed                              |
| `pnpm lint:fix`     | Apply available ESLint fixes                                       |
| `pnpm format`       | Format project files with Prettier                                 |
| `pnpm format:check` | Check formatting                                                   |
| `pnpm build`        | Run type checks and create a production build                      |
| `pnpm preview`      | Serve the production build locally                                 |
| `pnpm test:unit`    | Test content data, validation, and server-side contact logic       |
| `pnpm test:seo`     | Test indexing controls and localized SEO metadata                  |
| `pnpm test:smoke`   | Check development and production pages over HTTP; requires a build |
| `pnpm test`         | Build, then run unit, SEO, and HTTP smoke tests                    |
| `pnpm check`        | Run linting, formatting checks, and `pnpm test`                    |
| `pnpm test:browser` | Run Playwright tests; requires a build                             |
| `pnpm check:all`    | Run `pnpm check` and browser tests                                 |

For a focused formatting change, use `pnpm exec prettier <file> --write`.
Reference documents are excluded from automatic formatting.

### Browser tests

Install the browser binaries before the first run:

```sh
pnpm exec playwright install chromium firefox webkit
pnpm check:all
```

Playwright starts a production preview on port 4322 and tests Chromium, Firefox,
and WebKit. Coverage includes responsive layouts, navigation, localization,
accessibility, motion preferences, security headers, and mocked form responses.

Reports, traces, and screenshots are written to `test-results/` and excluded from
Git. If browser installation and execution use different environments, set
`PLAYWRIGHT_BROWSERS_PATH` consistently for both commands.

HTTP development smoke tests use a free port and do not stop an existing
development server. The SEO tests build into `.cache/` with a reserved test origin
without replacing the main `dist/` output.

Automated form tests use mocks. They do not prove live Telegram delivery.
Performance measurements are laboratory results rather than field Core Web Vitals.
See [Test results and limitations](docs/QA_REPORT.md).

## Environment and contact form

Browsing the site locally does not require an `.env` file. To configure the
contact integration, copy [.env.example](.env.example) to `.env` and supply the
values for your environment. Keep real secrets outside version control.

| Variable                   | Purpose                                                |
| -------------------------- | ------------------------------------------------------ |
| `SITE_URL`                 | Public HTTPS origin for metadata and origin validation |
| `TELEGRAM_BOT_TOKEN`       | Server-side Telegram bot credential                    |
| `TELEGRAM_CHAT_ID`         | Server-side destination for contact submissions        |
| `CONTACT_OPERATION_SECRET` | Server-side secret for signed operation keys           |
| `CONTACT_ENABLED`          | Enable server-side contact processing                  |
| `PUBLIC_CONTACT_ENABLED`   | Enable the contact form in the frontend build          |
| `CONTACT_RETENTION_DAYS`   | Retention period for technical operation records       |
| `ENABLE_INDEXING`          | Request search indexing                                |
| `RELEASE_APPROVED`         | Confirm release readiness for indexing                 |

Contact delivery is disabled until both contact flags and the required backend
configuration are set. Direct contact links remain available.

Astro dev and preview do **not** serve `/api/contact`; it is a Netlify Function.
Provider-level local testing requires the official Netlify CLI and `netlify dev`.
The CLI is not an application dependency.

The implementation uses Netlify Blobs for operation status and Telegram for
delivery. Setup, error handling, retention, and recovery are documented in
[Release configuration](docs/RELEASE.md).

## Project structure

```text
src/
  assets/       Images, decorative graphics, and local fonts
  components/   Layout, sections, and shared UI
  contracts/    Shared contact validation and types
  data/         Common site content
  i18n/         Typed translations
  layouts/      Page layouts and metadata
  pages/        Localized pages, legal drafts, sitemap, robots, and 404
  scripts/      Browser interactions
  server/       Contact processing and storage
  styles/       Design tokens and styles
netlify/
  functions/    Contact endpoint and record cleanup
public/         Static public assets
tests/          Unit, SEO, HTTP smoke, and browser tests
docs/           Requirements, design references, status, and release notes
```

## Publishing

Source repository: [DariiaRomanova/MusicTeacherWebsite](https://github.com/DariiaRomanova/MusicTeacherWebsite).

The repository includes [netlify.toml](netlify.toml) with the build command
`pnpm run build`, publish directory `dist`, and Functions directory
`netlify/functions`.

GitHub stores the source code. Publishing the frontend alone on a static host
does not run the Netlify contact backend.

Before a public release, configure the domain and contact service, verify live
delivery, finalize legal pages and translations, and confirm permission to use
the media. Search indexing remains disabled until its release conditions are met.
See [Release checklist](docs/RELEASE.md) and [Roadmap](ROADMAP.md).

## Documentation

- [Architecture](ARCHITECTURE.md) — technical decisions and system boundaries.
- [Technology choices](TECH_STACK.md) — stack comparison and rationale.
- [Development guidelines](CONTRIBUTING.md) — coding and review conventions.
- [Documentation index](docs/README.md) — requirements and design references.
- [Project status](docs/STATUS.md) — completed work and open items.
- [Sources and versions](docs/SOURCES.md) — dependency provenance.
- [Media and font sources](docs/MEDIA_SOURCES.md) — asset origins and font licenses.

## License

A project-wide license has not been selected. Third-party font licenses are
included in `src/assets/fonts/`; media rights are documented separately in
[Media sources](docs/MEDIA_SOURCES.md).
