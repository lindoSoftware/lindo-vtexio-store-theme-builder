import type { Banner, SliderBlock } from '../../../../typings/homepage-response'
import { isWithinDateRange } from '../../../../utils/isWithinDateRange'
import { BlockProcessor } from './BlockProcessor'

interface ResolvedBanner {
  name: string
  kind: 'image' | 'video'
  desktop: string
  mobile: string
  link: string
}

export class SliderBlockProcessor extends BlockProcessor<SliderBlock> {
  private counter = 0

  public process(section: SliderBlock): void {
    const validBanners = section.banners
      .filter((b) => isWithinDateRange(b.beginning, b.expiration))
      .map((b) => this.resolveBanner(b))
      .filter((b): b is ResolvedBanner => b !== null)

    if (validBanners.length === 0) return

    this.counter++

    if (validBanners.some((b) => b.kind === 'video')) {
      this.processWithVideos(validBanners)

      return
    }

    this.processImagesOnly(section, validBanners)
  }

  private resolveBanner(banner: Banner): ResolvedBanner | null {
    const isVideo = banner.mediaType === 'Video'
    const first = isVideo ? banner.desktopVideo : banner.desktopImage
    const second = isVideo ? banner.mobileVideo : banner.mobileImage
    const desktop = first ?? second
    const mobile = second ?? first

    if (!desktop || !mobile) {
      console.warn(
        `[SliderBlockProcessor] Banner "${banner.name}" skipped: no ${
          isVideo ? 'video' : 'image'
        } found`
      )

      return null
    }

    return {
      name: banner.name,
      kind: isVideo ? 'video' : 'image',
      desktop: this.strapiURL + desktop.url,
      mobile: this.strapiURL + mobile.url,
      link: banner.link ?? '',
    }
  }

  private processImagesOnly(
    section: SliderBlock,
    banners: ResolvedBanner[]
  ): void {
    const bannerRow = `flex-layout.row#banner-${this.counter}`
    const imageList = `list-context.image-list#banner-${this.counter}`

    this.addToHome(bannerRow)

    this.createBlock(bannerRow, {
      blockName: bannerRow,
      children: [imageList],
    })

    this.createBlock(imageList, {
      blockName: imageList,
      children: ['slider-layout#slider'],
      props: {
        height: section.height,
        preload: section.preload,
        images: banners.map((b) => ({
          image: b.desktop,
          mobileImage: b.mobile,
          link: {
            url: b.link,
            openNewTab: false,
          },
        })),
      },
    })
  }

  private processWithVideos(banners: ResolvedBanner[]): void {
    const n = this.counter
    const bannerRow = `flex-layout.row#banner-${n}`
    const slider = `slider-layout#banner-${n}`

    this.addToHome(bannerRow)

    this.createBlock(bannerRow, {
      blockName: bannerRow,
      children: [slider],
    })

    const slides = banners.map((b, idx) => {
      const i = idx + 1

      return b.link
        ? `link#banner-${n}-${i}`
        : `flex-layout.col#banner-${n}-${i}`
    })

    this.createBlock(slider, {
      blockName: slider,
      children: slides,
      props: {
        itemsPerPage: { desktop: 1, tablet: 1, phone: 1 },
        infinite: true,
        autoplay: { timeout: 5000, stopOnHover: true },
        showNavigationArrows: 'always',
        arrowSize: 14,
        blockClass: 'carousel',
      },
    })

    banners.forEach((b, idx) => {
      const i = idx + 1
      const id = `banner-${n}-${i}`
      const desktopLayout = `responsive-layout.desktop#${id}`
      const mobileLayout = `responsive-layout.mobile#${id}`

      if (b.link) {
        const link = `link#${id}`

        this.createBlock(link, {
          blockName: link,
          children: [desktopLayout, mobileLayout],
          props: { href: b.link, blockClass: 'home-slide' },
        })
      } else {
        const col = `flex-layout.col#${id}`

        this.createBlock(col, {
          blockName: col,
          children: [desktopLayout, mobileLayout],
        })
      }

      for (const device of ['desktop', 'mobile'] as const) {
        const layout = device === 'desktop' ? desktopLayout : mobileLayout
        const media = `${b.kind}#${id}-${device}`

        this.createBlock(layout, { blockName: layout, children: [media] })
        this.createBlock(media, {
          blockName: media,
          props: this.mediaProps(b, b[device]),
        })
      }
    })
  }

  private mediaProps(banner: ResolvedBanner, src: string) {
    if (banner.kind === 'video') {
      return {
        src,
        name: banner.name,
        autoPlay: true,
        muted: true,
        loop: true,
        playsInline: true,
        controlsType: 'none',
        width: '100%',
      }
    }

    return { src, alt: banner.name, width: '100%', blockClass: 'home-slide' }
  }
}
