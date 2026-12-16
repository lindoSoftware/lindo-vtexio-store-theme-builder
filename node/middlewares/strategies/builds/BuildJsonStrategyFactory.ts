import { NavbarBuildJsonStrategy } from './NavbarBuildJsonStrategy'
import { CustomPageBuildJsonStrategy } from './CustomPageBuildJsonStrategy'
import { HomePageBuildJsonStrategy } from './HomePageBuildJsonStrategy'
import type { BuildJsonStrategy } from './BuildJsonStrategy'
import type { SectionDataMap } from '../../../typings/sections-map'

// `offers-page` todavía no tiene estrategia de build (llega con su builder):
// hasta entonces la fábrica falla explícito para esa sección.
const strategyMap: {
  [K in keyof SectionDataMap]?: new (strapiURL: string) => BuildJsonStrategy<
    SectionDataMap[K]
  >
} = {
  navbar: NavbarBuildJsonStrategy,
  'custom-page': CustomPageBuildJsonStrategy,
  'home-page': HomePageBuildJsonStrategy,
}

export class BuildJsonStrategyFactory {
  public static create<TSection extends keyof SectionDataMap>(
    section: TSection,
    strapiURL: string
  ): BuildJsonStrategy<SectionDataMap[TSection]> {
    const Strategy = strategyMap[section]

    if (!Strategy) {
      throw new Error(`No build strategy found for section: ${section}`)
    }

    return new Strategy(strapiURL) as BuildJsonStrategy<
      SectionDataMap[TSection]
    >
  }
}
