import { Command } from '../../typings/command'
import type { SectionDataMap } from '../../typings/sections-map'
import { initGitHubClient } from '../../utils/github.helper'
import { normalizeRepoPath } from '../../utils/normalizeRepoPath'
import env from '../../env'
import type { GitHubUpsert } from '../../clients/github'
import type { CustomPageRemoval } from '../../services/CustomPageRemovalService'
import type { GeneratedFile } from './BuildJsonCommand'

const ROUTES_FILENAME = 'routes.json'

const NOTHING_TO_REMOVE: CustomPageRemoval = { routeKeys: [], filePaths: [] }

/**
 * Intentos de commit si la rama avanza entre la lectura y el update del ref
 * (otra publicación casi al mismo tiempo).
 */
const MAX_COMMIT_ATTEMPTS = 3

/** Status con el que GitHub rechaza un update del ref que no es fast-forward. */
const NOT_FAST_FORWARD = 422

export class CommitJsonCommand<
  TSection extends keyof SectionDataMap = keyof SectionDataMap
> extends Command<TSection> {
  private readonly ctx: Context
  private readonly files: GeneratedFile[]
  private readonly removal: CustomPageRemoval

  constructor(
    section: TSection,
    data: SectionDataMap[TSection],
    ctx: Context,
    files: GeneratedFile[],
    removal: CustomPageRemoval = NOTHING_TO_REMOVE
  ) {
    super(section, data)
    this.ctx = ctx
    this.files = files
    this.removal = removal
  }

  /** Si hay algo para dar de baja del theme. */
  private get hasRemovals(): boolean {
    return Boolean(
      this.removal.routeKeys.length || this.removal.filePaths.length
    )
  }

  /**
   * Ejecuta el comando principal: toda la publicación va en un solo commit.
   *
   * Cada commit en `staging` dispara un release del theme, así que uno por
   * publicación es lo que deja que el CI arranque enseguida, sin esperar a que
   * termine una ráfaga de commits.
   */
  public async execute(): Promise<void> {
    try {
      // Sin archivos generados ni rutas para dar de baja no hay nada que hacer:
      // se evita incluso pedir el token de GitHub.
      if (!this.files.length && !this.hasRemovals) {
        this.ctx.vtex.logger.info({
          message:
            '[CommitJsonCommand] Nothing to commit. Skipping GitHub sync.',
        })

        return
      }

      await initGitHubClient(this.ctx)

      const routesFile = this.files.find(
        (file) => file.filename === ROUTES_FILENAME
      )

      const pageUpserts: GitHubUpsert[] = this.files
        .filter((file) => file !== routesFile)
        .map((file) => ({
          path: normalizeRepoPath(`${file.path}/${file.filename}`),
          content: file.content,
        }))

      const writesRoutes = Boolean(routesFile) || this.hasRemovals

      for (let attempt = 1; ; attempt++) {
        // routes.json se lee del mismo commit sobre el que se commitea, y se
        // vuelve a armar en cada intento: si la rama avanzó, el update del ref
        // da 422 y el merge parte de lo que dejó la otra publicación.
        // eslint-disable-next-line no-await-in-loop
        const parentSha = await this.ctx.clients.github.getHeadSha()

        const routesUpsert = writesRoutes
          ? // eslint-disable-next-line no-await-in-loop
            await this.buildRoutesUpsert(routesFile?.content ?? '{}', parentSha)
          : undefined

        const upserts = routesUpsert
          ? [...pageUpserts, routesUpsert]
          : pageUpserts

        // eslint-disable-next-line no-await-in-loop
        const res = await this.ctx.clients.github.commitFiles(
          { upserts, deletions: this.removal.filePaths },
          this.commitMessage(),
          parentSha
        )

        if (!res?.data?.error) {
          this.ctx.vtex.logger.info({
            message: `[CommitJsonCommand] ${upserts.length} file(s) ${res.data.action} (status: ${res.status})`,
          })

          return
        }

        if (res.status !== NOT_FAST_FORWARD || attempt >= MAX_COMMIT_ATTEMPTS) {
          throw res.data.error
        }

        this.ctx.vtex.logger.warn({
          message: `[CommitJsonCommand] Branch moved during commit, retrying (${attempt}/${MAX_COMMIT_ATTEMPTS})`,
        })
      }
    } catch (error: any) {
      this.ctx.vtex.logger.error({
        message: '[CommitJsonCommand] Failed to commit files.',
        error: error.message,
        stack: error.stack,
      })
      throw error
    }
  }

  /**
   * Arma routes.json —merge de lo que hay en el repo con las rutas recién
   * generadas, menos las que hayan quedado viejas— para el mismo commit que
   * borra los `.jsonc` de las páginas dadas de baja.
   *
   * Que sea un solo commit es lo que evita que el repo pase por un estado con
   * `routes.json` apuntando a un bloque ya borrado: el theme buildea ese commit
   * intermedio y falla.
   *
   * Las rutas generadas se mergean SIEMPRE por encima de lo leído del repo. Es
   * lo que hace que una lectura desactualizada de GitHub no pueda borrar lo que
   * se acaba de publicar, y por eso este es el único lugar del deploy que
   * escribe el archivo.
   */
  private async buildRoutesUpsert(
    newContent: string,
    ref: string
  ): Promise<GitHubUpsert> {
    const filePath = env.ROUTES_FILE_PATH

    const existingContent = await this.ctx.clients.github.getFileContent(
      filePath,
      ref
    )

    const newRoutes = JSON.parse(newContent)

    const existingRoutes =
      existingContent.exists && existingContent.content
        ? JSON.parse(existingContent.content)
        : {}

    // Merge: las nuevas rutas sobrescriben las existentes si hay conflicto
    const mergedRoutes: Record<string, any> = {
      ...existingRoutes,
      ...newRoutes,
    }

    for (const key of this.removal.routeKeys) {
      // Una ruta que se acaba de generar nunca se da de baja, por más que
      // venga en la lista: sería borrar la página recién publicada.
      if (key in newRoutes) continue

      delete mergedRoutes[key]
    }

    this.ctx.vtex.logger.info({
      message: `[CommitJsonCommand] routes.json - Existing: ${
        Object.keys(existingRoutes).length
      }, New: ${Object.keys(newRoutes).length}, Removed routes: ${
        this.removal.routeKeys.length
      }, Deleted files: ${this.removal.filePaths.length}, Final: ${
        Object.keys(mergedRoutes).length
      }`,
    })

    return { path: filePath, content: JSON.stringify(mergedRoutes, null, 2) }
  }

  private commitMessage(): string {
    const message = `Automated update ${this.section}`

    if (!this.removal.filePaths.length) {
      return message
    }

    return `${message} and remove ${this.removal.filePaths.length} stale custom page(s)`
  }
}
