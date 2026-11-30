import { assertStrapiUrl } from '../strapiUrl'

describe('assertStrapiUrl', () => {
  it.each([
    'https://ioadmin.lindo.la',
    'https://cms-modomarket.lindo.la/',
    'https://IOADMIN.LINDO.LA',
    'https://lindo.la',
  ])('acepta %s', (url) => {
    expect(() => assertStrapiUrl(url)).not.toThrow()
  })

  it.each([
    'http://ioadmin.lindo.la',
    'https://lindo.la.evil.com',
    'https://evillindo.la',
    'https://x.lindo.la@evil.com',
    'no-es-una-url',
    '',
  ])('rechaza %s', (url) => {
    expect(() => assertStrapiUrl(url)).toThrow(/strapiURL tiene que ser/)
  })

  it('no filtra credenciales en el mensaje', () => {
    expect(() => assertStrapiUrl('https://user:secreto@evil.com')).toThrow(
      /^((?!secreto).)*evil\.com((?!secreto).)*$/
    )
  })
})
