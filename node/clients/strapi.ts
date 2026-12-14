import type { InstanceOptions, IOContext } from '@vtex/api'
import { ExternalClient } from '@vtex/api'

import {
  CUSTOM_PAGE_QUERY,
  HOME_PAGE_QUERY,
  NAVBAR_QUERY,
} from '../utils/graphql/queries'
import type { HomePageData } from '../typings/homepage-response'
import type { NavbarData } from '../typings/navbar-response'
import type { CustomPagesData } from '../typings/custompage-response'

/** Tiempo máximo de cada query a Strapi. */
export const STRAPI_TIMEOUT_MS = 10000

/**
 * Interfaz genérica para cualquier respuesta GraphQL
 */
interface GraphQLResponse<T> {
  data: T
  errors?: Array<{ message: string }>
}

export class StrapiContentClient extends ExternalClient {
  constructor(
    baseUrl: string,
    ctx: IOContext,
    token?: string,
    opts?: InstanceOptions
  ) {
    super(`${baseUrl}/graphql/`, ctx, {
      // Sin timeout propio, @vtex/api corta a los 1000 ms: desde la
      // infraestructura de VTEX la query de todas las custom pages de
      // modomarket (~35 KB) lo superaba siempre (500 "timeout of 1000ms
      // exceeded", 14/12/2026). La ruta /_v/deploy tiene 60 s (service.json).
      timeout: STRAPI_TIMEOUT_MS,
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        // Sin token la query se resuelve con el rol Public de Strapi, que
        // debe tener habilitado `find` en cada content type consultado.
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
  }

  private async request<T>(
    query: string,
    variables?: Record<string, unknown>
  ): Promise<T> {
    try {
      const response = await this.http.post<GraphQLResponse<T>>('', {
        query,
        variables,
      })

      // Validar errores GraphQL
      if (response.errors?.length) {
        throw new Error(
          `GraphQL errors: ${JSON.stringify(response.errors, null, 2)}`
        )
      }

      // Validar data vacía
      if (!response.data) {
        throw new Error(`Empty GraphQL response: ${JSON.stringify(response)}`)
      }

      return response.data
    } catch (error) {
      const message =
        error instanceof Error ? error.message : JSON.stringify(error)

      throw new Error(`Error executing Strapi GraphQL query: ${message}`)
    }
  }

  public async getHomePageContent(): Promise<HomePageData> {
    return this.request<HomePageData>(HOME_PAGE_QUERY)
  }

  public async getNavbarContent(): Promise<NavbarData> {
    return this.request<NavbarData>(NAVBAR_QUERY)
  }

  public async getCustomPageContent(variables?: any): Promise<CustomPagesData> {
    return this.request<CustomPagesData>(CUSTOM_PAGE_QUERY, variables)
  }
}
