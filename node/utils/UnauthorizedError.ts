/**
 * Credencial ausente o incorrecta. `/_v/reconcile` y `/_v/deploy` (vía
 * `utils/sharedSecret.ts`) lo usan para responder 401 en vez del 500 genérico,
 * así un token mal configurado en Jenkins se distingue de una falla del servicio.
 */
export class UnauthorizedError extends Error {
  public readonly status = 401

  constructor(message = 'Unauthorized') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}
