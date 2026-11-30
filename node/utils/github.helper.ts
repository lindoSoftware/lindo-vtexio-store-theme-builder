import ENV from '../env'
import { SettingsHelper } from './SettingsHelper'

/**
 * Inicializa el cliente de GitHub con el token, el branch y el repo configurados en los
 * app settings. Lanza si falta el token o el branch; el repo es opcional (vacío o solo
 * espacios = `lindo-vtexio-store-theme`).
 */
export async function initGitHubClient(ctx: Context): Promise<void> {
  const settings = new SettingsHelper(ctx)

  const token = await settings.getRequiredSetting('githubToken')
  const branch = await settings.getRequiredSetting('githubBranchName')

  // El admin guarda '' al vaciar el campo: vacío o solo espacios = default.
  const configured = (await settings.getSetting('githubRepository'))?.trim()
  const repository =
    configured !== undefined && configured !== ''
      ? configured
      : ENV.DEFAULT_GIT_REPOSITORY

  await ctx.clients.github.init(token, branch, repository)
}
