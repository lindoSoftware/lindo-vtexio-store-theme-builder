import type { GeneratedFile } from '../middlewares/commands/BuildJsonCommand'
import { BuildJsonStrategyFactory } from '../middlewares/strategies/builds/BuildJsonStrategyFactory'
import { SectionStrategyFactory } from '../middlewares/strategies/cms/SectionStrategyFactory'
import type { SectionDataMap } from '../typings/sections-map'
import env from '../env'
import { normalizeRepoPath } from '../utils/normalizeRepoPath'
import type { StrapiConfig } from './StrapiConfigService'

type Section = keyof SectionDataMap

const ROUTES_PATH = normalizeRepoPath(env.ROUTES_FILE_PATH)

/** Las cuatro secciones que el CMS publica. */
const SECTIONS: Section[] = [
  'navbar',
  'home-page',
  'custom-page',
  'offers-page',
]

/**
 * Lee el CMS entero y arma todos los archivos del theme, reusando las mismas
 * estrategias que usa el deploy incremental.
 */
export class ReconcileContentService {
  public static async build(
    ctx: Context,
    strapi: StrapiConfig
  ): Promise<GeneratedFile[]> {
    // En paralelo: son cuatro queries independientes. Si una falla, `Promise.all`
    // rechaza y el reconcile entero se aborta sin commitear nada.
    const perSection = await Promise.all(
      SECTIONS.map(async (section) => this.buildSection(ctx, section, strapi))
    )

    return this.mergeRoutes(perSection.flat())
  }

  /**
   * Las secciones que publican rutas (custom pages, ofertas) emiten cada una
   * su `routes.json`. Se unen por clave en un único archivo, en la posición
   * del primero, para que el plan vea un solo archivo con todas las rutas.
   */
  private static mergeRoutes(files: GeneratedFile[]): GeneratedFile[] {
    const isRoutes = (file: GeneratedFile) =>
      normalizeRepoPath(`${file.path}/${file.filename}`) === ROUTES_PATH

    const routesFiles = files.filter(isRoutes)

    if (routesFiles.length < 2) return files

    const merged = Object.assign(
      {},
      ...routesFiles.map((file) => JSON.parse(file.content))
    )

    const mergedFile = {
      ...routesFiles[0],
      content: JSON.stringify(merged, null, 2),
    }

    return files.flatMap((file) => {
      if (!isRoutes(file)) return [file]

      return file === routesFiles[0] ? [mergedFile] : []
    })
  }

  private static async buildSection<TSection extends Section>(
    ctx: Context,
    section: TSection,
    strapi: StrapiConfig
  ): Promise<GeneratedFile[]> {
    // `undefined` como variables es deliberado: el $filters de CUSTOM_PAGE_QUERY
    // queda nulo, así que no filtra por slug. Lo que garantiza que vuelvan
    // *todas* las páginas —y no como máximo 10, el default de Strapi— es que
    // la query trae su propia paginación explícita sin límite práctico. Sin
    // eso, omitir `variables` no alcanzaría. Las otras dos secciones ignoran
    // este segundo argumento.
    const data = await SectionStrategyFactory.create(section).getData(
      ctx,
      undefined,
      strapi
    )

    return BuildJsonStrategyFactory.create(section, strapi.url).build(data)
  }
}
