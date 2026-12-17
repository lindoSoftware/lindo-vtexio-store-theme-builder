import type { BuildJsonStrategy } from './BuildJsonStrategy'
import type { OffersPageData } from '../../../typings/offerspage-response'
import type { GeneratedFile } from '../../commands/BuildJsonCommand'
import { VtexLayoutBuilder } from '../layout/VtexLayoutBuilder'
import { BlockProcessorFactory } from '../layout/home-page/BlockProcessorFactory'
import { OFFERS_PAGE_CONTEXT } from '../layout/home-page/PageContext'
import env from '../../../env'

export const OFFERS_PAGE_ROUTE = '/ofertas'

export class OffersPageBuildJsonStrategy
  implements BuildJsonStrategy<OffersPageData>
{
  public readonly section = 'offers-page' as const

  constructor(private strapiURL: string) {}

  public async build(data: OffersPageData): Promise<GeneratedFile[]> {
    const content = data.offersPage?.content

    // Sin página en Strapi (o sin secciones) no hay nada para escribir: se evita
    // incluso el routes.json para no generar un commit sin cambios.
    if (!content?.length) {
      console.warn('No offers page content to build. Skipping deploy.')

      return []
    }

    const { pageKey } = OFFERS_PAGE_CONTEXT
    const layoutBuilder = new VtexLayoutBuilder()
    const processorFactory = new BlockProcessorFactory(
      layoutBuilder,
      this.strapiURL,
      OFFERS_PAGE_CONTEXT
    )

    layoutBuilder.initializePage(pageKey)

    content.forEach((section, index) => {
      const processor = processorFactory.getProcessor(section.appName)

      if (processor) {
        processor.process(section, index)
      } else {
        console.warn(`No processor found for appName: ${section.appName}`)
      }
    })

    const layout = layoutBuilder.build()

    return [
      {
        path: env.OFFERS_PAGE_PATH,
        filename: 'ofertas.jsonc',
        content: JSON.stringify(layout, null, 2),
      },
      {
        path: 'store',
        filename: 'routes.json',
        content: JSON.stringify(
          { [pageKey]: { path: OFFERS_PAGE_ROUTE } },
          null,
          2
        ),
      },
    ]
  }
}
