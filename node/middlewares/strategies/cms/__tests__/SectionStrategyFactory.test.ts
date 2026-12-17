import { SectionStrategyFactory } from '../SectionStrategyFactory'
import { OffersPageStrategy } from '../OffersPageStrategy'

describe('SectionStrategyFactory', () => {
  it('devuelve OffersPageStrategy para offers-page', () => {
    expect(SectionStrategyFactory.create('offers-page')).toBeInstanceOf(
      OffersPageStrategy
    )
  })
})
