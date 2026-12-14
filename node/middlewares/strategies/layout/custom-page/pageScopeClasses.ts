/**
 * Clases de alcance de una custom page, para que el theme de cada cuenta pueda
 * ajustar una página o una sección puntual sin otro release del Builder:
 *
 * - `page-<slug>`: todos los bloques de la página que ya tienen blockClass.
 * - `page-<slug>-<n>`: los de la sección `n` del contenido de Strapi (el mismo
 *   número que lleva el nombre del bloque, ej. `rich-text#sobre-nosotros-1`).
 *
 * El prefijo es `page-` y no `custom-page-` para no chocar con las clases fijas
 * del Builder (una página con slug `faq` daría `custom-page-faq`).
 *
 * Ojo: si en Strapi se cambia el slug o se reordenan las secciones, estas
 * clases cambian y el CSS que las use deja de aplicar o apunta a otra sección.
 */
export const pageClass = (slug: string): string => `page-${slug}`

export const sectionClass = (slug: string, index: number): string =>
  `page-${slug}-${index}`

/**
 * Suma `classes` al blockClass de cada bloque de `blockNames` que ya tenga uno.
 * Los bloques sin blockClass no se tocan: el theme no los estila hoy y así el
 * archivo generado no cambia de más.
 */
export function addScopeClasses(
  layout: Record<string, any>,
  blockNames: Iterable<string>,
  classes: string[]
): void {
  for (const name of blockNames) {
    const props = layout[name]?.props
    const current = props?.blockClass

    if (!current) continue

    const list: string[] = Array.isArray(current) ? [...current] : [current]

    for (const cls of classes) {
      if (!list.includes(cls)) list.push(cls)
    }

    props.blockClass = list
  }
}
