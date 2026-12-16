import { SliderBlockProcessor } from '../SliderBlockProcessor'
import type {
  Banner,
  SliderBlock,
} from '../../../../../typings/homepage-response'

function createLayoutBuilder() {
  const home: string[] = []
  const blocks: Record<string, any> = {}

  return {
    home,
    blocks,
    builder: {
      addBlock: (_parent: string, name: string) => home.push(name),
      setBlockConfig: (name: string, config: any) => {
        blocks[name] = config
      },
    } as any,
  }
}

const banner = (overrides: Partial<Banner> = {}): Banner => ({
  name: 'Banner',
  mediaType: 'Imagen',
  desktopImage: { url: '/d.png' },
  mobileImage: { url: '/m.png' },
  desktopVideo: null,
  mobileVideo: null,
  link: '',
  beginning: '2026-01-01T00:00:00.000Z',
  expiration: '2076-01-01T00:00:00.000Z',
  ...overrides,
})

const section = (banners: Banner[]): SliderBlock =>
  ({ appName: 'Slider', height: 400, preload: true, banners } as SliderBlock)

function run(banners: Banner[]) {
  const ctx = createLayoutBuilder()

  new SliderBlockProcessor(ctx.builder, 'https://strapi').process(
    section(banners)
  )

  return ctx
}

describe('SliderBlockProcessor', () => {
  it('con solo imagenes mantiene la salida de siempre', () => {
    const { home, blocks } = run([
      banner({ link: '/promo' }),
      banner({ mediaType: null, link: null as any }),
    ])

    expect(home).toEqual(['flex-layout.row#banner-1'])
    expect(blocks).toEqual({
      'flex-layout.row#banner-1': {
        blockName: 'flex-layout.row#banner-1',
        children: ['list-context.image-list#banner-1'],
      },
      'list-context.image-list#banner-1': {
        blockName: 'list-context.image-list#banner-1',
        children: ['slider-layout#slider'],
        props: {
          height: 400,
          preload: true,
          images: [
            {
              image: 'https://strapi/d.png',
              mobileImage: 'https://strapi/m.png',
              link: { url: '/promo', openNewTab: false },
            },
            {
              image: 'https://strapi/d.png',
              mobileImage: 'https://strapi/m.png',
              link: { url: '', openNewTab: false },
            },
          ],
        },
      },
    })
  })

  it('usa la otra imagen si falta una', () => {
    const { blocks } = run([
      banner({ mobileImage: null }),
      banner({ desktopImage: null, mobileImage: { url: '/solo-m.png' } }),
    ])

    expect(
      blocks['list-context.image-list#banner-1'].props.images.map((i: any) => [
        i.image,
        i.mobileImage,
      ])
    ).toEqual([
      ['https://strapi/d.png', 'https://strapi/d.png'],
      ['https://strapi/solo-m.png', 'https://strapi/solo-m.png'],
    ])
  })

  it('saltea banners sin imagenes y no genera nada si no queda ninguno', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const none = banner({
      name: 'Vacio',
      desktopImage: null,
      mobileImage: null,
    })

    const a = run([none, banner()])

    expect(
      a.blocks['list-context.image-list#banner-1'].props.images
    ).toHaveLength(1)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Vacio'))

    const b = run([none])

    expect(b.home).toEqual([])
    expect(b.blocks).toEqual({})
    warn.mockRestore()
  })

  it('con videos arma slider-layout con link o columna segun el banner', () => {
    const { home, blocks } = run([
      banner({
        name: 'Con video',
        mediaType: 'Video',
        desktopVideo: { url: '/d.mp4' },
        mobileVideo: { url: '/m.mp4' },
        link: '/promo',
      }),
      banner({ name: 'Con imagen' }),
    ])

    expect(home).toEqual(['flex-layout.row#banner-1'])
    expect(blocks['flex-layout.row#banner-1']).toEqual({
      blockName: 'flex-layout.row#banner-1',
      children: ['slider-layout#banner-1'],
    })
    expect(blocks['slider-layout#banner-1']).toEqual({
      blockName: 'slider-layout#banner-1',
      children: ['link#banner-1-1', 'flex-layout.col#banner-1-2'],
      props: {
        itemsPerPage: { desktop: 1, tablet: 1, phone: 1 },
        infinite: true,
        autoplay: { timeout: 5000, stopOnHover: true },
        showNavigationArrows: 'always',
        arrowSize: 14,
        blockClass: 'carousel',
      },
    })
    expect(blocks['link#banner-1-1']).toEqual({
      blockName: 'link#banner-1-1',
      children: [
        'responsive-layout.desktop#banner-1-1',
        'responsive-layout.mobile#banner-1-1',
      ],
      props: { href: '/promo', blockClass: 'home-slide' },
    })
    expect(blocks['flex-layout.col#banner-1-2'].children).toEqual([
      'responsive-layout.desktop#banner-1-2',
      'responsive-layout.mobile#banner-1-2',
    ])
    expect(blocks['flex-layout.col#banner-1-2']).not.toHaveProperty('props')
    expect(blocks['responsive-layout.desktop#banner-1-1'].children).toEqual([
      'video#banner-1-1-desktop',
    ])
    expect(blocks['responsive-layout.mobile#banner-1-2'].children).toEqual([
      'image#banner-1-2-mobile',
    ])
    expect(blocks['video#banner-1-1-mobile'].props).toEqual({
      src: 'https://strapi/m.mp4',
      name: 'Con video',
      autoPlay: true,
      muted: true,
      loop: true,
      playsInline: true,
      controlsType: 'none',
      width: '100%',
    })
    expect(blocks['image#banner-1-2-desktop'].props).toEqual({
      src: 'https://strapi/d.png',
      alt: 'Con imagen',
      width: '100%',
      blockClass: 'home-slide',
    })
    expect(blocks).not.toHaveProperty('list-context.image-list#banner-1')
  })

  it('video solo de desktop sirve tambien para mobile; sin videos se saltea', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const { blocks } = run([
      banner({
        name: 'Solo desktop',
        mediaType: 'Video',
        desktopVideo: { url: '/d.mp4' },
      }),
      banner({ name: 'Sin videos', mediaType: 'Video' }),
      banner({ name: 'Img' }),
    ])

    expect(blocks['video#banner-1-1-mobile'].props.src).toBe(
      'https://strapi/d.mp4'
    )
    expect(blocks['slider-layout#banner-1'].children).toHaveLength(2)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Sin videos'))
    warn.mockRestore()
  })

  it('un video solo de mobile sirve tambien para desktop', () => {
    const { blocks } = run([
      banner({ mediaType: 'Video', mobileVideo: { url: '/m.mp4' } }),
    ])

    expect(blocks['video#banner-1-1-desktop'].props.src).toBe(
      'https://strapi/m.mp4'
    )
  })

  it('ignora banners fuera de fecha', () => {
    const { blocks } = run([
      banner({ expiration: '2020-01-01T00:00:00.000Z' }),
      banner({
        mediaType: 'Video',
        desktopVideo: { url: '/d.mp4' },
        beginning: '2070-01-01T00:00:00.000Z',
      }),
    ])

    expect(blocks).toEqual({})
  })
})
