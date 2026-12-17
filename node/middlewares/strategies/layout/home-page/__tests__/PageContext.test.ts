import { ClusterBlockProcessor } from '../ClusterBlockProcessor'
import { ImagePuzzleBlockProcessor } from '../ImagePuzzleBlockProcessor'
import { MultipleImageSelectorProcessor } from '../MultipleImageSelectorProcessor'
import { MultipleStaticBannerProcessor } from '../MultipleStaticBannerProcessor'
import { SliderBlockProcessor } from '../SliderBlockProcessor'
import { BlockProcessorFactory } from '../BlockProcessorFactory'
import { HOME_PAGE_CONTEXT, OFFERS_PAGE_CONTEXT } from '../PageContext'

const VIGENTE = {
  beginning: '2026-01-01T00:00:00.000Z',
  expiration: '2076-01-01T00:00:00.000Z',
}

function createLayoutBuilder() {
  const added: Array<{ parent: string; name: string }> = []
  const blocks: Record<string, any> = {}

  return {
    added,
    blocks,
    builder: {
      addBlock: (parent: string, name: string) => added.push({ parent, name }),
      setBlockConfig: (name: string, config: any) => {
        blocks[name] = config
      },
    } as any,
  }
}

// Todo id generado (clave de bloque, hijo o bloque agregado a la página) con su parte "#nombre"
function generatedIds(ctx: ReturnType<typeof createLayoutBuilder>): string[] {
  const ids = new Set<string>(ctx.added.map((a) => a.name))

  Object.entries(ctx.blocks).forEach(([name, config]) => {
    ids.add(name)
    ;[...(config.children ?? []), ...(config.blocks ?? [])].forEach(
      (c: string) => ids.add(c)
    )
  })

  return [...ids]
}

// Ids que define el theme a mano: los procesadores solo los referencian
const THEME_IDS = [
  'product-summary.shelf#cluster',
  'slider-layout#cluster',
  'slider-layout#slider',
]

const afterHash = (id: string) => id.split('#')[1]

const imageItem = (n: number) => ({
  image: { url: `/img-${n}.jpg` },
  mobileImage: { url: `/img-${n}-m.jpg` },
  link: `/p-${n}`,
  text: `Promo ${n}`,
})

describe('PageContext', () => {
  it('define los contextos de la home y de ofertas', () => {
    expect(HOME_PAGE_CONTEXT).toEqual({
      pageKey: 'store.home',
      idPrefix: '',
      isHome: true,
    })
    expect(OFFERS_PAGE_CONTEXT).toEqual({
      pageKey: 'store.custom#ofertas',
      idPrefix: 'ofertas-',
      isHome: false,
    })
  })

  it('ClusterBlockProcessor con ofertas prefija los ids propios y agrega a la página de ofertas', () => {
    const ctx = createLayoutBuilder()

    new ClusterBlockProcessor(ctx.builder, '', OFFERS_PAGE_CONTEXT).process({
      appName: 'Cluster',
      title: 'Ofertas',
      type: 'Collection',
      typeNumber: 1,
      ...VIGENTE,
    } as any)

    const productList =
      'lindo.product-summary:list-context.product-list#ofertas-cluster-1'

    expect(ctx.added).toEqual([
      {
        parent: 'store.custom#ofertas',
        name: 'flex-layout.row#ofertas-cluster-1',
      },
    ])
    expect(ctx.blocks['flex-layout.row#ofertas-cluster-1'].children).toEqual([
      productList,
    ])
    expect(ctx.blocks[productList].blocks).toEqual([
      'lindo.product-summary:product-summary.shelf#cluster',
    ])
    expect(ctx.blocks[productList].children).toEqual(['slider-layout#cluster'])
  })

  it('MultipleStaticBannerProcessor con ofertas prefija todos los ids generados', () => {
    const ctx = createLayoutBuilder()

    new MultipleStaticBannerProcessor(
      ctx.builder,
      'https://s',
      OFFERS_PAGE_CONTEXT
    ).process({
      appName: 'MultipleStaticBanner',
      staticBanners: [
        {
          name: 'f',
          ...VIGENTE,
          columnGap: 1,
          rowGap: 1,
          banners: [imageItem(1), imageItem(2)],
        },
      ],
    } as any)

    const ids = generatedIds(ctx)

    expect(ids.length).toBeGreaterThan(0)
    ids.forEach((id) => expect(afterHash(id)).toMatch(/^ofertas-/))
    expect(ctx.added.every((a) => a.parent === 'store.custom#ofertas')).toBe(
      true
    )
  })

  it.each([
    ['solo imagenes', 'Imagen'],
    ['con video', 'Video'],
  ])(
    'SliderBlockProcessor con ofertas prefija los ids generados (%s)',
    (_n, mediaType) => {
      const ctx = createLayoutBuilder()

      new SliderBlockProcessor(
        ctx.builder,
        'https://s',
        OFFERS_PAGE_CONTEXT
      ).process({
        appName: 'Slider',
        height: 300,
        preload: false,
        banners: [
          {
            name: 'b',
            mediaType,
            desktopImage: { url: '/d.png' },
            mobileImage: { url: '/m.png' },
            desktopVideo: { url: '/d.mp4' },
            mobileVideo: { url: '/m.mp4' },
            link: '/x',
            ...VIGENTE,
          },
        ],
      } as any)

      const ids = generatedIds(ctx).filter((id) => !THEME_IDS.includes(id))

      expect(ids.length).toBeGreaterThan(0)
      ids.forEach((id) => expect(afterHash(id)).toMatch(/^ofertas-/))
      expect(ctx.added.every((a) => a.parent === 'store.custom#ofertas')).toBe(
        true
      )
    }
  )

  it('MultipleImageSelectorProcessor con ofertas no agrega los extras de la home ni la clase de solo desktop', () => {
    const ctx = createLayoutBuilder()

    new MultipleImageSelectorProcessor(
      ctx.builder,
      'https://s',
      OFFERS_PAGE_CONTEXT
    ).process({
      appName: 'MultipleImageSelector',
      imageSelectors: [
        {
          title: 'Rubros',
          ...VIGENTE,
          itemsPerPageDesktop: 6,
          itemsPerPageTablet: 4,
          itemsPerPageMobile: 3,
          images: [imageItem(1)],
        },
      ],
    } as any)

    const names = ctx.added.map((a) => a.name)

    expect(names).not.toContain('flex-layout.row#ofertas-strip')
    expect(names).not.toContain('category-grid#home')
    expect(names).toEqual([
      'flex-layout.row#ofertas-image-selector-title-1',
      'flex-layout.row#ofertas-image-selector-slider-1',
    ])
    expect(
      ctx.blocks['flex-layout.row#ofertas-image-selector-title-1'].props
    ).toBeUndefined()
    expect(
      ctx.blocks['flex-layout.row#ofertas-image-selector-slider-1'].props
    ).toBeUndefined()
    generatedIds(ctx).forEach((id) =>
      expect(afterHash(id)).toMatch(/^ofertas-/)
    )
  })

  it('ImagePuzzleBlockProcessor con ofertas genera image-puzzle#ofertas-image-puzzle-1', () => {
    const ctx = createLayoutBuilder()

    new ImagePuzzleBlockProcessor(
      ctx.builder,
      'https://s',
      OFFERS_PAGE_CONTEXT
    ).process(
      {
        appName: 'ImagePuzzle',
        id: '1',
        layout: [[1]],
        enableMirroring: false,
        enableRotation: false,
        ...VIGENTE,
        images: [imageItem(1)],
      } as any,
      0
    )

    expect(ctx.added).toEqual([
      {
        parent: 'store.custom#ofertas',
        name: 'image-puzzle#ofertas-image-puzzle-1',
      },
    ])
    expect(ctx.blocks['image-puzzle#ofertas-image-puzzle-1']).toBeDefined()
  })

  it('la factory pasa el contexto a los procesadores y por defecto usa la home', () => {
    const offers = createLayoutBuilder()
    const home = createLayoutBuilder()
    const puzzle = {
      appName: 'ImagePuzzle',
      id: '1',
      layout: [[1]],
      enableMirroring: false,
      enableRotation: false,
      ...VIGENTE,
      images: [imageItem(1)],
    }

    new BlockProcessorFactory(offers.builder, '', OFFERS_PAGE_CONTEXT)
      .getProcessor('ImagePuzzle')!
      .process(puzzle, 0)
    new BlockProcessorFactory(home.builder, '')
      .getProcessor('ImagePuzzle')!
      .process(puzzle, 0)

    expect(offers.added[0]).toEqual({
      parent: 'store.custom#ofertas',
      name: 'image-puzzle#ofertas-image-puzzle-1',
    })
    expect(home.added[0]).toEqual({
      parent: 'store.home',
      name: 'image-puzzle#image-puzzle-1',
    })
  })
})
