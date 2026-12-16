import { CommitJsonCommand } from '../CommitJsonCommand'
import type { GeneratedFile } from '../BuildJsonCommand'
import type { CustomPagesData } from '../../../typings/custompage-response'
import {
  buildGithubCtx,
  commits,
  committedRoutes,
  jsonFile,
  routesCommit,
} from '../../../__tests__/helpers/github-context'

const ROUTES_FILE_PATH = 'store/routes.json'

/** routes.json tal como quedó en el repo antes de este deploy. */
const publishedRoutes = {
  'store.custom#sucursales': { path: '/sucursales' },
  'store.custom#faq': { path: '/faq' },
}

/** routes.json generado por el build para la página renombrada. */
const generatedRoutes = {
  'store.custom#sucursalesnu': { path: '/sucursales' },
}

const routesFile: GeneratedFile = {
  path: 'store',
  filename: 'routes.json',
  content: JSON.stringify(generatedRoutes),
}

const pageFile: GeneratedFile = {
  path: 'store/blocks/pages/custom/sucursales',
  filename: 'sucursalesnu.jsonc',
  content: '{}',
}

const emptyData = { customPages: [] } as CustomPagesData

const OLD_PAGE_FILE = 'store/blocks/pages/custom/sucursales/sucursales.jsonc'

/** Plan de baja de la página renombrada. */
const removal = {
  routeKeys: ['store.custom#sucursales'],
  filePaths: [OLD_PAGE_FILE],
}

function commit(
  ctx: Context,
  files: GeneratedFile[],
  plan = { routeKeys: [] as string[], filePaths: [] as string[] }
) {
  return new CommitJsonCommand(
    'custom-page',
    emptyData,
    ctx,
    files,
    plan
  ).execute()
}

describe('CommitJsonCommand · routes.json', () => {
  it('mergea las rutas generadas y da de baja las viejas', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [pageFile, routesFile], removal)

    expect(committedRoutes(github)).toEqual({
      'store.custom#faq': { path: '/faq' },
      'store.custom#sucursalesnu': { path: '/sucursales' },
    })
  })

  it('conserva la ruta de ofertas al publicar una página custom', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile({
        ...publishedRoutes,
        'store.custom#ofertas': { path: '/ofertas' },
      }),
    })

    await commit(ctx, [pageFile, routesFile])

    expect(committedRoutes(github)).toEqual({
      ...publishedRoutes,
      'store.custom#ofertas': { path: '/ofertas' },
      'store.custom#sucursalesnu': { path: '/sucursales' },
    })
  })

  it('escribe solo las rutas generadas si routes.json todavía no existe', async () => {
    const { ctx, github } = buildGithubCtx()

    await commit(ctx, [pageFile, routesFile], removal)

    expect(committedRoutes(github)).toEqual(generatedRoutes)
  })

  it('nunca da de baja una ruta que se acaba de generar', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [routesFile], {
      routeKeys: ['store.custom#sucursalesnu'],
      filePaths: [],
    })

    // Object.keys en vez de toHaveProperty: jest interpreta los puntos de la
    // key como un path anidado.
    expect(Object.keys(committedRoutes(github))).toContain(
      'store.custom#sucursalesnu'
    )
  })

  it('escribe routes.json una sola vez por deploy', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [pageFile, routesFile], removal)

    expect(commits(github)).toHaveLength(1)
  })

  it('borra el .jsonc viejo en el MISMO commit que routes.json', async () => {
    // El commit del borrado por separado deja el repo con routes.json apuntando
    // a un bloque inexistente, y el build del theme corre sobre ese estado.
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [pageFile, routesFile], removal)

    expect(routesCommit(github).deletions).toEqual([OLD_PAGE_FILE])
    expect(github.deleteFile).not.toHaveBeenCalled()
  })

  it('no borra archivos si no hay nada dado de baja', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [pageFile, routesFile])

    expect(routesCommit(github).deletions).toEqual([])
  })

  it('limpia la ruta vieja aunque el build no haya generado archivos', async () => {
    // Caso: la página se eliminó del CMS, no hay nada nuevo para publicar.
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [], removal)

    expect(committedRoutes(github)).toEqual({
      'store.custom#faq': { path: '/faq' },
    })
  })

  it('no toca GitHub si no hay archivos ni rutas para dar de baja', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [])

    expect(github.init).not.toHaveBeenCalled()
    expect(github.createOrUpdateFile).not.toHaveBeenCalled()
    expect(github.commitFiles).not.toHaveBeenCalled()
  })
})

const PAGE_PATH = 'store/blocks/pages/custom/sucursales/sucursalesnu.jsonc'

/** Respuesta de GitHub cuando la rama avanzó entre la lectura y el update. */
const notFastForward = {
  status: 422,
  data: { error: { status: 422, message: 'Update is not a fast forward' } },
}

const committed = { status: 200, data: { action: 'committed' } }

describe('CommitJsonCommand · un commit por publicación', () => {
  it('commitea la página y routes.json en un solo commit', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [pageFile, routesFile], removal)

    expect(commits(github)).toHaveLength(1)

    const [only] = commits(github)

    expect(only.upserts.map((file) => file.path)).toEqual(
      expect.arrayContaining([PAGE_PATH, ROUTES_FILE_PATH])
    )
    expect(only.deletions).toEqual([OLD_PAGE_FILE])
    expect(github.createOrUpdateFile).not.toHaveBeenCalled()
  })

  it('commitea solo los archivos si no hay routes.json ni bajas', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [pageFile])

    expect(commits(github)).toHaveLength(1)
    expect(commits(github)[0].upserts.map((file) => file.path)).toEqual([
      PAGE_PATH,
    ])
    expect(github.getFileContent).not.toHaveBeenCalledWith(ROUTES_FILE_PATH)
    expect(github.createOrUpdateFile).not.toHaveBeenCalled()
  })

  it('reintenta si la rama avanzó, con el routes.json releído', async () => {
    const { ctx, github } = buildGithubCtx()

    github.getFileContent
      .mockResolvedValueOnce(jsonFile(publishedRoutes))
      .mockResolvedValueOnce(
        jsonFile({
          ...publishedRoutes,
          'store.custom#faq2': { path: '/faq2' },
        })
      )
    github.commitFiles
      .mockResolvedValueOnce(notFastForward)
      .mockResolvedValueOnce(committed)

    await commit(ctx, [pageFile, routesFile])

    expect(github.commitFiles).toHaveBeenCalledTimes(2)

    const routes = JSON.parse(
      commits(github)[1].upserts.find((file) => file.path === ROUTES_FILE_PATH)!
        .content
    )

    expect(Object.keys(routes)).toEqual(
      expect.arrayContaining(['store.custom#faq2', 'store.custom#sucursalesnu'])
    )
  })

  it('lee routes.json del mismo commit sobre el que commitea', async () => {
    // Si routes.json se leyera por nombre de rama, otra publicación podría
    // mover la rama entre la lectura y el commit, y sus rutas se perderían
    // sin que GitHub rechace nada.
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    github.getHeadSha
      .mockResolvedValueOnce('sha-1')
      .mockResolvedValueOnce('sha-2')
    github.commitFiles
      .mockResolvedValueOnce(notFastForward)
      .mockResolvedValueOnce(committed)

    await commit(ctx, [pageFile, routesFile])

    expect(github.getFileContent.mock.calls).toEqual([
      [ROUTES_FILE_PATH, 'sha-1'],
      [ROUTES_FILE_PATH, 'sha-2'],
    ])
    expect(github.commitFiles.mock.calls.map((call) => call[2])).toEqual([
      'sha-1',
      'sha-2',
    ])
  })

  it('se rinde después de 3 intentos', async () => {
    const { ctx, github } = buildGithubCtx()

    github.commitFiles.mockResolvedValue(notFastForward)

    await expect(commit(ctx, [pageFile, routesFile])).rejects.toBeDefined()
    expect(github.commitFiles).toHaveBeenCalledTimes(3)
  })

  it('no reintenta otros errores', async () => {
    const { ctx, github } = buildGithubCtx()

    github.commitFiles.mockResolvedValue({
      status: 500,
      data: { error: { status: 500, message: 'boom' } },
    })

    await expect(commit(ctx, [pageFile])).rejects.toBeDefined()
    expect(github.commitFiles).toHaveBeenCalledTimes(1)
  })

  it('no commitea si nada cambió', async () => {
    const { ctx, github } = buildGithubCtx()

    github.commitFiles.mockResolvedValue({
      status: 200,
      data: { action: 'skipped', reason: 'No changes detected' },
    })

    await commit(ctx, [pageFile])

    expect(github.commitFiles).toHaveBeenCalledTimes(1)
  })

  it('nombra el commit con la sección', async () => {
    const { ctx, github } = buildGithubCtx()

    await commit(ctx, [pageFile])

    expect(commits(github)[0].message).toBe('Automated update custom-page')
  })

  it('suma al mensaje las páginas dadas de baja', async () => {
    const { ctx, github } = buildGithubCtx({
      [ROUTES_FILE_PATH]: jsonFile(publishedRoutes),
    })

    await commit(ctx, [pageFile, routesFile], removal)

    expect(commits(github)[0].message).toBe(
      'Automated update custom-page and remove 1 stale custom page(s)'
    )
  })
})
