import { afterEach, describe, expect, it, vi } from 'vitest'

/** A stand-in for the tracker's <script> tag: dataset and load/error listeners. */
function fakeScript() {
  const listeners: Record<string, (() => void)[]> = {}
  return {
    dataset: {} as Record<string, string>,
    addEventListener: (type: string, fn: () => void) => (listeners[type] ??= []).push(fn),
    fire: (type: string) => listeners[type]?.forEach((fn) => fn()),
  }
}

async function setup(script: ReturnType<typeof fakeScript> | null) {
  vi.resetModules()
  type Mock = ReturnType<typeof vi.fn>
  const win: { umami?: { track: Mock; identify: Mock; captureException?: Mock } } = {}
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', { querySelector: () => script })
  const analytics = await import('./analytics')
  const umami = { track: vi.fn(), identify: vi.fn() }
  return { analytics, win, umami }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('analytics', () => {
  it('sends straight away once the tracker is there', async () => {
    const { analytics, win, umami } = await setup(fakeScript())
    win.umami = umami
    analytics.track(analytics.EVENTS.emailCopy, { method: 'button' })
    analytics.identify({ lang: 'tr' })
    expect(umami.track).toHaveBeenCalledWith('email-copy', { method: 'button' })
    expect(umami.identify).toHaveBeenCalledWith({ lang: 'tr' })
  })

  it('queues calls until the async tracker has loaded, in order', async () => {
    const script = fakeScript()
    const { analytics, win, umami } = await setup(script)
    analytics.track(analytics.EVENTS.heroShatter, { method: 'hold' })
    analytics.track(analytics.EVENTS.heroComplete)
    expect(umami.track).not.toHaveBeenCalled()
    win.umami = umami
    script.fire('load')
    expect(umami.track.mock.calls).toEqual([
      ['hero-shatter', { method: 'hold' }],
      ['hero-complete', undefined],
    ])
  })

  it('drops calls when the tracker failed or is switched off', async () => {
    const script = fakeScript()
    const { analytics, umami } = await setup(script)
    analytics.track(analytics.EVENTS.backToTop)
    script.fire('error')
    script.dataset.state = 'failed'
    analytics.track(analytics.EVENTS.backToTop)
    script.fire('load')
    expect(umami.track).not.toHaveBeenCalled()
  })

  it('reports caught errors with tags, and ignores a tracker older than Umami 3.5', async () => {
    const { analytics, win, umami } = await setup(fakeScript())
    const captureException = vi.fn()
    win.umami = { ...umami, captureException }
    const error = new Error('boom')
    analytics.captureError(error, { feature: 'hero-scene' })
    expect(captureException).toHaveBeenCalledWith(error, { tags: { feature: 'hero-scene' } })

    win.umami = umami // no captureException
    expect(() => analytics.captureError(error)).not.toThrow()
  })

  it('only logs in development, where there is no tracker', async () => {
    vi.stubEnv('DEV', true)
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
    const { analytics } = await setup(null)
    analytics.track(analytics.EVENTS.sectionView, { section: 'work' })
    expect(debug).toHaveBeenCalledWith('[analytics] section-view {"section":"work"}')
    debug.mockRestore()
  })
})
