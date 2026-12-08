import { describe, it, expect } from 'vitest'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import HomePage from './HomePage.astro'
import { EVENTS } from '@/lib/analytics'

async function render(locale: 'tr' | 'en') {
  const container = await AstroContainer.create()
  return container.renderToString(HomePage, {
    props: { locale },
    request: new Request(`http://localhost:4321${locale === 'en' ? '/en' : '/'}`),
  })
}

describe('HomePage', () => {
  it('renders the sections in order, with the anchors the old-URL redirects point at', async () => {
    const html = await render('tr')
    const ids = [...html.matchAll(/<section class="section" id="([^"]+)"/g)].map((m) => m[1])
    expect(ids).toEqual(['about', 'work', 'experience', 'contact'])
  })

  it('is indexable, with language alternates and a link to the other language', async () => {
    const tr = await render('tr')
    expect(tr).toContain('<html lang="tr">')
    expect(tr).not.toContain('name="robots"')
    expect(tr).toMatch(/hreflang="en" href="https?:\/\/[^"]+\/en"/)
    expect(tr).toMatch(/hreflang="x-default" href="https?:\/\/[^"]+\/"/)
    expect(tr).toMatch(/<a href="\/en"[^>]*>\s*English/)

    const en = await render('en')
    expect(en).toContain('<html lang="en">')
    expect(en).toMatch(/<a href="\/"[^>]*>\s*Türkçe/)
    expect(en).toContain('data-hero-lines="HERE|I AM"')
  })

  it('only uses event names from the analytics list, with their data', async () => {
    const known = new Set<string>(Object.values(EVENTS))
    for (const locale of ['tr', 'en'] as const) {
      const html = await render(locale)
      const used = [...html.matchAll(/data-umami-event="([^"]+)"/g)].map((m) => m[1]!)
      expect(used.length).toBeGreaterThan(0)
      expect(used.filter((name) => !known.has(name))).toEqual([])
    }
    const html = await render('tr')
    expect(html).toMatch(
      /data-umami-event="work-open"[^>]*data-umami-event-work="[^"]+"[^>]*data-umami-event-position="1"/,
    )
    expect(html).toMatch(/data-umami-event="social-click"[^>]*data-umami-event-network="github"/)
    expect(html).toMatch(/data-umami-event="language-switch"[^>]*data-umami-event-to="en"/)
  })
})
