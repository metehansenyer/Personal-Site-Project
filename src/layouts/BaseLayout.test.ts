import { describe, it, expect, vi, afterEach } from 'vitest'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import BaseLayout from './BaseLayout.astro'
import { socialLinks } from '@/data/socialLinks'
import { SITE_URL } from '@/lib/site'

async function render(props: Record<string, unknown> = {}, route = '/en/') {
  const container = await AstroContainer.create()
  return container.renderToString(BaseLayout, {
    props,
    request: new Request(`http://localhost:4321${route}`),
    slots: { default: '<main>content</main>' },
  })
}

afterEach(() => vi.unstubAllEnvs())

describe('BaseLayout', () => {
  it('emits canonical, og:image and twitter:card, and is indexable by default', async () => {
    const html = await render()
    expect(html).toMatch(/<link rel="canonical" href="https?:\/\/[^"]+\/en">/)
    expect(html).toMatch(/<meta property="og:image" content="https?:\/\/[^"]+"/)
    expect(html).toContain('<meta property="og:image:width" content="1200">')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(html).not.toContain('name="robots"')
  })

  it('noindex adds the robots meta and drops canonical and og:url', async () => {
    const html = await render({ noindex: true })
    expect(html).toContain('<meta name="robots" content="noindex">')
    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('property="og:url"')
  })

  it('emits JSON-LD only with the jsonLd prop, with sameAs from socialLinks', async () => {
    expect(await render()).not.toContain('application/ld+json')
    const html = await render({ jsonLd: true })
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]
    expect(json).toBeDefined()
    const data = JSON.parse(json!)
    expect(data['@type']).toBe('Person')
    expect(data.sameAs).toEqual(socialLinks.map((l) => l.url))
    expect(data.jobTitle).toBe('Yazılım Mühendisliği Öğrencisi')
  })

  it('follows the lang prop for <html lang>, og:locale and the JSON-LD job title', async () => {
    const html = await render({ lang: 'en', jsonLd: true })
    expect(html).toContain('<html lang="en">')
    expect(html).toContain('<meta property="og:locale" content="en_GB">')
    expect(html).toContain('"jobTitle":"Software Engineering Student"')
  })

  it('loads no third-party script other than Umami (production)', async () => {
    vi.stubEnv('PROD', true)
    const html = await render()
    const hosts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((src) => /^(https?:)?\/\//.test(src))
      .map((src) => new URL(src, 'https://x').host)
    expect(hosts).toEqual(['umami.metehansenyer.dev'])
  })

  it('configures the Umami tracker: own host only, release tag, Web Vitals', async () => {
    vi.stubEnv('PROD', true)
    const html = await render()
    const tag = html.match(/<script[^>]*umami\.metehansenyer\.dev[^>]*>/)?.[0] ?? ''
    expect(tag).toContain(`data-domains="${new URL(SITE_URL).hostname}"`)
    expect(tag).toMatch(/data-tag="v\d+\.\d+\.\d+"/)
    expect(tag).toContain('data-performance="true"')
    expect(tag).toContain('data-errors="true"')
    expect(tag).toMatch(/data-release="who\.metehansenyer\.dev@\d+\.\d+\.\d+"/)
    expect(tag).toContain('data-analytics')
    expect(tag).toMatch(/\sasync[\s>]/)
  })

  it('loads no external script at all outside production', async () => {
    vi.stubEnv('PROD', false)
    expect(await render()).not.toMatch(/<script[^>]*\ssrc="(https?:)?\/\//)
  })
})
