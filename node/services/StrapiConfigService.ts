import { SettingsHelper } from '../utils/SettingsHelper'
import { validateStrapiUrl } from '../utils/strapiUrl'

export interface StrapiConfig {
  url: string
  /** Read-only API Token de Strapi. Opcional: sin él se usa el rol Public. */
  token?: string
}

export class StrapiConfigService {
  public static async getConfig(ctx: Context): Promise<StrapiConfig> {
    const settings = new SettingsHelper(ctx)

    const url = validateStrapiUrl(
      await settings.getRequiredSetting('strapiURL')
    )

    return {
      url,
      token: await settings.getSetting('strapiToken'),
    }
  }
}
