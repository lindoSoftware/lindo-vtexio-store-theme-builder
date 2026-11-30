import { StrapiConfigService } from '../StrapiConfigService'
import { SettingsHelper } from '../../utils/SettingsHelper'

function mockSettings(values: Record<string, string | undefined>) {
  jest
    .spyOn(SettingsHelper.prototype, 'getRequiredSetting')
    .mockImplementation(async (key: string) => values[key] as string)
  jest
    .spyOn(SettingsHelper.prototype, 'getSetting')
    .mockImplementation(
      async (key: string) => values[key] as string | undefined
    )
}

describe('StrapiConfigService.getConfig', () => {
  afterEach(() => jest.restoreAllMocks())

  it('devuelve url y token si la url está bajo lindo.la', async () => {
    mockSettings({
      strapiURL: 'https://cms-modomarket.lindo.la',
      strapiToken: 'tok',
    })

    expect(await StrapiConfigService.getConfig({} as Context)).toEqual({
      url: 'https://cms-modomarket.lindo.la',
      token: 'tok',
    })
  })

  it('devuelve el origen normalizado, no el valor crudo', async () => {
    mockSettings({ strapiURL: '  https://CMS.lindo.la/some/path?q=1  ' })

    const config = await StrapiConfigService.getConfig({} as Context)

    expect(config.url).toBe('https://cms.lindo.la')
  })

  it('rechaza una url fuera de lindo.la', async () => {
    mockSettings({ strapiURL: 'https://evil.com' })

    await expect(StrapiConfigService.getConfig({} as Context)).rejects.toThrow(
      /strapiURL tiene que ser/
    )
  })
})
