# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # Astro dev server on http://localhost:4321
pnpm build        # Static production build into dist/
pnpm preview      # Serve dist/ locally (runs as a daemon: `astro preview status` / `astro preview stop`)
pnpm typecheck    # astro check (types for .astro, .ts and content)
pnpm lint         # ESLint check (lint:fix to auto-fix)
pnpm format       # Prettier write (format:check is read-only)
pnpm check        # typecheck + lint (incl. jsx-a11y) + format:check (what CI runs first)
pnpm test         # Vitest, one run (test:watch for watch mode)
pnpm check:links  # after a build: every internal link, #fragment and sitemap URL in dist/ resolves
```

Package manager: **pnpm** (v12, see `packageManager` in `package.json`). Do not use npm or yarn. Node 22+.
CI (`.github/workflows/ci.yml`, also startable by hand) has two jobs: `verify` runs `pnpm check`, `pnpm test`, `pnpm build`, `pnpm check:links`; `docker` builds the image, starts it and runs `scripts/smoke-test.sh` against it. Only the newest commit is tested: a newer run for the same pull request or a newer push to main cancels the older one, and `cancel-stale-runs.yml` cancels runs left over for closed pull requests. Locally: `docker build -t site . && docker run -d -p 3000:3000 --name site site && bash scripts/smoke-test.sh` (then `docker rm -f site`).

## Astro 7 is newer than most training data

Check the installed packages (`node_modules/astro`, `node_modules/@astrojs/*`) or the official docs instead of guessing APIs. Things that differ from older Astro:

- `pnpm-workspace.yaml` pins `@emnapi/runtime` through `overrides`. This is required: `astro check` crashes with the beta `@emnapi/runtime` that would otherwise be resolved. Do not remove it. The same file allows install scripts for `esbuild` and `sharp` (`allowBuilds`).
- The Container API is imported as `experimental_AstroContainer` from `astro/container`.

## Architecture

Static site: `output: 'static'`, pure Astro components, **no UI framework**. The whole site is **one page per language**: Turkish at `/`, English at `/en`. Interactivity is the hand-written WebGL2 hero scene plus a few small vanilla TS `<script>` blocks. No database, no API routes, no runtime server.

### Routing (`src/pages/`)

`index.astro` (`/`, `<HomePage locale="tr" />`), `en/index.astro` (`/en`), `404.astro`, `sitemap.xml.ts` (both home pages with `xhtml:link` language alternates; no changefreq/priority/lastmod), `robots.txt.ts` (Sitemap line built from `SITE_URL`). 3 pages are built in total. The old multi-page URLs are handled by nginx redirects, not by Astro (see Deploy).

### Home page (`src/home/`)

- `HomePage.astro` takes `locale` and renders, in order: the hero, then `sections/About.astro` (`#about`, name, role line, text, facts and the three core areas), `sections/Works.astro` (`#work`, selected work as a typographic index; the whole row links to the live site), `sections/Experience.astro` (`#experience`; entries without a summary are listed compactly under "Ayrıca"/"Also") and `sections/Contact.astro` (`#contact`, the e-mail address sized to the column with container units, a copy button and long-press copy on touch screens, social links, and the footer with the language switch). The section ids are the targets of the old-URL redirects; keep them stable. It also emits the `hreflang` alternates (`tr`, `en`, `x-default`) and the JSON-LD Person block.
- The hero markup (`[data-hero]`, `[data-hero-track]`, `[data-hero-stage]`, the canvas, the `<h1 data-hero-lines="LINE|LINE">` wordmark, the Seneca quote, the hold button) is complete on its own. After `load`, unless `prefers-reduced-motion`, `HomePage` dynamically imports `heroScene.ts` and calls `bootHero(root)`. The scene draws the wordmark from `data-hero-lines` (so each language has its own: "BUYRUN BENİM" / "HERE I AM"), adds `is-live` to the root and drives `--hero-scroll`, `--hero-hold`, `--hero-enter` on it. Treat the scene as finished: change it only when asked.
- Sections rise in with `[data-reveal]` (+ optional `--reveal-index` for a stagger); an IntersectionObserver in `HomePage` adds `is-in`. Nothing is hidden unless the script ran (`can-reveal` on the root), so the page works without JS. The shared `.section-head` style (accent index, title, count) lives in `HomePage`.
- In a hidden browser pane (or any page that renders no frames) neither requestAnimationFrame nor IntersectionObserver fire, so the scene and the reveals look broken there; verify in a visible pane or on a device.

### Layout (`src/layouts/BaseLayout.astro`)

Document shell only: `<head>` SEO (title, description, canonical, Open Graph, Twitter, JSON-LD), global CSS and the production-only Umami script (`async`, not `defer`: deferred scripts run in order, so a slow analytics host would hold back the hero scene); the body is just the slot. Props (all optional): `title` (default `SITE_NAME`), `description`, `ogType`, `ogImage` (absolute URL; default `src/assets/img/og-image.png`, a 1200x630 capture of the Turkish hero with the scene running (recapture it when the hero changes), via `getImage`, JPEG 1200 wide) with `ogImageWidth` / `ogImageHeight`, `noindex` (robots noindex, no canonical / `og:url`; used by 404), `jsonLd` (Person JSON-LD; job title and university follow `lang`), `lang` (`'tr' | 'en'`, default `'tr'`; sets `<html lang>` and `og:locale`). Canonical / `og:url` have no trailing slash.

### Data (`src/data/`, `src/lib/`)

- `home.ts`: `homeCopy` (all page text per locale: description, hero labels and wordmark lines, section titles, about text, core areas `focus` with optional `scope` / `tools`, facts, contact, footer) and `selectedWorks` (title, client, role, description, technologies, live URL; localized fields are `{ tr, en }`).
- `experience.ts`: entries with `start` / `end` as `{ year, month }` (`end: null` while ongoing), localized `organisation`, `role`, optional `summary`, `technologies`, `links`.
- `socialLinks.ts` (name + URL; JSON-LD `sameAs` uses all of them), `notFoundContent.ts`.
- `lib/i18n.ts`: `locales`, `Locale`, `Localized<T>`, `localePath` (`tr: '/'`, `en: '/en'`), `formatMonth` / `formatPeriod` ("Oca 2026 - Şimdi", "Jan 2026 - Now", via `Intl`).
- `lib/site.ts`: `SITE_URL` / `SITE_NAME` / `CONTACT_EMAIL` / `documentTitle` (`SITE_URL` is `import.meta.env.SITE`, i.e. `astro.config.ts` `site`, overridable with the `SITE_URL` env var at build time, default `https://who.metehansenyer.dev`; it throws if `site` is unset).

Copy rules from the owner: never use en/em dashes (– —) in any text, only a plain hyphen (-); write "frontend" / "backend" (also in Turkish, e.g. "frontend'inde"), never "ön yüz" / "arka yüz"; Ritmus is described only as front-end work with React and TypeScript.

### Analytics (Umami)

Self-hosted Umami at `umami.metehansenyer.dev`, production builds only (tag in `BaseLayout.astro`): `data-domains` is the host of `SITE_URL` (local and Docker builds are not counted), `data-tag` is `v<package.json version>` (compare releases), `data-performance` collects Web Vitals, `data-errors` sends uncaught errors and unhandled rejections to Umami error tracking (Umami 3.5+) with `data-release` = `who.metehansenyer.dev@<version>`, `async` (see Layout). Not used on purpose: `data-distinct-id` (no logins), `data-salt` / `data-salt-rotation` (would reset sessions and break retention). The server runs Umami 3.5.1; Cloudflare caches `script.js` for a day, so after a server upgrade purge it there, and keep the code working with an older tracker (`captureException` is optional). Hash and query are kept on purpose: `/#about` shows traffic from old URLs, and UTM parameters need the query.

- `src/lib/analytics.ts` is the one list of event names (`EVENTS`) and the `track` / `identify` wrappers: they queue until the async tracker has loaded, drop calls when it is blocked or switched off, and only `console.debug` in development. Event data holds fixed values only, never personal data.
- Clicks use attributes: `data-umami-event={EVENTS.x}` plus `data-umami-event-<key>` (work rows, experience links, social links, language switch). Script-driven events call `track`: e-mail click and copy, back to top (`Contact.astro`; it scrolls with JS instead of following `#top`, because a hash navigation fires `popstate` and Umami would count an extra `/#top` page view), section views, hero events, hero fallback and session data (`HomePage.astro`), 404 path (`404.astro`).
- The hero scene only announces DOM events on its root (`hero:shatter`, `hero:gather` with `detail.method`, `hero:complete`); `HomePage.astro` turns them into Umami events.
- `captureError(error, tags)` reports errors the site catches itself (the hero scene failing to start does). Tags are short fixed values; Umami drops credential-like keys.
- Session data via `identify` (no Distinct ID): `lang`, `webgl` (`on` | `off` | `skipped`), `reducedMotion`, `pointer`.
- When adding an interaction, add its event to `EVENTS` and use it; `HomePage.test.ts` fails on an event name that is not in the list.
- To keep your own visits out: run `localStorage.setItem('umami.disabled', 1)` once in each of your browsers on the live site.

### Styling

Tailwind CSS v4 through `@tailwindcss/vite` (no `tailwind.config.*`), used for its preflight reset; the pages are styled with scoped `<style>` blocks, not utility classes. `src/styles/global.css` holds `@import 'tailwindcss'`, the self-hosted fonts (`@fontsource-variable/inter`, `@fontsource-variable/bricolage-grotesque`) and the tokens `--bg`, `--ink`, `--muted`, `--accent` (#8fd3ff, ice blue), `--line`, `--font-inter`, `--display`, plus a reduced-motion rule. Prettier uses `prettier-plugin-tailwindcss`, which only works with `prettier-plugin-astro` **0.14.x** (pinned `~0.14.1`; Dependabot ignores `>= 1.0.0`). Do not bump it until the Tailwind plugin supports 1.x.

### Tests

Vitest (`vitest.config.mts` uses Astro's `getViteConfig`, so `.astro` files and the `@/` alias work). `lib/i18n.test.ts` (date formatting), `lib/endpoints.test.ts` (robots/sitemap), `layouts/BaseLayout.test.ts` (SEO, JSON-LD, `lang`, scripts; `vi.stubEnv('PROD', true)` switches on the Umami script) and `home/HomePage.test.ts` (section order and anchors, hreflang, language switch, known event names) render with the Container API; `lib/analytics.test.ts` covers the tracker queue; `scripts/check-links.test.ts` covers the link checker:

```ts
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
const container = await AstroContainer.create()
const html = await container.renderToString(HomePage, { props: { locale: 'tr' } })
```

## Deploy

`Dockerfile`: node build stage (`pnpm build`, optional `SITE_URL` build arg) -> `nginxinc/nginx-unprivileged` serving `dist/` on port 3000 with `docker/nginx.conf` (no directory redirects, 301s from the old `/about`, `/contact`, `/portfolio[/...]` URLs to `/#about`, `/#contact`, `/#work`, real 404 status with `/404.html`, gzip, immutable cache for `/_astro/*`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`; no CSP, no HSTS because TLS terminates at Traefik). No `location` may define its own `add_header`, or it loses the server-level headers. `/healthz` returns `200 ok` (no access log) for health checks. `scripts/smoke-test.sh [base-url]` asserts the behaviour above against a running server (200s, `/en` without redirect, the old-URL 301s, 404 page + status, `/healthz`, immutable `/_astro/*`, security headers); it is not part of the image.

Hosting: self-hosted on **Dokploy** as an _Application_ (not Compose; there is no compose file in the repo).

- Build type: Dockerfile, Dockerfile path `Dockerfile`, context `.`.
- Auto deploy on push to `main`.
- Domain `who.metehansenyer.dev` is configured in the Dokploy Domains tab (routing and HTTPS come from there) with **Container Port 3000**, which must match `listen 3000` in `docker/nginx.conf`.
- The Swarm health check uses the `/healthz` endpoint.

## Editing content

Text changes go to `src/data/home.ts` / `src/data/experience.ts`, always in both languages. A new selected work is one more `selectedWorks` entry; a new role is one more `experience` entry (leave `summary` out to list it compactly). Section numbers (`01`-`04`) are written in each section component; update them if the order in `HomePage.astro` changes.
