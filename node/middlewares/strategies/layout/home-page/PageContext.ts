// Página que arman los procesadores de bloques de Strapi: la home o la de ofertas.
// - pageKey: bloque de página al que se agregan las secciones.
// - idPrefix: va justo después del "#" de cada id generado, para que dos páginas no pisen ids.
// - isHome: los agregados propios de la home (tira de Ofertas, grilla del celular) solo van ahí.
export interface PageContext {
  pageKey: string
  idPrefix: string
  isHome: boolean
}

export const HOME_PAGE_CONTEXT: PageContext = {
  pageKey: 'store.home',
  idPrefix: '',
  isHome: true,
}

export const OFFERS_PAGE_CONTEXT: PageContext = {
  pageKey: 'store.custom#ofertas',
  idPrefix: 'ofertas-',
  isHome: false,
}

/**
 * Slugs que una custom page no puede usar porque su pageKey (`store.custom#<slug>`)
 * ya lo ocupa otra página del Builder. Se derivan del pageKey de la página de ofertas.
 */
export const RESERVED_CUSTOM_PAGE_SLUGS: readonly string[] = [
  OFFERS_PAGE_CONTEXT.pageKey.replace('store.custom#', ''),
]
