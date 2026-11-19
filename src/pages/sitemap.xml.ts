/**
 * Sitemap endpoint (static, built to /sitemap.xml).
 *
 * The site is one page per language (`localePath` in `src/lib/i18n.ts`). Each URL lists its
 * language alternates (`xhtml:link`). `changefreq`, `priority` and `lastmod` are omitted on
 * purpose (ignored by Google, and there is no reliable modification date).
 */
import type { APIRoute } from 'astro'
import { localePath, locales } from '@/lib/i18n'
import { SITE_URL } from '@/lib/site'

const url = (path: string) => (path === '/' ? SITE_URL : `${SITE_URL}${path}`)

export const GET: APIRoute = () => {
  const alternates = [
    ...locales.map(
      (locale) =>
        `<xhtml:link rel="alternate" hreflang="${locale}" href="${url(localePath[locale])}"/>`,
    ),
    `<xhtml:link rel="alternate" hreflang="x-default" href="${url(localePath.tr)}"/>`,
  ].join('\n')

  const body = locales
    .map((locale) =>
      ['<url>', `<loc>${url(localePath[locale])}</loc>`, alternates, '</url>'].join('\n'),
    )
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`

  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } })
}
