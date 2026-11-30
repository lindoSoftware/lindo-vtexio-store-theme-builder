# Store Theme Builder genérico por cuenta — diseño

**Fecha:** 2026-11-30
**Estado:** aprobado por Ruben el 30/11/2026 (card 648)
**Versión de partida:** `lindo.store-theme-builder` 0.2.3 (rama `staging`)
**Repos que toca:** `lindo-vtexio-store-theme-builder` y `lindo-vtexio-strapi-coco` (jenkinsfiles)

## Para qué

Hoy el Builder solo sirve para lindoqa: commitea siempre en `lindo-vtexio-store-theme` y solo puede leer el Strapi de
`ioadmin.lindo.la`. Ruben quiere **un solo Builder que sirva para cada cuenta VTEX** (lindoqa, modomarketar,
alberdisa y las que vengan): se instala en la cuenta, se configuran sus settings y publica el contenido del Strapi de
esa cuenta en el repo del theme de esa cuenta. El primer cliente es modomarket (go-live el 10/12/2026, card 647).

## Objetivos

1. **Repo destino por cuenta:** setting nuevo `githubRepository`. Por defecto `lindo-vtexio-store-theme`, así lindoqa
   sigue igual sin tocar sus settings. `GIT_OWNER` queda fijo en `lindoSoftware` (decisión de Ruben: es lo único
   que no cambia entre cuentas).
2. **Cualquier Strapi bajo `lindo.la`:** la policy `outbound-access` pasa de `ioadmin.lindo.la` a `*.lindo.la`
   (decisión de Ruben, camino A). Cada Strapi nuevo cuelga de un subdominio de `lindo.la` (p. ej.
   `cms-modomarket.lindo.la`) y no hace falta una versión nueva del Builder por cliente.
   **Cambio 30/11:** probado en lindoqa, VTEX acepta `*.lindo.la` al linkear pero su proxy de salida no lo respeta
   (Strapi responde "Client network socket disconnected before secure TLS connection was established"). Con `"*"`
   anda. Decisión de Ruben: el manifest usa `"host": "*"` y el Builder valida en código (`StrapiConfigService`) que
   `strapiURL` sea `https://<sub>.lindo.la`; cualquier otra cosa se rechaza antes de pedirle nada a Strapi.
3. **`/_v/deploy` con token, cerrado desde el día uno** (decisión de Ruben, camino 1): setting `deployToken` y header
   `X-Deploy-Token`, con la misma lógica que `/_v/reconcile` (falla cerrado si falta el setting, comparación en
   tiempo constante). Cierra el hallazgo `2026-09-22-deploy-endpoint-sin-autenticacion.md`.
4. **Sin vendor fijo en los bloques:** `ClusterBlockProcessor` arma `<vendor>.product-summary` con el vendor del
   propio Builder (`APP.VENDOR` de `@vtex/api`, que lee `VTEX_APP_VENDOR`), con `lindo` si no viene. Cuando todo se
   republique como `lindola`, los bloques salen solos con `lindola.product-summary`.
5. **Jenkins igual para todas las cuentas:** las URLs de `jenkinsfile` y `jenkinsfile.reconcile` salen de variables de
   entorno de cada instalación (`BUILDER_DEPLOY_URL`, `BUILDER_RECONCILE_URL`), y el job de deploy manda
   `X-Deploy-Token` desde una credencial `deploy-token`. De paso se corrige el reconcile, que apunta a
   `release20260923--lindoqa` (workspace viejo).

## No-objetivos

- Owner de GitHub configurable (queda fijo, ver 1).
- Rutas de archivos del theme configurables: el contrato de paths (`home.jsonc`, `custom-navbar.jsonc`,
  `pages/custom/<slug>.jsonc`, `routes.json`) se mantiene; los themes de cada cuenta son copias del de lindoqa.
- La app de contenido aparte (decisión del 19/11, card 646): es otro trabajo.
- Migrar a `lindola`: solo se deja el Builder listo para eso.

## Anti-objetivos

- Que una cuenta nueva instalada sin configurar quede con `/_v/deploy` abierto (por eso se descartó el camino 2,
  "abierto mientras no haya token").
- Que lindoqa cambie de comportamiento sin que nadie toque sus settings, salvo el token.
- Que las publicaciones de Strapi de lindoqa queden cortadas más que los minutos del despliegue (ver Despliegue).

## Enfoques considerados

**Strapi:** (A) comodín `*.lindo.la` — elegido: un solo cambio y cada cliente nuevo no toca el Builder. (B) un host por
cliente en el manifest — descartado: versión nueva del Builder por cada cliente.

**Token de deploy:** (1) cerrado desde el día uno — elegido. (2) abierto mientras falte el setting — descartado: deja
abierto el endpoint que borra páginas en cada cuenta que se instale sin configurar.

**Vendor de product-summary:** tomarlo del vendor del Builder — elegido (mi propuesta): se mueven juntos y no suma un
setting. Alternativa: setting `productSummaryApp`, descartada por ser una perilla más que nadie va a querer distinta.

## Cómo queda

- `manifest.json`: host `*.lindo.la`; settings `githubRepository` (string, default `lindo-vtexio-store-theme`) y
  `deployToken` (descripción como la de `reconcileToken`). Versión **0.3.0** (minor: settings nuevos, y `/_v/deploy`
  cambia de contrato).
- `node/env.ts`: sin `GIT_REPOSITORY`; queda `GIT_OWNER`.
- `clients/github.ts`: `init(token, branch, repository)`; los cuatro llamados usan `this.repository`. Sin el fallback
  a `'main'` (la rama ya es obligatoria en `initGitHubClient`).
- `utils/github.helper.ts`: lee `githubRepository` con default.
- Autorización compartida: `secretsMatch` y la verificación salen de `reconcile.ts` a un helper
  (`utils/sharedSecret.ts` o similar) usado por los dos middlewares, cada uno con su setting y su header.
- `deploy.ts`: verifica el token **antes** de leer el body, Strapi o GitHub; 401 con el mismo cuerpo que reconcile.
- `ClusterBlockProcessor.ts`: `${APP.VENDOR ?? 'lindo'}.product-summary`.
- `README.md`: settings nuevos, header de deploy, y se corrige la justificación vieja de "deploy no lleva token".
- Tests (Jest): deploy rechaza sin setting, sin header y con header incorrecto, y no toca Strapi ni GitHub en esos
  casos; acepta con el correcto. Cliente de GitHub con repo de settings y default. Vendor en ClusterBlockProcessor.
- `lindo-vtexio-strapi-coco`: `jenkinsfile` (URL de env + header desde credencial `deploy-token`),
  `jenkinsfile.reconcile` (URL de env), `docker-compose`/`.env.example` y su README con las variables nuevas.

## Despliegue (orden, por el camino 1)

1. Builder 0.3.0 publicado **sin deploy** (`DEPLOY=no`) e instalado en `preprod` de lindoqa con los settings nuevos;
   probar `/_v/deploy` contra `preprod--lindoqa.myvtex.com` (sin token → 401; con token → commit en una rama de
   prueba del theme, no en `staging`). Confirmar ahí que VTEX acepta el comodín `*.lindo.la` (si no, volver a la
   decisión de Strapi).
2. Jenkins de lindoqa empieza a mandar `X-Deploy-Token`: la 0.2.3 lo ignora, no rompe nada.
3. Deploy de la 0.3.0 (llega sola a master de lindoqa) y, en el mismo momento, `deployToken` en los settings de
   master. Entre los dos pasos, una publicación de Strapi fallaría con 401: avisar que no publiquen en esos minutos y
   relanzar el job si alguno falló.
4. Smoke: una publicación real desde Strapi de lindoqa llega a `staging` del theme.
5. modomarketar: instalar el Builder, settings (`githubRepository: lindo-vtexio-modomarket-theme`, rama, Strapi,
   tokens) y un Jenkins con sus variables cuando exista su Strapi.

## Lo que queda al implementador

Nombre exacto del helper compartido, mensajes de log y la forma de los tests, siguiendo los existentes de reconcile.
