import type { InstanceOptions, IOContext } from '@vtex/api'
import { ExternalClient } from '@vtex/api'

import {
  CUSTOM_PAGE_QUERY,
  HOME_PAGE_QUERY,
  NAVBAR_QUERY,
  OFFERS_PAGE_QUERY,
} from '../utils/graphql/queries'
import type { HomePageData } from '../typings/homepage-response'
import type { OffersPageData } from '../typings/offerspage-response'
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

class GraphQLErrorsError extends Error {
  constructor(public readonly errors: Array<{ message: string }>) {
    super(`GraphQL errors: ${JSON.stringify(errors, null, 2)}`)
  }
}

function wrapError(error: unknown) {
  const message = error instanceof Error ? error.message : JSON.stringify(error)

  return new Error(`Error executing Strapi GraphQL query: ${message}`)
}

/**
 * Único error tolerado al pedir la página de ofertas: que ese Strapi todavía
 * no tenga el content type. Strapi lo informa como 400 con `errors` en el body
 * o como 200 con `errors`; cualquier otro error no es "campo inexistente".
 */
const MISSING_OFFERS_PAGE = 'Cannot query field "offersPage"'

function isMissingOffersPage(error: unknown) {
  const errors: unknown =
    error instanceof GraphQLErrorsError
      ? error.errors
      : (error as { response?: { data?: { errors?: unknown } } })?.response
          ?.data?.errors

  return (
    Array.isArray(errors) &&
    errors.some(
      (e) =>
        typeof e?.message === 'string' &&
        e.message.includes(MISSING_OFFERS_PAGE)
    )
  )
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

  /**
   * Ejecuta la query y lanza el error ORIGINAL (sin envolver): un 400 de
   * Strapi llega como error de axios con `response.data.errors`, y un 200 con
   * errores como `GraphQLErrorsError`. `request` lo envuelve para los demás.
   */
  private async rawRequest<T>(
    query: string,
    variables?: Record<string, unknown>
  ): Promise<T> {
    const response = await this.http.post<GraphQLResponse<T>>('', {
      query,
      variables,
    })

    // Validar errores GraphQL
    if (response.errors?.length) {
      throw new GraphQLErrorsError(response.errors)
    }

    // Validar data vacía
    if (!response.data) {
      throw new Error(`Empty GraphQL response: ${JSON.stringify(response)}`)
    }

    return response.data
  }

  private async request<T>(
    query: string,
    variables?: Record<string, unknown>
  ): Promise<T> {
    try {
      return await this.rawRequest<T>(query, variables)
    } catch (error) {
      throw wrapError(error)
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

  /** `{ offersPage: null }` si ese Strapi todavía no tiene el content type. */
  public async getOffersPageContent(): Promise<OffersPageData> {
    try {
      return await this.rawRequest<OffersPageData>(OFFERS_PAGE_QUERY)
    } catch (error) {
      if (isMissingOffersPage(error)) {
        return { offersPage: null }
      }

      throw wrapError(error)
    }
  }
}
