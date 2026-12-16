import type { BlockBuilder, LayoutBuilder } from '../../../../typings/builder'
import type { PageContext } from './PageContext'
import { HOME_PAGE_CONTEXT } from './PageContext'

export abstract class BlockProcessor<T> {
  constructor(
    protected layoutBuilder: LayoutBuilder,
    protected strapiURL: string,
    protected page: PageContext = HOME_PAGE_CONTEXT
  ) {}

  abstract process(section: T, index: number): void

  protected addToPage(blockName: string): void {
    this.layoutBuilder.addBlock(this.page.pageKey, blockName)
  }

  // Antepone el prefijo de la página al nombre, después del '#': 'flex-layout.row#cluster-1' ->
  // 'flex-layout.row#ofertas-cluster-1'. Solo para ids que genera el Builder; los que define el
  // theme a mano y los procesadores solo referencian no se prefijan.
  protected id(name: string): string {
    const hash = name.indexOf('#')

    if (hash === -1) return name

    return `${name.slice(0, hash + 1)}${this.page.idPrefix}${name.slice(
      hash + 1
    )}`
  }

  protected createBlock(blockName: string, config: BlockBuilder): void {
    this.layoutBuilder.setBlockConfig(blockName, config)
  }
}
