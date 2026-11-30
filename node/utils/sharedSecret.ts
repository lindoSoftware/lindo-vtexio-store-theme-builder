import { createHash, timingSafeEqual } from 'crypto'

import { SettingsHelper } from './SettingsHelper'
import { UnauthorizedError } from './UnauthorizedError'

/**
 * Comparación en tiempo constante. Se hashean los dos lados antes porque
 * `timingSafeEqual` tira si los buffers miden distinto, y esa excepción sería
 * en sí misma una filtración del largo del secreto.
 */
export function secretsMatch(provided: string, expected: string): boolean {
  const digest = (value: string) =>
    createHash('sha256').update(value, 'utf8').digest()

  return timingSafeEqual(digest(provided), digest(expected))
}

/**
 * Las rutas son públicas —tienen que seguir viviendo en el dominio de la
 * tienda, que es donde VTEX publica solo las rutas `public: true`—, así que el
 * control de acceso es acá: sin el header correcto no se lee el CMS ni se toca
 * GitHub.
 *
 * Falla cerrado. Si el setting no está configurado nadie pasa, en vez de quedar
 * un endpoint abierto por un descuido de configuración. El secreto nunca se
 * loguea ni sale en la respuesta.
 */
export async function assertSharedSecret(
  ctx: Context,
  opts: {
    setting: 'reconcileToken' | 'deployToken'
    header: string
    label: string
  }
): Promise<void> {
  const expected = await new SettingsHelper(ctx).getSetting(opts.setting)

  if (!expected) {
    ctx.vtex.logger.error({
      message: `[${opts.label}] Falta el setting \`${opts.setting}\`. Se rechaza todo request hasta configurarlo.`,
    })

    throw new UnauthorizedError()
  }

  if (!secretsMatch(ctx.get(opts.header), expected)) {
    ctx.vtex.logger.warn({
      message: `[${opts.label}] Request rechazado: header ${opts.header} ausente o incorrecto.`,
    })

    throw new UnauthorizedError()
  }
}
