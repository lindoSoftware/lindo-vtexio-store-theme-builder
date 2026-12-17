import { NavbarBuildJsonStrategy } from './NavbarBuildJsonStrategy'
import { CustomPageBuildJsonStrategy } from './CustomPageBuildJsonStrategy'
import { HomePageBuildJsonStrategy } from './HomePageBuildJsonStrategy'
import { OffersPageBuildJsonStrategy } from './OffersPageBuildJsonStrategy'
import type { BuildJsonStrategy } from './BuildJsonStrategy'
import type { SectionDataMap } from '../../../typings/sections-map'

const strategyMap: {
  [K in keyof SectionDataMap]: new (strapiURL: string) => BuildJsonStrategy<
    SectionDataMap[K]
  >
} = {
  navbar: NavbarBuildJsonStrategy,
  'custom-page': CustomPageBuildJsonStrategy,
  'home-page': HomePageBuildJsonStrategy,
  'offers-page': OffersPageBuildJsonStrategy,
}

export class BuildJsonStrategyFactory {
  public static create<TSection extends keyof SectionDataMap>(
    section: TSection,
    strapiURL: string
  ): BuildJsonStrategy<SectionDataMap[TSection]> {
    const Strategy = strategyMap[section]

    return new Strategy(strapiURL) as BuildJsonStrategy<
      SectionDataMap[TSection]
    >
  }
}
