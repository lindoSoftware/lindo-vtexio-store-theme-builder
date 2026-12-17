import { StrapiContentClient } from '../strapi'

const ctx = {
  account: 'acc',
  workspace: 'ws',
  authToken: 'token',
  userAgent: 'test',
  region: 'aws-us-east-1',
  production: false,
  requestId: 'req',
  operationId: 'op',
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
} as any

const MISSING_FIELD = {
  message:
    'Cannot query field "offersPage" on type "Query". Did you mean "homePage"?',
}

function makeClient(post: jest.Mock) {
  const client = new StrapiContentClient('http://strapi.test', ctx)

  ;(client as any).http = { post }

  return client
}

// Lo que @vtex/api lanza ante un 400: el error de axios con `response`.
function httpError(status: number, data: unknown) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data },
  })
}

describe('StrapiContentClient.getOffersPageContent', () => {
  it('devuelve los datos cuando Strapi tiene offersPage', async () => {
    const data = { offersPage: { content: [] } }
    const client = makeClient(jest.fn().mockResolvedValue({ data }))

    expect(await client.getOffersPageContent()).toEqual(data)
  })

  it('devuelve offersPage null si el 400 trae "Cannot query field offersPage"', async () => {
    const client = makeClient(
      jest.fn().mockRejectedValue(httpError(400, { errors: [MISSING_FIELD] }))
    )

    expect(await client.getOffersPageContent()).toEqual({
      offersPage: null,
    })
  })

  it('devuelve offersPage null si el 200 trae errors con ese mensaje', async () => {
    const client = makeClient(
      jest.fn().mockResolvedValue({ errors: [MISSING_FIELD] })
    )

    expect(await client.getOffersPageContent()).toEqual({
      offersPage: null,
    })
  })

  it('lanza ante un 400 con otro error', async () => {
    const client = makeClient(
      jest
        .fn()
        .mockRejectedValue(
          httpError(400, { errors: [{ message: 'Syntax Error' }] })
        )
    )

    await expect(client.getOffersPageContent()).rejects.toThrow(
      /Error executing Strapi GraphQL query/
    )
  })

  it('lanza ante un 200 con errors de otro campo', async () => {
    const client = makeClient(
      jest.fn().mockResolvedValue({
        errors: [{ message: 'Cannot query field "homePage" on type "Query".' }],
      })
    )

    await expect(client.getOffersPageContent()).rejects.toThrow(
      /Error executing Strapi GraphQL query/
    )
  })

  it('lanza ante un error de red o un 500', async () => {
    const client = makeClient(
      jest.fn().mockRejectedValue(httpError(500, 'boom'))
    )

    await expect(client.getOffersPageContent()).rejects.toThrow(
      /Error executing Strapi GraphQL query/
    )
  })

  it('no tolera el campo faltante en las otras queries', async () => {
    const client = makeClient(
      jest.fn().mockResolvedValue({ errors: [MISSING_FIELD] })
    )

    await expect(client.getHomePageContent()).rejects.toThrow(
      /Error executing Strapi GraphQL query/
    )
  })
})
