import {type ModerationUI} from '@bsky/sdk/moderation'
import {describe, expect, it} from '@jest/globals'

import {combinedDisplayName, sanitizeDisplayName} from '../display-names'

describe('sanitizeDisplayName', () => {
  const cases: [string, string, string][] = [
    ['leaves a plain name unchanged', 'Alice', 'Alice'],
    ['leaves an empty string unchanged', '', ''],
    ['preserves other emoji and non-Latin text', '日本語 🦋', '日本語 🦋'],
    [
      'strips every check mark variant',
      '\u2705A\u2713l\u2714i\u2611ce\u2705',
      'Alice',
    ],
    [
      'strips C0 and C1 control characters',
      'A\u0000l\u001Fi\u007Fc\u009Fe',
      'Alice',
    ],
    [
      'strips bidi control characters',
      '\u202EA\u061Cl\u200Ei\u200Fc\u2066e\u2069\u202C',
      'Alice',
    ],
    ['collapses runs of whitespace', 'Alice   \u00A0 Smith', 'Alice Smith'],
    [
      'collapses zero-width spaces that follow whitespace',
      'Alice \u200B\u200BSmith',
      'Alice Smith',
    ],
    ['trims surrounding whitespace', '  Alice ', 'Alice'],
    [
      'collapses the gap left by a stripped check mark',
      'Alice \u2705 Smith',
      'Alice Smith',
    ],
  ]

  it.each(cases)('%s', (_description, input, expected) => {
    expect(sanitizeDisplayName(input)).toBe(expected)
  })

  it('returns an empty string when moderation blurs the name', () => {
    const moderation = {blur: true} as ModerationUI
    expect(sanitizeDisplayName('Alice', moderation)).toBe('')
  })

  it('sanitizes as usual when moderation does not blur the name', () => {
    const moderation = {blur: false} as ModerationUI
    expect(sanitizeDisplayName(' Alice \u2705', moderation)).toBe('Alice')
  })

  it.each([undefined, null, 42])(
    'returns an empty string for the non-string value %p',
    value => {
      expect(sanitizeDisplayName(value as unknown as string)).toBe('')
    },
  )

  /*
   * BUG: emoji keyboards emit U+2714 and U+2611 followed by the variation
   * selector U+FE0F. Only the check mark is stripped, so an invisible character
   * is left behind, which also defeats the trailing trim.
   */
  it.each([
    ['Alice \u2714\uFE0F', 'Alice'],
    ['\u2611\uFE0F', ''],
  ])(
    'strips the variation selector along with the check mark: %j',
    (input, expected) => {
      expect(sanitizeDisplayName(input)).toBe(expected)
    },
  )
})

describe('combinedDisplayName', () => {
  it.each([{}, {displayName: 'Alice'}, {handle: '', displayName: 'Alice'}])(
    'returns an empty string without a handle: %j',
    profile => {
      expect(combinedDisplayName(profile)).toBe('')
    },
  )

  it.each([{handle: 'alice.test'}, {handle: 'alice.test', displayName: ''}])(
    'returns only the handle without a display name: %j',
    profile => {
      expect(combinedDisplayName(profile)).toBe('@alice.test')
    },
  )

  it('combines the sanitized display name with the handle', () => {
    expect(
      combinedDisplayName({handle: 'alice.test', displayName: ' Alice \u2705'}),
    ).toBe('Alice (@alice.test)')
  })

  /*
   * BUG: the fallback checks the raw display name rather than the sanitized
   * one, so this currently returns " (@alice.test)".
   */
  it('returns only the handle when the display name sanitizes to nothing', () => {
    expect(
      combinedDisplayName({handle: 'alice.test', displayName: '\u2705'}),
    ).toBe('@alice.test')
  })
})
