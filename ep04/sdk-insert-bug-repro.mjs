// Independent check of the RichText.insert() bug: shortenLinks + toShortUrl copied from this repo at ac6fdc4, run on @bsky/sdk 1.5.0.
import {RichText, UnicodeString} from '@bsky/sdk/richtext'
function toShortUrl(url) {
  try {
    const urlp = new URL(url)
    if (urlp.protocol !== 'http:' && urlp.protocol !== 'https:') return url
    const path = (urlp.pathname === '/' ? '' : urlp.pathname) + urlp.search + urlp.hash
    if (path.length > 15) return urlp.host + path.slice(0, 13) + '...'
    return urlp.host + path
  } catch (e) { return url }
}
function shortenLinks(rt) {
  if (!rt.facets?.length) return rt
  rt = rt.clone()
  for (const facet of rt.facets) {
    const isLink = !!facet.features.find(f => f.$type === 'app.bsky.richtext.facet#link')
    if (!isLink) continue
    const {byteStart, byteEnd} = facet.index
    const url = rt.unicodeText.slice(byteStart, byteEnd)
    const shortened = new UnicodeString(toShortUrl(url))
    rt.insert(byteStart, shortened.utf16)
    facet.index.byteStart = byteStart
    facet.index.byteEnd = byteStart + shortened.length
    rt.delete(byteStart + shortened.length, byteEnd + shortened.length)
  }
  return rt
}
for (const text of ['example.com/cafe then https://example.com/a/very/long/path/here end',
                    'example.com/café then https://example.com/a/very/long/path/here end']) {
  const rt = new RichText({text}); rt.detectFacetsWithoutResolution()
  console.log(JSON.stringify(text), '\n  ->', JSON.stringify(shortenLinks(rt).text))
}
