import { ReconcileContentService } from '../ReconcileContentService'
import type { StrapiConfig } from '../StrapiConfigService'

// El prefijo `mock` no es cosmético: jest hoistea `jest.mock` por encima de
// estas declaraciones, y solo deja que la factory referencie variables externas
// cuyo nombre empiece así. Sin el prefijo el test explota con un ReferenceError.
const mockGetData = jest.fn()
const mockBuild = jest.fn()

jest.mock('../../middlewares/strategies/cms/SectionStrategyFactory', () => ({
  SectionStrategyFactory: {
    create: (section: string) => ({
      getData: (...args: unknown[]) => mockGetData(section, ...args),
    }),
  },
}))

jest.mock(
  '../../middlewares/strategies/builds/BuildJsonStrategyFactory',
  () => ({
    BuildJsonStrategyFactory: {
      create: (section: string) => ({
        build: (data: unknown) => mockBuild(section, data),
      }),
    },
  })
)

const strapi: StrapiConfig = { url: 'https://strapi.test', token: 'tok' }
const ctx = {} as Context

beforeEach(() => {
  mockGetData.mockReset()
  mockBuild.mockReset()
  mockGetData.mockImplementation(async (section: string) => ({ section }))
  mockBuild.mockImplementation(async (section: string) => [
    { path: `store/${section}`, filename: `${section}.jsonc`, content: '{}' },
  ])
})

describe('ReconcileContentService.build', () => {
  it('lee las cuatro secciones y junta todos los archivos', async () => {
    const files = await ReconcileContentService.build(ctx, strapi)

    expect(mockGetData.mock.calls.map(([section]) => section)).toEqual([
      'navbar',
      'home-page',
      'custom-page',
      'offers-page',
    ])

    expect(files.map((file) => file.filename)).toEqual([
      'navbar.jsonc',
      'home-page.jsonc',
      'custom-page.jsonc',
      'offers-page.jsonc',
    ])
  })

  it('une los routes.json de todas las secciones en uno solo', async () => {
    const routes = (content: Record<string, unknown>) => ({
      path: 'store',
      filename: 'routes.json',
      content: JSON.stringify(content),
    })

    mockBuild.mockImplementation(async (section: string) => {
      if (section === 'custom-page') {
        return [routes({ 'store.custom#faq': { path: '/faq' } })]
      }

      if (section === 'offers-page') {
        return [routes({ 'store.custom#ofertas': { path: '/ofertas' } })]
      }

      return []
    })

    const files = await ReconcileContentService.build(ctx, strapi)
    const routesFiles = files.filter((file) => file.filename === 'routes.json')

    expect(routesFiles).toHaveLength(1)
    expect(JSON.parse(routesFiles[0].content)).toEqual({
      'store.custom#faq': { path: '/faq' },
      'store.custom#ofertas': { path: '/ofertas' },
    })
  })

  it('sin ofertas deja el routes.json de las custom pages tal cual', async () => {
    const content = JSON.stringify({ 'store.custom#faq': { path: '/faq' } })

    mockBuild.mockImplementation(async (section: string) =>
      section === 'custom-page'
        ? [{ path: 'store', filename: 'routes.json', content }]
        : []
    )

    const files = await ReconcileContentService.build(ctx, strapi)

    expect(files).toEqual([{ path: 'store', filename: 'routes.json', content }])
  })

  it('pide las custom pages sin filtros, para traerlas todas', async () => {
    await ReconcileContentService.build(ctx, strapi)

    const call = mockGetData.mock.calls.find(
      ([section]) => section === 'custom-page'
    )

    // El segundo argumento de getData son las `variables` de la query: en
    // undefined, el $filters queda nulo. Que Strapi devuelva todas las
    // páginas depende además de la paginación explícita de CUSTOM_PAGE_QUERY
    // (ver queries.test.ts); sin ella, omitir `variables` no alcanzaría.
    expect(call?.[2]).toBeUndefined()
  })

  it('propaga el error si una sección falla y no devuelve nada parcial', async () => {
    mockGetData.mockImplementation(async (section: string) => {
      if (section === 'home-page') throw new Error('Strapi caído')

      return { section }
    })

    await expect(ReconcileContentService.build(ctx, strapi)).rejects.toThrow(
      'Strapi caído'
    )
  })
})
