import {RichText} from '@bsky/sdk/richtext'
import {describe, expect, it, jest} from '@jest/globals'

import {shortenLinks, stripInvalidMentions} from '../rich-text-manip'

type Facet = NonNullable<RichText['facets']>[number]
type Feature = Facet['features'][number]

const LONG_URL = 'https://example.com/a/very/long/path/here'
const SHORT_URL = 'example.com/a/very/long/...'

function link(uri: string): Feature {
  return {$type: 'app.bsky.richtext.facet#link', uri} as Feature
}

function mention(did: string): Feature {
  return {$type: 'app.bsky.richtext.facet#mention', did} as Feature
}

function tag(value: string): Feature {
  return {$type: 'app.bsky.richtext.facet#tag', tag: value}
}

/**
 * Builds a RichText from segments, computing the UTF-8 facet offsets.
 */
function richText(...segments: (string | [string, ...Feature[]])[]): RichText {
  const encoder = new TextEncoder()
  const facets: Facet[] = []
  let text = ''
  for (const segment of segments) {
    const [content, ...features] =
      typeof segment === 'string' ? [segment] : segment
    const byteStart = encoder.encode(text).byteLength
    text += content
    if (features.length) {
      const byteEnd = encoder.encode(text).byteLength
      facets.push({index: {byteStart, byteEnd}, features})
    }
  }
  return new RichText({text, facets})
}

/**
 * The text covered by each facet, which is what the user sees highlighted.
 */
function facetTexts(rt: RichText): string[] {
  return (rt.facets ?? []).map(({index}) =>
    rt.unicodeText.slice(index.byteStart, index.byteEnd),
  )
}

describe('shortenLinks', () => {
  it.each([
    ['undefined', undefined],
    ['empty', []],
  ])('returns the same instance when facets are %s', (_label, facets) => {
    const rt = new RichText({text: LONG_URL, facets})
    expect(shortenLinks(rt)).toBe(rt)
  })

  it('shortens link text while preserving the target URI', () => {
    const result = shortenLinks(
      richText('see ', [LONG_URL, link(LONG_URL)], ' end'),
    )
    expect(result.text).toBe(`see ${SHORT_URL} end`)
    expect(facetTexts(result)).toEqual([SHORT_URL])
    expect(result.facets?.[0].features).toEqual([link(LONG_URL)])
  })

  it('does not mutate the input', () => {
    const rt = richText('see ', [LONG_URL, link(LONG_URL)])
    const facetsBefore = structuredClone(rt.facets)
    shortenLinks(rt)
    expect(rt.text).toBe(`see ${LONG_URL}`)
    expect(rt.facets).toEqual(facetsBefore)
  })

  it('leaves facets that are not links alone', () => {
    const rt = richText(['@alice.test', mention('did:plc:alice')], ' ', [
      '#cats',
      tag('cats'),
    ])
    const result = shortenLinks(rt)
    expect(result.text).toBe(rt.text)
    expect(result.facets).toEqual(rt.facets)
  })

  it('leaves link text that is not a URL alone', () => {
    const result = shortenLinks(richText(['click here', link(LONG_URL)]))
    expect(result.text).toBe('click here')
    expect(facetTexts(result)).toEqual(['click here'])
  })

  it('keeps every facet aligned when shortening several links', () => {
    const result = shortenLinks(
      richText(
        ['@alice.test', mention('did:plc:alice')],
        ' 🦋 ',
        [LONG_URL, link(LONG_URL)],
        ' then ',
        [LONG_URL, link(LONG_URL)],
        ' ',
        ['#cats', tag('cats')],
      ),
    )
    expect(result.text).toBe(
      `@alice.test 🦋 ${SHORT_URL} then ${SHORT_URL} #cats`,
    )
    expect(facetTexts(result)).toEqual([
      '@alice.test',
      SHORT_URL,
      SHORT_URL,
      '#cats',
    ])
  })

  /*
   * BUG: RichText.insert() shifts later facets by the UTF-16 length of the
   * inserted text, but the matching delete() shifts them back by a UTF-8 byte
   * count. When the shortened text contains non-ASCII characters (here, a bare
   * domain that toShortUrl() returns as is) every later facet moves too far
   * left, and shortening a later link then removes the wrong characters.
   */
  describe('after a link whose shortened text is not ASCII', () => {
    it('keeps later facets aligned', () => {
      const result = shortenLinks(
        richText(
          ['example.com/日本語', link('https://example.com/日本語')],
          ' ',
          ['@alice.test', mention('did:plc:alice')],
        ),
      )
      expect(facetTexts(result)).toEqual(['example.com/日本語', '@alice.test'])
    })

    it('does not corrupt the text around later links', () => {
      const rt = new RichText({
        text: `example.com/café then ${LONG_URL} end`,
      })
      rt.detectFacetsWithoutResolution()
      expect(shortenLinks(rt).text).toBe(
        `example.com/café then ${SHORT_URL} end`,
      )
    })
  })

  it('tolerates a clone without facets', () => {
    const rt = richText([LONG_URL, link(LONG_URL)])
    const clone = new RichText({text: rt.text})
    jest.spyOn(rt, 'clone').mockReturnValue(clone)
    expect(shortenLinks(rt)).toBe(clone)
    expect(clone.text).toBe(LONG_URL)
  })
})

describe('stripInvalidMentions', () => {
  it.each([
    ['undefined', undefined],
    ['empty', []],
  ])('returns the same instance when facets are %s', (_label, facets) => {
    const rt = new RichText({text: '@alice.test', facets})
    expect(stripInvalidMentions(rt)).toBe(rt)
  })

  it('removes only mentions without a DID and keeps the text', () => {
    const rt = richText(
      ['@alice.test', mention('did:plc:alice')],
      ' ',
      ['@nobody.test', mention('')],
      ' ',
      [LONG_URL, link(LONG_URL)],
      ' ',
      ['#cats', tag('cats')],
    )
    const result = stripInvalidMentions(rt)
    expect(result.text).toBe(rt.text)
    expect(facetTexts(result)).toEqual(['@alice.test', LONG_URL, '#cats'])
  })

  it('does not mutate the input', () => {
    const rt = richText(['@nobody.test', mention('')])
    const result = stripInvalidMentions(rt)
    expect(result.facets).toEqual([])
    expect(facetTexts(rt)).toEqual(['@nobody.test'])
  })

  it('tolerates a clone without facets', () => {
    const rt = richText(['@nobody.test', mention('')])
    const clone = new RichText({text: rt.text})
    jest.spyOn(rt, 'clone').mockReturnValue(clone)
    expect(stripInvalidMentions(rt)).toBe(clone)
    expect(clone.facets).toBeUndefined()
  })
})
