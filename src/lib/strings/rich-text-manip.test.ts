import {RichText} from '@bsky/sdk/richtext'

import {app} from '#/lexicons'
import {shortenLinks, stripInvalidMentions} from './rich-text-manip'

describe('shortenLinks', () => {
  it.each([undefined, []])(
    'returns the same RichText when facets are %p',
    facets => {
      const rt = new RichText({text: 'hello', facets})

      expect(shortenLinks(rt)).toBe(rt)
    },
  )

  it('shortens link facet text on a clone and preserves other text', () => {
    const url = 'https://example.com/a/very/long/path'
    const text = `🦋 ${url} end`
    const rt = new RichText({
      text,
      facets: [
        app.bsky.richtext.facet.$build({
          index: {
            byteStart: Buffer.byteLength('🦋 '),
            byteEnd: Buffer.byteLength(`🦋 ${url}`),
          },
          features: [app.bsky.richtext.facet.link.$build({uri: url})],
        }),
      ],
    })

    const result = shortenLinks(rt)

    expect(result).not.toBe(rt)
    expect(result.text).toBe('🦋 example.com/a/very/long/... end')
    expect(result.facets?.[0].index).toEqual({
      byteStart: Buffer.byteLength('🦋 '),
      byteEnd: Buffer.byteLength('🦋 example.com/a/very/long/...'),
    })
    expect(rt.text).toBe(text)
  })

  it('leaves non-link facets unchanged on a cloned RichText', () => {
    const text = 'topic'
    const rt = new RichText({
      text,
      facets: [
        app.bsky.richtext.facet.$build({
          index: {byteStart: 0, byteEnd: Buffer.byteLength(text)},
          features: [app.bsky.richtext.facet.tag.$build({tag: 'topic'})],
        }),
      ],
    })

    const result = shortenLinks(rt)

    expect(result).not.toBe(rt)
    expect(result.text).toBe(text)
    expect(result.facets).toEqual(rt.facets)
  })

  it('returns the clone unchanged if cloning yields no facets', () => {
    const rt = new RichText({
      text: 'topic',
      facets: [
        app.bsky.richtext.facet.$build({
          index: {byteStart: 0, byteEnd: 5},
          features: [app.bsky.richtext.facet.tag.$build({tag: 'topic'})],
        }),
      ],
    })
    const clone = new RichText({text: 'topic'})
    jest.spyOn(rt, 'clone').mockReturnValue(clone)

    expect(shortenLinks(rt)).toBe(clone)
  })
})

describe('stripInvalidMentions', () => {
  it.each([undefined, []])(
    'returns the same RichText when facets are %p',
    facets => {
      const rt = new RichText({text: 'hello', facets})

      expect(stripInvalidMentions(rt)).toBe(rt)
    },
  )

  it('removes unresolved mentions while preserving resolved mentions and other facets', () => {
    const rt = new RichText({
      text: 'one two three',
      facets: [
        app.bsky.richtext.facet.$build({
          index: {byteStart: 0, byteEnd: 3},
          features: [
            app.bsky.richtext.facet.mention.$build({did: '' as never}),
          ],
        }),
        app.bsky.richtext.facet.$build({
          index: {byteStart: 4, byteEnd: 7},
          features: [
            app.bsky.richtext.facet.mention.$build({did: 'did:plc:resolved'}),
          ],
        }),
        app.bsky.richtext.facet.$build({
          index: {byteStart: 8, byteEnd: 13},
          features: [app.bsky.richtext.facet.tag.$build({tag: 'three'})],
        }),
      ],
    })

    const result = stripInvalidMentions(rt)

    expect(result).not.toBe(rt)
    expect(result.text).toBe(rt.text)
    expect(result.facets).toEqual(rt.facets?.slice(1))
    expect(rt.facets).toHaveLength(3)
  })

  it('retains mentions without a mention feature', () => {
    const rt = new RichText({
      text: 'topic',
      facets: [
        app.bsky.richtext.facet.$build({
          index: {byteStart: 0, byteEnd: 5},
          features: [app.bsky.richtext.facet.tag.$build({tag: 'topic'})],
        }),
      ],
    })

    expect(stripInvalidMentions(rt).facets).toEqual(rt.facets)
  })

  it('returns the clone unchanged if cloning yields no facets', () => {
    const rt = new RichText({
      text: 'topic',
      facets: [
        app.bsky.richtext.facet.$build({
          index: {byteStart: 0, byteEnd: 5},
          features: [app.bsky.richtext.facet.tag.$build({tag: 'topic'})],
        }),
      ],
    })
    const clone = new RichText({text: 'topic'})
    jest.spyOn(rt, 'clone').mockReturnValue(clone)

    expect(stripInvalidMentions(rt)).toBe(clone)
  })
})
