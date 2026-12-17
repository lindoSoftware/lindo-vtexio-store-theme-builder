import type { HomePageContentBlock } from './homepage-response'

/**
 * Nodo principal "offersPage". Es `null` si la cuenta de Strapi todavía no
 * tiene el content type (ver StrapiContentClient.getOffersPageContent).
 */
export interface OffersPageData {
  offersPage: {
    content: HomePageContentBlock[]
  } | null
}
