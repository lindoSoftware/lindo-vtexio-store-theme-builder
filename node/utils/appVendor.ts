// Vendor de la cuenta donde corre el Builder. Se lee en cada llamada (no al importar)
// para poder cambiarlo en los tests. No se importa @vtex/api: deja un timer abierto en Jest.
export function appVendor(): string {
  const vendor = process.env.VTEX_APP_VENDOR

  return vendor !== undefined && vendor !== '' ? vendor : 'lindo'
}
