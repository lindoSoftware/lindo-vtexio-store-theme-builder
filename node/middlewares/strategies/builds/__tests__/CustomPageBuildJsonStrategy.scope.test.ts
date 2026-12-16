import { CustomPageBuildJsonStrategy } from '../CustomPageBuildJsonStrategy'
import type { CustomPagesData } from '../../../../typings/custompage-response'

describe('CustomPageBuildJsonStrategy: clases de alcance', () => {
  it('pone page-<slug> en toda la página y page-<slug>-<n> en cada sección', async () => {
    const data = {
      customPages: [
        {
          slug: 'sobre-nosotros',
          path: 'sobre-nosotros',
          title: 'Sobre nosotros',
          subtitle: null,
          content: [
            { appName: 'RichText', text: 'Intro ![](a.jpg)' },
            { appName: 'RichText', text: '## Testimonios ![](b.jpg)' },
          ],
        },
      ],
    } as unknown as CustomPagesData

    const files = await new CustomPageBuildJsonStrategy('').build(data)
    const page = files.find((f) => f.filename === 'sobre-nosotros.jsonc')
    const layout = JSON.parse(page!.content)

    expect(layout['rich-text#title-sobre-nosotros'].props.blockClass).toEqual([
      'custom-page-title',
      'page-sobre-nosotros',
    ])
    expect(layout['rich-text#sobre-nosotros-0'].props.blockClass).toEqual([
      'custom-page-content',
      'page-sobre-nosotros',
      'page-sobre-nosotros-0',
    ])
    expect(layout['rich-text#sobre-nosotros-1'].props.blockClass).toEqual([
      'custom-page-content',
      'page-sobre-nosotros',
      'page-sobre-nosotros-1',
    ])
    // Las filas sin blockClass propio quedan como estaban.
    expect(layout['flex-layout.row#title-sobre-nosotros'].props).toBeUndefined()
  })
})

describe('CustomPageBuildJsonStrategy: slugs reservados', () => {
  it('descarta una página con slug ofertas y publica las demás', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const page = (slug: string) => ({
      slug,
      path: slug,
      title: slug,
      subtitle: null,
      content: [],
    })

    const data = {
      customPages: [page('ofertas'), page('Ofertas'), page('faq')],
    } as unknown as CustomPagesData

    const files = await new CustomPageBuildJsonStrategy('').build(data)

    expect(
      files.map((f) => f.filename).sort((a, b) => a.localeCompare(b))
    ).toEqual(['faq.jsonc', 'routes.json'])
    const routes = JSON.parse(
      files.find((f) => f.filename === 'routes.json')!.content
    )

    expect(Object.keys(routes)).toEqual(['store.custom#faq'])
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
