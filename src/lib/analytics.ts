/**
 * Umami analytics: the one list of event names and a safe wrapper around the tracker.
 *
 * The tracker script is only in production builds (`BaseLayout.astro`) and loads `async`, so it
 * may not be ready when a page script runs, and it is missing in development or when an
 * extension blocks it. `track` / `identify` therefore queue calls until the script has loaded,
 * drop them silently when it never does, and log them to the console in development.
 *
 * Event data never carries personal data: only fixed values such as a section id or a host.
 *
 * Errors: with `data-errors` the tracker (Umami 3.5+) reports uncaught errors and rejections on
 * its own; `captureError` reports errors the site catches itself. An older tracker without
 * `captureException` (for example a stale CDN copy) simply ignores it.
 */

/** Every custom event the site sends. Click events use `data-umami-event` attributes. */
export const EVENTS = {
  /** A home page section came into view (once per page load). Data: `section`. */
  sectionView: 'section-view',
  /** The hero scroll reached the Seneca quote (once per page load). */
  heroComplete: 'hero-complete',
  /** The crystals were shattered / gathered again. Data: `method` (`hold` | `keyboard`). */
  heroShatter: 'hero-shatter',
  heroGather: 'hero-gather',
  /** The hero scene could not start. Data: `reason` (`no-webgl` | `error`). */
  heroFallback: 'hero-fallback',
  /** A selected work row was opened. Data: `work` (host), `position`. */
  workOpen: 'work-open',
  /** A link in the experience list was opened. Data: `site`. */
  experienceLink: 'experience-link',
  /** The mailto link was opened. */
  emailClick: 'email-click',
  /** The address was copied. Data: `method` (`button` | `long-press`). */
  emailCopy: 'email-copy',
  /** A social profile was opened. Data: `network`. */
  socialClick: 'social-click',
  /** The footer language link was used. Data: `to` (`tr` | `en`). */
  languageSwitch: 'language-switch',
  /** The footer "back to top" link was used. */
  backToTop: 'back-to-top',
  /** The 404 page was shown. Data: `path`. */
  notFound: 'not-found',
} as const

export type EventName = (typeof EVENTS)[keyof typeof EVENTS]
export type EventData = Record<string, string | number | boolean>

interface Umami {
  track(event: string, data?: EventData): void
  identify(data: EventData): void
  /** Umami 3.5+, and only with `data-errors="true"`. */
  captureException?(error: unknown, options?: { tags?: Record<string, string> }): void
}

declare global {
  interface Window {
    umami?: Umami
  }
}

/** The tracker's `<script>` tag (see `BaseLayout.astro`). */
export const TRACKER_SELECTOR = 'script[data-analytics]'

let queue: ((umami: Umami) => void)[] | null = null

const run = (call: (umami: Umami) => void, describe: () => string): void => {
  if (window.umami) {
    call(window.umami)
    return
  }
  const script = document.querySelector<HTMLScriptElement>(TRACKER_SELECTOR)
  if (!script) {
    if (import.meta.env.DEV) console.debug(`[analytics] ${describe()}`)
    return
  }
  // Loaded (or failed) without defining `umami`: blocked, or switched off for this browser
  // (`umami.disabled`) or host (`data-domains`). The flag is set by the tag's own handlers.
  if (script.dataset.state) return
  if (!queue) {
    queue = []
    const flush = (): void => {
      const pending = queue ?? []
      queue = null
      if (window.umami) for (const queued of pending) queued(window.umami)
    }
    script.addEventListener('load', flush, { once: true })
    // A blocked script never loads: let the queue go instead of growing forever.
    script.addEventListener('error', () => (queue = null), { once: true })
  }
  queue.push(call)
}

/** Sends a custom event (queued until the tracker has loaded). */
export function track(event: EventName, data?: EventData): void {
  run(
    (umami) => umami.track(event, data),
    () => `${event} ${data ? JSON.stringify(data) : ''}`,
  )
}

/** Reports an error the site caught itself (Umami error tracking). Tags: short fixed values. */
export function captureError(error: unknown, tags?: Record<string, string>): void {
  run(
    (umami) => umami.captureException?.(error, tags ? { tags } : undefined),
    () => `error ${error instanceof Error ? error.message : String(error)}`,
  )
}

/** Saves data on the current session, without a Distinct ID. */
export function identify(data: EventData): void {
  run(
    (umami) => umami.identify(data),
    () => `identify ${JSON.stringify(data)}`,
  )
}
