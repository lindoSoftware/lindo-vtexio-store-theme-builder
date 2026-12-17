import { OffersPageBuildJsonStrategy } from '../OffersPageBuildJsonStrategy'
import { HomePageBuildJsonStrategy } from '../HomePageBuildJsonStrategy'
import type { OffersPageData } from '../../../../typings/offerspage-response'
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

const content = [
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
    ],
  },
  {
    appName: 'Cluster',
    title: 'Ofertas de la semana',
    type: 'Collection',
    typeNumber: 138,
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
        banners: [imageItem(1), imageItem(2)],
      },
    ],
  },
]

const expired = [
  {
    appName: 'Cluster',
    title: 'Vencido',
    type: 'Collection',
    typeNumber: 139,
    ...VENCIDO,
  },
]

const offers = (c: unknown[] | null) =>
  ({
    offersPage: c === null ? null : { content: c },
  } as unknown as OffersPageData)

const strategy = () => new OffersPageBuildJsonStrategy('https://strapi.test')

describe('OffersPageBuildJsonStrategy', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-16T12:00:00.000Z'))
  })

  afterAll(() => {
    jest.useRealTimers()
  })

  it('devuelve [] si offersPage es null', async () => {
    expect(await strategy().build(offers(null))).toEqual([])
  })

  it('devuelve [] si el contenido está vacío', async () => {
    expect(await strategy().build(offers([]))).toEqual([])
  })

  it('arma ofertas.jsonc y routes.json', async () => {
    const files = await strategy().build(offers(content))

    expect(files).toHaveLength(2)
    expect(files[0].path).toBe('store/blocks/pages/ofertas')
    expect(files[0].filename).toBe('ofertas.jsonc')
    expect(Object.keys(JSON.parse(files[0].content))).toContain(
      'store.custom#ofertas'
    )
    expect(files[1].path).toBe('store')
    expect(files[1].filename).toBe('routes.json')
    expect(JSON.parse(files[1].content)).toEqual({
      'store.custom#ofertas': { path: '/ofertas' },
    })
  })

  it('con todo vencido igual genera la página, sin bloques, y la ruta', async () => {
    const files = await strategy().build(offers(expired))

    expect(files).toHaveLength(2)

    const layout = JSON.parse(files[0].content)

    expect(Object.keys(layout)).toEqual(['store.custom#ofertas'])
    expect(layout['store.custom#ofertas'].blocks ?? []).toEqual([])
    expect(files[1].filename).toBe('routes.json')
  })

  it('no comparte ids de bloque con la home armada con el mismo contenido', async () => {
    const [ofertas] = await strategy().build(offers(content))
    const [home] = await new HomePageBuildJsonStrategy(
      'https://strapi.test'
    ).build({ homePage: { content } } as unknown as HomePageData)

    const a = Object.keys(JSON.parse(ofertas.content))
    const b = new Set(Object.keys(JSON.parse(home.content)))

    expect(a.length).toBeGreaterThan(1)
    expect(a.filter((k) => b.has(k))).toEqual([])
  })
})
