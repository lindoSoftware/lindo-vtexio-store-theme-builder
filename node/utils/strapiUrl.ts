const ALLOWED_DOMAIN = 'lindo.la'

/**
 * El manifest permite cualquier host de salida (VTEX no respeta `*.lindo.la`),
 * así que acá se exige que `strapiURL` sea https y esté bajo `lindo.la`.
 * Devuelve el origen normalizado (esquema + host + puerto): es lo que hay que
 * usar río abajo, no el string crudo del setting.
 */
export function validateStrapiUrl(url: string): string {
  let parsed: URL | undefined

  try {
    parsed = new URL(url)
  } catch {
    parsed = undefined
  }

  const hostname = parsed?.hostname.toLowerCase()
  const ok =
    parsed?.protocol === 'https:' &&
    parsed.username === '' &&
    parsed.password === '' &&
    hostname !== undefined &&
    (hostname === ALLOWED_DOMAIN || hostname.endsWith(`.${ALLOWED_DOMAIN}`))

  if (!ok || !parsed) {
    throw new Error(
      `strapiURL tiene que ser https://<subdominio>.lindo.la (recibido: ${
        hostname ?? 'URL inválida'
      })`
    )
  }

  return parsed.origin
}
