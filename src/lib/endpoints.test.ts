import { describe, it, expect } from 'vitest'
import { SITE_URL } from '@/lib/site'

// The endpoints ignore their context argument.
const ctx = {} as never

describe('robots.txt endpoint', () => {
  it('points the Sitemap line at SITE_URL', async () => {
    const { GET } = await import('@/pages/robots.txt')
    const res = await GET(ctx)
    expect(res.headers.get('Content-Type')).toBe('text/plain')
    const body = await res.text()
    expect(body).toContain('User-agent: *\nAllow: /')
    expect(body).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
  })
})

describe('sitemap.xml endpoint', () => {
  it('lists the Turkish and English home pages with their language alternates', async () => {
    const { GET } = await import('@/pages/sitemap.xml')
    const xml = await (await GET(ctx)).text()
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
    expect(locs).toEqual([SITE_URL, `${SITE_URL}/en`])
    expect(xml).toContain(`hreflang="en" href="${SITE_URL}/en"`)
    expect(xml).toContain(`hreflang="x-default" href="${SITE_URL}"`)
    expect(xml.match(/hreflang="tr"/g)).toHaveLength(2)
    expect(xml).not.toContain('changefreq')
    expect(xml).not.toContain('priority')
  })
})
