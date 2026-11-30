const ALLOWED_DOMAIN = 'lindo.la'

/**
 * El manifest permite cualquier host de salida (VTEX no respeta `*.lindo.la`),
 * así que acá se exige que `strapiURL` sea https y esté bajo `lindo.la`.
 */
export function assertStrapiUrl(url: string): void {
  let parsed: URL | undefined

  try {
    parsed = new URL(url)
  } catch {
    parsed = undefined
  }

  const hostname = parsed?.hostname.toLowerCase()
  const ok =
    parsed?.protocol === 'https:' &&
    hostname !== undefined &&
    (hostname === ALLOWED_DOMAIN || hostname.endsWith(`.${ALLOWED_DOMAIN}`))

  if (!ok) {
    throw new Error(
      `strapiURL tiene que ser https://<subdominio>.lindo.la (recibido: ${
        hostname ?? 'URL inválida'
      })`
    )
  }
}
