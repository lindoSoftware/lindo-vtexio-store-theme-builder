import { validateStrapiUrl } from '../strapiUrl'

describe('validateStrapiUrl', () => {
  it.each([
    ['https://ioadmin.lindo.la', 'https://ioadmin.lindo.la'],
    ['https://cms-modomarket.lindo.la/', 'https://cms-modomarket.lindo.la'],
    ['https://IOADMIN.LINDO.LA', 'https://ioadmin.lindo.la'],
    ['https://lindo.la', 'https://lindo.la'],
    ['https://x.lindo.la:444', 'https://x.lindo.la:444'],
    ['  https://ioadmin.lindo.la/  ', 'https://ioadmin.lindo.la'],
    ['https://ioadmin.lindo.la/some/path?q=1', 'https://ioadmin.lindo.la'],
    ['https://x.lindo.la\\@evil.com', 'https://x.lindo.la'],
  ])('acepta %s y devuelve el origen', (url, origin) => {
    expect(validateStrapiUrl(url)).toBe(origin)
  })

  it.each([
    'http://ioadmin.lindo.la',
    'https://lindo.la.evil.com',
    'https://evillindo.la',
    'https://x.lindo.la@evil.com',
    'https://x.lindo.la.',
    'https://user:pass@x.lindo.la',
    'https://user@x.lindo.la',
    'no-es-una-url',
    '',
  ])('rechaza %s', (url) => {
    expect(() => validateStrapiUrl(url)).toThrow(/strapiURL tiene que ser/)
  })

  it('no filtra credenciales en el mensaje', () => {
    expect(() => validateStrapiUrl('https://user:secreto@evil.com')).toThrow(
      /^((?!secreto).)*evil\.com((?!secreto).)*$/
    )
  })
})
