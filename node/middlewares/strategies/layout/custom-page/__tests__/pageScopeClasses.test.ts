import { addScopeClasses, pageClass, sectionClass } from '../pageScopeClasses'

describe('pageScopeClasses', () => {
  it('arma la clase de la página y la de cada sección con el slug', () => {
    expect(pageClass('sobre-nosotros')).toBe('page-sobre-nosotros')
    expect(sectionClass('sobre-nosotros', 1)).toBe('page-sobre-nosotros-1')
  })

  it('suma las clases a los bloques que ya tienen blockClass, sin duplicar', () => {
    const layout: Record<string, any> = {
      'rich-text#a-0': {
        props: { text: 'x', blockClass: 'custom-page-content' },
      },
      'rich-text#a-1': {
        props: { blockClass: ['custom-page-title', 'custom-page-wide'] },
      },
      'flex-layout.row#a-2': { children: ['rich-text#a-0'] },
      'image#a-3': { props: { src: 'y' } },
    }

    addScopeClasses(
      layout,
      ['rich-text#a-0', 'rich-text#a-1', 'flex-layout.row#a-2', 'image#a-3'],
      ['page-a', 'page-a-0']
    )
    addScopeClasses(layout, ['rich-text#a-0'], ['page-a'])

    expect(layout['rich-text#a-0'].props.blockClass).toEqual([
      'custom-page-content',
      'page-a',
      'page-a-0',
    ])
    expect(layout['rich-text#a-1'].props.blockClass).toEqual([
      'custom-page-title',
      'custom-page-wide',
      'page-a',
      'page-a-0',
    ])
    // Sin blockClass propio no se toca: el theme no lo estila hoy.
    expect(layout['flex-layout.row#a-2']).toEqual({
      children: ['rich-text#a-0'],
    })
    expect(layout['image#a-3'].props).toEqual({ src: 'y' })
  })

  it('ignora nombres de bloque que no están en el layout', () => {
    const layout: Record<string, any> = {}

    expect(() =>
      addScopeClasses(layout, ['rich-text#nada'], ['page-a'])
    ).not.toThrow()
  })
})
