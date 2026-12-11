/**
 * Respuesta GraphQL completa desde Strapi
 */
export interface HomePageGraphQLResponse {
  data: HomePageData
}

/**
 * Nodo principal "homePage"
 */
export interface HomePageData {
  homePage: {
    content: HomePageContentBlock[]
  }
}

/**
 * Unión discriminada de bloques
 */
export type HomePageContentBlock =
  | SliderBlock
  | ClusterBlock
  | MultipleStaticBannerBlock
  | MultipleImageSelectorBlock
  | ImagePuzzleBlock

/**
 * Bloque tipo "Slider" (carrusel de banners)
 */
export interface SliderBlock {
  appName: typeof HOMEPAGE_APPNAMES.SLIDER
  height: number
  preload: boolean
  banners: Banner[]
}

/**
 * Banner individual dentro de un bloque "Slider"
 */
export interface Banner {
  name: string
  mediaType?: 'Imagen' | 'Video' | null
  desktopImage: ImageResource | null
  mobileImage: ImageResource | null
  desktopVideo?: ImageResource | null
  mobileVideo?: ImageResource | null
  link: string
  beginning: string // ISO 8601
  expiration: string // ISO 8601
}

/**
 * Bloque tipo "Cluster" (colecciones o categorías)
 */
export interface ClusterBlock {
  appName: typeof HOMEPAGE_APPNAMES.CLUSTER
  title: string | null
  type: ClusterType
  typeNumber: number
  beginning: string // ISO 8601
  expiration: string // ISO 8601
}

/**
 * Bloque tipo "MultipleStaticBanner"
 */
export interface MultipleStaticBannerBlock {
  appName: typeof HOMEPAGE_APPNAMES.MULTIPLE_STATIC_BANNER
  staticBanners: StaticBannerGroup[]
}

/**
 * Grupo de banners estáticos (una fila o conjunto de banners)
 */
export interface StaticBannerGroup {
  name: string
  beginning: string // ISO 8601
  expiration: string // ISO 8601
  columnGap: number
  rowGap: number
  itemsPerPageTablet?: number | null // por defecto 1
  itemsPerPagePhone?: number | null // por defecto 1
  banners: ImageItem[]
}

/**
 * Banner individual dentro de un bloque "MultipleStaticBanner"
 */
export interface ImageItem {
  image: ImageResource
  mobileImage: ImageResource | null
  link: string
  text: string | null
}

/**
 * Recurso de imagen genérico
 */
export interface ImageResource {
  url: string
}

/**
 * Bloque tipo "MultipleImageSelector"
 */
export interface MultipleImageSelectorBlock {
  appName: typeof HOMEPAGE_APPNAMES.MULTIPLE_IMAGE_SELECTOR
  imageSelectors: ImageSelector[]
}

/**
 * Bloque tipo "ImagePuzzle"
 */
export interface ImagePuzzleBlock {
  appName: typeof HOMEPAGE_APPNAMES.IMAGE_PUZZLE
  id: string
  layout: number[][]
  enableMirroring: boolean
  enableRotation: boolean
  beginning: string // ISO 8601
  expiration: string // ISO 8601
  images: ImageItem[]
}

/**
 * Selector de imágenes individual
 */
export interface ImageSelector {
  name: string
  title?: string
  beginning: string // ISO 8601
  expiration: string // ISO 8601
  itemsPerPageDesktop: number
  itemsPerPageTablet: number
  itemsPerPageMobile: number
  images: ImageItem[]
}
