import type { LayoutBuilder } from '../../../../typings/builder'
import { HOMEPAGE_APPNAMES } from '../../../../utils/homepage-constants'
import type { BlockProcessor } from './BlockProcessor'
import type { PageContext } from './PageContext'
import { HOME_PAGE_CONTEXT } from './PageContext'
import { ClusterBlockProcessor } from './ClusterBlockProcessor'
import { ImagePuzzleBlockProcessor } from './ImagePuzzleBlockProcessor'
import { MultipleImageSelectorProcessor } from './MultipleImageSelectorProcessor'
import { MultipleStaticBannerProcessor } from './MultipleStaticBannerProcessor'
import { SliderBlockProcessor } from './SliderBlockProcessor'

export class BlockProcessorFactory {
  private processors: Map<string, BlockProcessor<any>>

  constructor(
    layoutBuilder: LayoutBuilder,
    strapiURL: string,
    page: PageContext = HOME_PAGE_CONTEXT
  ) {
    this.processors = new Map<string, BlockProcessor<any>>([
      [
        HOMEPAGE_APPNAMES.SLIDER,
        new SliderBlockProcessor(layoutBuilder, strapiURL, page),
      ],
      [
        HOMEPAGE_APPNAMES.CLUSTER,
        new ClusterBlockProcessor(layoutBuilder, strapiURL, page),
      ],
      [
        HOMEPAGE_APPNAMES.MULTIPLE_STATIC_BANNER,
        new MultipleStaticBannerProcessor(layoutBuilder, strapiURL, page),
      ],
      [
        HOMEPAGE_APPNAMES.MULTIPLE_IMAGE_SELECTOR,
        new MultipleImageSelectorProcessor(layoutBuilder, strapiURL, page),
      ],
      [
        HOMEPAGE_APPNAMES.IMAGE_PUZZLE,
        new ImagePuzzleBlockProcessor(layoutBuilder, strapiURL, page),
      ],
    ])
  }

  public getProcessor(appName: string): BlockProcessor<any> | undefined {
    return this.processors.get(appName)
  }
}
