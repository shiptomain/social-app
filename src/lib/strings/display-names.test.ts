import {combinedDisplayName, sanitizeDisplayName} from './display-names'

describe('sanitizeDisplayName', () => {
  it('removes check marks, control characters, repeated whitespace, and edges', () => {
    expect(
      sanitizeDisplayName(
        '\u2705\u2713\u2714\u2611  Alice\u0000\u200e\t  Smith  ',
      ),
    ).toBe('Alice Smith')
  })

  it('removes the full control character ranges without removing zero-width spaces by themselves', () => {
    expect(
      sanitizeDisplayName('a\u001fb\u007fc\u0085d\u061ce\u202af\u2066g'),
    ).toBe('abcdefg')
    expect(sanitizeDisplayName('a\u200bb')).toBe('a\u200bb')
  })

  it('collapses whitespace followed by whitespace or zero-width space', () => {
    expect(sanitizeDisplayName('One \u200b\u200bTwo\n \tThree')).toBe(
      'One Two Three',
    )
  })

  it('returns an empty string when moderation requests a blur', () => {
    expect(sanitizeDisplayName('Visible name', {blur: true} as never)).toBe('')
  })

  it('returns an empty string for non-string input at runtime', () => {
    expect(sanitizeDisplayName(null as never)).toBe('')
  })

  it('returns an empty string for a string cleared by sanitization', () => {
    expect(sanitizeDisplayName('\u2705\u0000   ')).toBe('')
  })
})

describe('combinedDisplayName', () => {
  it('returns an empty string when there is no handle', () => {
    expect(combinedDisplayName({displayName: 'Alice'})).toBe('')
    expect(combinedDisplayName({handle: ''})).toBe('')
  })

  it('combines a sanitized display name and handle', () => {
    expect(
      combinedDisplayName({handle: 'alice.test', displayName: ' ✅ Alice  '}),
    ).toBe('Alice (@alice.test)')
  })

  it('uses only the handle when the display name is missing or empty', () => {
    expect(combinedDisplayName({handle: 'alice.test'})).toBe('@alice.test')
    expect(combinedDisplayName({handle: 'alice.test', displayName: ''})).toBe(
      '@alice.test',
    )
  })

  it('includes an empty sanitized display name when the provided name sanitizes away', () => {
    expect(
      combinedDisplayName({handle: 'alice.test', displayName: '\u2705'}),
    ).toBe(' (@alice.test)')
  })
})
