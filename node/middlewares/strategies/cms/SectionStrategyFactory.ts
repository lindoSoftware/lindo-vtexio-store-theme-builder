import { HomePageStrategy } from './HomePageStrategy'
import { OffersPageStrategy } from './OffersPageStrategy'
import { NavbarStrategy } from './NavbarStrategy'
import { CustomPageStrategy } from './CustomPageStrategy'
import type { SectionDataMap } from '../../../typings/sections-map'
import type { SectionStrategy } from '../../../typings/section-strategy'

const strategies = {
  navbar: NavbarStrategy,
  'custom-page': CustomPageStrategy,
  'home-page': HomePageStrategy,
  'offers-page': OffersPageStrategy,
} as const

export class SectionStrategyFactory {
  public static create<TSection extends keyof SectionDataMap>(
    section: TSection
  ): SectionStrategy<TSection> {
    const StrategyClass = strategies[section]

    if (!StrategyClass) {
      throw new Error(`No strategy found for section: ${section}`)
    }

    return new StrategyClass() as SectionStrategy<TSection>
  }
}
