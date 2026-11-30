import { initGitHubClient } from '../github.helper'

function makeCtx(settings: Record<string, unknown>) {
  const init = jest.fn().mockResolvedValue(undefined)
  const ctx = {
    clients: {
      apps: { getAppSettings: jest.fn().mockResolvedValue(settings) },
      github: { init },
    },
  } as unknown as Context

  return { ctx, init }
}

const base = { githubToken: 'token', githubBranchName: 'staging' }

describe('initGitHubClient', () => {
  it('usa githubRepository de los settings', async () => {
    const { ctx, init } = makeCtx({
      ...base,
      githubRepository: 'lindo-vtexio-modomarket-theme',
    })

    await initGitHubClient(ctx)
    expect(init).toHaveBeenCalledWith(
      'token',
      'staging',
      'lindo-vtexio-modomarket-theme'
    )
  })

  it('sin githubRepository usa el repo de lindoqa', async () => {
    const { ctx, init } = makeCtx(base)

    await initGitHubClient(ctx)
    expect(init).toHaveBeenCalledWith(
      'token',
      'staging',
      'lindo-vtexio-store-theme'
    )
  })

  it.each(['', '  '])(
    'githubRepository vacío o con espacios usa el default (%j)',
    async (value) => {
      const { ctx, init } = makeCtx({ ...base, githubRepository: value })

      await initGitHubClient(ctx)
      expect(init).toHaveBeenCalledWith(
        'token',
        'staging',
        'lindo-vtexio-store-theme'
      )
    }
  )

  it('sigue exigiendo token y rama', async () => {
    const { ctx } = makeCtx({ githubToken: 'token' })

    await expect(initGitHubClient(ctx)).rejects.toThrow(
      'Missing required setting: githubBranchName'
    )
  })
})
