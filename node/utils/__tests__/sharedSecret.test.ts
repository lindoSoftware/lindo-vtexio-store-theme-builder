import { secretsMatch } from '../sharedSecret'

describe('secretsMatch', () => {
  it('acepta secretos iguales', () => {
    expect(secretsMatch('a', 'a')).toBe(true)
  })

  it('rechaza secretos distintos', () => {
    expect(secretsMatch('a', 'b')).toBe(false)
  })

  it('rechaza un secreto vacío', () => {
    expect(secretsMatch('', 'a')).toBe(false)
  })

  it('no tira con largos distintos', () => {
    expect(() =>
      secretsMatch('corto', 'un secreto bastante más largo')
    ).not.toThrow()
    expect(secretsMatch('corto', 'un secreto bastante más largo')).toBe(false)
  })
})
