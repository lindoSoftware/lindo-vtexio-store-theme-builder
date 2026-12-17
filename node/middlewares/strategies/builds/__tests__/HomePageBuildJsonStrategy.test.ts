import { HomePageBuildJsonStrategy } from '../HomePageBuildJsonStrategy'
import type { HomePageData } from '../../../../typings/homepage-response'

const VIGENTE = {
  beginning: '2026-01-01T00:00:00.000Z',
  expiration: '2076-01-01T00:00:00.000Z',
}

const VENCIDO = {
  beginning: '2020-01-01T00:00:00.000Z',
  expiration: '2020-02-01T00:00:00.000Z',
}

const imageItem = (n: number) => ({
  image: { url: `/uploads/img-${n}.jpg` },
  mobileImage: { url: `/uploads/img-${n}-m.jpg` },
  link: `/promo-${n}`,
  text: `Promo ${n}`,
})

const selector = (name: string, title?: string) => ({
  name,
  title,
  ...VIGENTE,
  itemsPerPageDesktop: 6,
  itemsPerPageTablet: 4,
  itemsPerPageMobile: 3,
  images: [imageItem(1), imageItem(2)],
})

// Golden de la home: el snapshot se generó antes de agregar el contexto de página a los
// procesadores y no se actualiza; si cambia, cambió la home que ya está en producción.
describe('HomePageBuildJsonStrategy (golden de la home)', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-16T12:00:00.000Z'))
  })

  afterAll(() => {
    jest.useRealTimers()
  })

  it('arma la home con un bloque de cada tipo y descarta el cluster vencido', async () => {
    const data = {
      homePage: {
        content: [
          {
            appName: 'Slider',
            height: 400,
            preload: true,
            banners: [
              {
                name: 'Banner 1',
                mediaType: 'Imagen',
                desktopImage: { url: '/uploads/slide-1.jpg' },
                mobileImage: { url: '/uploads/slide-1-m.jpg' },
                link: '/slide-1',
                ...VIGENTE,
              },
              {
                name: 'Banner 2',
                mediaType: 'Imagen',
                desktopImage: { url: '/uploads/slide-2.jpg' },
                mobileImage: null,
                link: '',
                ...VIGENTE,
              },
            ],
          },
          {
            appName: 'Cluster',
            title: 'Tus compras de cada día',
            type: 'Collection',
            typeNumber: 138,
            ...VIGENTE,
          },
          {
            appName: 'Cluster',
            title: 'Vencido',
            type: 'Collection',
            typeNumber: 139,
            ...VENCIDO,
          },
          {
            appName: 'Cluster',
            title: null,
            type: 'Category',
            typeNumber: 12,
            ...VIGENTE,
          },
          {
            appName: 'MultipleStaticBanner',
            staticBanners: [
              {
                name: 'Fila 1',
                ...VIGENTE,
                columnGap: 2,
                rowGap: 3,
                itemsPerPageTablet: 2,
                itemsPerPagePhone: 1,
                banners: [imageItem(1), imageItem(2), imageItem(3)],
              },
            ],
          },
          {
            appName: 'MultipleImageSelector',
            imageSelectors: [
              selector('Categorías', 'Comprá por categoría'),
              selector('Marcas'),
            ],
          },
          {
            appName: 'ImagePuzzle',
            id: '1',
            layout: [
              [1, 2],
              [3, 3],
            ],
            enableMirroring: false,
            enableRotation: true,
            ...VIGENTE,
            images: [imageItem(1), imageItem(2), imageItem(3)],
          },
          {
            appName: 'Slider',
            height: 300,
            preload: false,
            banners: [
              {
                name: 'Video',
                mediaType: 'Video',
                desktopVideo: { url: '/uploads/v.mp4' },
                mobileVideo: { url: '/uploads/v-m.mp4' },
                desktopImage: null,
                mobileImage: null,
                link: '/video',
                ...VIGENTE,
              },
            ],
          },
        ],
      },
    } as unknown as HomePageData

    const files = await new HomePageBuildJsonStrategy(
      'https://strapi.test'
    ).build(data)

    expect(files).toHaveLength(1)
    expect(files[0].content).toMatchSnapshot()
  })
})
