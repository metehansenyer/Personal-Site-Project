import { describe, it, expect } from 'vitest'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import HomePage from './HomePage.astro'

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
})
