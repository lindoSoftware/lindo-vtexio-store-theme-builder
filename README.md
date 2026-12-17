# Store theme builder

Servicio VTEX IO (builder `node`) que genera los archivos de layout del store theme
a partir del contenido publicado en **Strapi** y los commitea automáticamente en el
repositorio de GitHub del theme (dentro del owner `lindoSoftware`; el repo se elige con el
setting `githubRepository`, por defecto `lindo-vtexio-store-theme`).

Flujo general:

```
Strapi (lifecycle hook)  →  Jenkins  →  POST /_v/deploy
                                        →  SectionStrategy (lee Strapi)
                                        →  BuildJsonCommand (arma los .jsonc del theme)
                                        →  CommitJsonCommand (commitea en GitHub)
```

Nadie llama al endpoint a mano: lo dispara el CMS en cada guardado. Ver
[Quién dispara el deploy](#quién-dispara-el-deploy).

## Estructura de servicio VTEX IO

```
.
├── node/
│   ├── clients/                 # Clientes externos (GitHub, Strapi GraphQL)
│   ├── middlewares/
│   │   ├── deploy.ts            # Handler de la ruta /_v/deploy
│   │   ├── commands/            # BuildJsonCommand, CommitJsonCommand
│   │   └── strategies/
│   │       ├── cms/             # Obtención de datos por sección (Strapi)
│   │       ├── builds/          # Generación de los archivos del theme
│   │       └── layout/          # VtexLayoutBuilder + processors por bloque
│   ├── resolvers/               # Resolvers de GraphQL (vacío por ahora)
│   ├── mappers/                 # Mappers (vacío por ahora)
│   ├── services/                # StrapiConfigService, CustomPageRemovalService
│   ├── typings/                 # Tipos e interfaces TypeScript
│   ├── utils/                   # helpers, constants, queries GraphQL de Strapi
│   ├── env.ts                   # Constantes de entorno (repo de GitHub, paths)
│   ├── index.ts                 # Punto de entrada del servicio
│   ├── service.json             # Configuración del servicio (rutas, replicas)
├── manifest.json                # Configuración del proyecto
├── package.json                 # Dependencias del proyecto
└── README.md                    # Documentación del proyecto
```

## Configuración (App Settings)

Se configuran en el admin de VTEX (`settingsSchema` del `manifest.json`):

| Setting | Requerido | Descripción |
| --- | --- | --- |
| `githubToken` | Sí | Token de GitHub (`ghp_...`) con permiso de escritura sobre el repo del theme |
| `githubRepository` | Sí, salvo lindoqa | Repo del store theme de esta cuenta dentro de `lindoSoftware`. Vacío = `lindo-vtexio-store-theme` (el de lindoqa) |
| `githubBranchName` | Sí | Branch destino de los commits (`main`, `staging`, etc.) |
| `strapiURL` | Sí | URL base de Strapi (ej. `https://strapi-instance-url.com`) |
| `strapiToken` | No | API Token read-only de Strapi. Si se deja vacío, las queries usan el rol Public |
| `deployToken` | Sí | Secreto compartido de `POST /_v/deploy` (header `X-Deploy-Token`). Sin él el endpoint rechaza todo |
| `reconcileToken` | Solo para reconcile | Secreto compartido de `POST /_v/reconcile` (header `X-Reconcile-Token`). Sin él el endpoint rechaza todo |

`deployToken` y `reconcileToken` se generan, no se tipean: por ejemplo
`openssl rand -hex 32`. Nunca se commitean.

Constantes fijas en `node/env.ts`: `GIT_OWNER` (`lindoSoftware`), `GIT_API_URL` y
`CUSTOM_PAGE_PATH`. Los bloques `<vendor>.product-summary` usan el vendor del propio
Builder (`VTEX_APP_VENDOR`, por defecto `lindo`).

**Strapi tiene que colgar de `lindo.la`:** la policy `outbound-access` del manifest permite
cualquier host (`"*"`) porque el proxy de salida de VTEX no respeta el comodín `*.lindo.la`
(probado en lindoqa el 30/11: el build lo acepta pero la conexión TLS se corta). Por eso el
Builder valida en código, antes de cualquier request, que `strapiURL` sea
`https://<subdominio>.lindo.la` y rechaza cualquier otra cosa.

## Instalar en otra cuenta

1. Instalar `lindo.store-theme-builder` en la cuenta.
2. Cargar los settings en el admin: `githubToken`, **`githubRepository`** (repo del theme
   de esa cuenta), `githubBranchName`, `strapiURL` (`https://<subdominio>.lindo.la`), `strapiToken`
   (opcional), `deployToken` y `reconcileToken` (generarlos, p. ej. `openssl rand -hex 32`;
   nunca commitearlos).
   **Ojo con `githubRepository`:** si queda vacío, la cuenta commitea en el repo de
   lindoqa, `lindo-vtexio-store-theme` (y con el branch `staging` eso dispara el release
   del theme de lindoqa).
3. En el Jenkins del Strapi de la cuenta, definir las variables de entorno
   `BUILDER_DEPLOY_URL` y `BUILDER_RECONCILE_URL` (las URLs de `/_v/deploy` y
   `/_v/reconcile` de esa cuenta) y las credenciales: `deploy-token` (secret text, con el
   valor de `deployToken`; el pipeline lo manda en `X-Deploy-Token`) y `reconcile-token`
   (secret text, mismo valor que el setting `reconcileToken`; lo usa el job nocturno de
   reconcile).

## Quién dispara el deploy

El hook vive en `src/index.ts` del repo `lindo-vtexio-strapi-coco`, y el pipeline de ese
mismo repo (`jenkinsfile`) reenvía su parámetro `BODY` **verbatim** a este endpoint.

Strapi tiene suscritos exactamente cuatro modelos y `section` sale de
`model.uid.split('.').pop()`, así que el conjunto de requests posibles es cerrado:

| Cambio en el CMS | Payload |
| --- | --- |
| `navbar` creado o editado | `{"section":"navbar"}` |
| `home-page` creado o editado | `{"section":"home-page"}` |
| `offers-page` creada o editada | `{"section":"offers-page"}` |
| `custom-page` creada o editada | `{"section":"custom-page","variables":{"filters":{"slug":{"eq":"<slug>"}}}}` |
| `custom-page` con el slug renombrado | el anterior **+** `"previousSlug":"<slug-viejo>"` |
| `custom-page` eliminada | `{"section":"custom-page","deleted":true,"previousSlug":"<slug>"}` |

Dos huecos de ese hook, que explican buena parte del drift que se acumula en el theme:

- **No hay request de borrado para `navbar` ni `home-page`.** El `afterDelete` de Strapi
  corta para todo lo que no sea `custom-page`.
- **No hay request de borrado para `offers-page`.** Cuando la entrada queda vacía o no
  existe, el reconcile nocturno borra `store/blocks/pages/ofertas/ofertas.jsonc` y da de
  baja la ruta `store.custom#ofertas`. Vaciar la página de ofertas en Strapi la saca del
  sitio recién en el próximo reconcile nocturno: el deploy no hace nada con una página vacía.
- **El rol o token de Strapi del Builder necesita `find` sobre "Página de ofertas".** Sin
  ese permiso falla todo el reconcile nocturno de la cuenta; es a propósito, porque
  tolerarlo borraría `/ofertas`.
- **Una `custom-page` borrada sin slug conocido no dispara nada.** Si el slug no está ni en
  `event.state` ni en `event.result`, Strapi loguea un warning y no llama a Jenkins: la
  ruta y el `.jsonc` quedan huérfanos y ningún deploy posterior los toca.

## Endpoints disponibles

### `POST /_v/deploy`

Construye y commitea el layout de una sección. **Requiere el header `X-Deploy-Token`** con
el valor del setting `deployToken`:

```sh
curl -X POST https://staging--lindoqa.myvtex.com/_v/deploy \
  -H 'Content-Type: application/json' \
  -H "X-Deploy-Token: <deployToken>" \
  -d '{"section":"navbar"}'
```

Sin el header, con un valor incorrecto, o **con el setting sin configurar o vacío**,
responde `401` con `{"success": false, "error": "Unauthorized"}`. Falla cerrado y el
chequeo corre antes de leer el body, así que no se consulta Strapi ni se toca GitHub. Usa
el mismo helper que `/_v/reconcile`.

**Body**

```json
{
  "section": "custom-page",
  "variables": {
    "filters": {
      "slug": { "eq": "medios-de-pago" }
    }
  }
}
```

- `section`: `"navbar"` | `"home-page"` | `"custom-page"` | `"offers-page"`
- `variables`: opcional, se pasa tal cual como variables a la query de Strapi (solo lo usa
  `custom-page`). **Si se omite**, el `$filters` de `CUSTOM_PAGE_QUERY` queda nulo, así que
  no filtra por slug. Que además traiga *todas* las custom pages depende de que la query
  tenga paginación explícita sin límite práctico —sin eso, el default de Strapi corta en 10
  (el plugin de GraphQL no define `defaultLimit` y cae al de `@strapi/utils`; el
  `defaultLimit: 25` de `config/api.ts` es de `rest`, no de GraphQL)—. Con eso, un
  `{"section":"custom-page"}` pelado regenera el layout de todas y reescribe `routes.json`
  con las rutas de todas ellas. Strapi nunca manda ese payload —siempre filtra por slug—,
  pero es válido y es la forma de republicar todo a mano.
- `previousSlug`: opcional, solo para `custom-page`. Slug con el que la página estaba
  publicada antes de renombrarla en el CMS — ver [Renombrado de custom pages](#renombrado-de-custom-pages).
- `deleted`: opcional, solo para `custom-page` y siempre junto a `previousSlug`. La
  página se eliminó del CMS: no se consulta Strapi ni se publica nada, solo se saca
  del theme — ver [Eliminación de custom pages](#eliminación-de-custom-pages).

**Respuesta OK (200)**

```json
{
  "success": true,
  "section": "custom-page",
  "variables": { "filters": { "slug": { "eq": "medios-de-pago" } } },
  "previousSlug": null,
  "removedRoutes": [],
  "data": { "customPages": [] }
}
```

`removedRoutes` lista las keys de `routes.json` que se dieron de baja en el deploy.

**Respuesta error**

```json
{ "success": false, "error": "Missing required setting: strapiURL" }
```

`400` solo en los dos casos de mal uso de `deleted`: mandarlo con una `section` distinta de
`custom-page`, o sin `previousSlug`. Son los únicos `BadRequestError` del servicio. Todo lo
demás responde `500`: JSON inválido, un `section` inexistente, un setting que falta, Strapi
caído o GitHub rechazando el commit.

### Secciones y archivos generados

| Section | Query Strapi | Archivos generados en el theme |
| --- | --- | --- |
| `navbar` | `NAVBAR_QUERY` | `store/blocks/header/custom-navbar.jsonc` |
| `home-page` | `HOME_PAGE_QUERY` | `store/blocks/pages/home/home.jsonc` |
| `custom-page` | `CUSTOM_PAGE_QUERY` | `store/blocks/pages/custom/<path>/<slug>.jsonc` + `store/routes.json` |
| `offers-page` | `OFFERS_PAGE_QUERY` | `store/blocks/pages/ofertas/ofertas.jsonc` + ruta `/ofertas` (`store.custom#ofertas`) en `store/routes.json` |

`routes.json` no se sobrescribe: se hace merge con el contenido existente en el repo
(las rutas nuevas pisan a las viejas en caso de conflicto). Si una sección no genera
archivos, el commit se omite por completo.

### Renombrado de custom pages

Cuando en el CMS se le cambia el slug a una custom page, el archivo publicado con el
slug viejo queda huérfano en el theme. Para limpiarlo, el CMS manda el slug anterior
en el mismo request:

```json
{
  "section": "custom-page",
  "variables": { "filters": { "slug": { "eq": "nueva-pagina" } } },
  "previousSlug": "pagina-vieja"
}
```

Con eso, `CustomPageRemovalService.plan` resuelve qué hay que sacar:

1. Busca `store.custom#<previousSlug>` en `routes.json` — es la única fuente que sabe
   con qué `path` se publicó la página vieja.
2. Devuelve la key de la ruta y el path del `.jsonc` a borrar.

El servicio **solo lee**. El borrado lo aplica `CommitJsonCommand` en el mismo commit
que escribe el `routes.json` nuevo — ver [Un solo commit por cambio](#un-solo-commit-por-cambio).

Es una operación best-effort y nunca rompe el deploy: se saltea con un warning si el
`previousSlug` no es válido, si no tiene ruta publicada, o si coincide con una de las
páginas que se acaban de publicar (borrarla dejaría el theme sin la página recién
generada). Si la ruta existe pero el `.jsonc` ya no está, la key igual se da de baja,
así un deploy que falló a mitad de camino se termina de limpiar en el reintento.

El `previousSlug` se normaliza con `BlockNameHelper.sanitizeSlug`, igual que en el
build, así que tiene que llegar tal cual estaba el slug en el CMS.

### Eliminación de custom pages

Cuando la página se borra del CMS no hay nada para publicar, solo hay que sacarla del
theme. El request lo indica con `deleted`:

```json
{
  "section": "custom-page",
  "deleted": true,
  "previousSlug": "pagina-vieja"
}
```

Con `deleted` en `true` el deploy corta por lo corto: **no consulta Strapi** (ni
siquiera necesita `strapiURL` configurado), no arma layout y no publica archivos. En un
único commit borra `store/blocks/pages/custom/<path>/<previousSlug>.jsonc` y saca su
entrada de `routes.json`, con las mismas garantías que el renombrado.

Requiere `section: "custom-page"` y un `previousSlug` no vacío; si falta alguno
responde `400`. Si el slug no tiene ruta publicada responde `200` con
`removedRoutes: []` — no es un error, la página ya no estaba.

### Un solo commit por cambio

Borrar el `.jsonc` viejo y actualizar `routes.json` tiene que ser **un único commit**.
En dos commits el repo pasa por un estado donde `routes.json` referencia un bloque que
ya no existe, y el build del theme corre sobre ese commit intermedio y falla.

La API de contenidos de GitHub solo permite un archivo por commit, así que
`GitHubClient.commitFiles` usa la Git Data API: lee el ref de la branch, arma el árbol
con todos los cambios (`sha: null` para los borrados) y crea un commit con ese árbol.
Si el árbol resultante es idéntico al actual no commitea nada, para no disparar builds
al vacío.

`routes.json` además se escribe **una sola vez por deploy**, siempre desde
`CommitJsonCommand`, y siempre como `{ ...loQueHayEnElRepo, ...lasRutasGeneradas }`
menos las keys dadas de baja. Que las rutas generadas se mergeen por encima es lo que
hace que el archivo no dependa de que la lectura de GitHub esté al día.

Un segundo componente que leyera y reescribiera el archivo en el mismo deploy no
tendría esa garantía: si su lectura llega desactualizada —la API de contenidos de
GitHub puede tardar en reflejar un commit recién hecho— escribiría un `routes.json`
sin la página que se acababa de publicar. Por eso `CustomPageRemovalService` solo
*reporta* qué dar de baja y no toca el repo.

### `POST /_v/reconcile`

Sin parámetros. Lee **todo** el CMS y deja el theme exactamente en ese estado, en
un único commit. Corrige el drift que el deploy incremental acumula: rutas huérfanas de
renames que perdieron su `previousSlug`, y secciones que se quedaron viejas porque su
trigger no corrió.

**Body:** `{}` (o ausente). Cualquier campo que llegue se ignora.

**Requiere autenticación**, igual que `/_v/deploy`. El request tiene que traer el
header `X-Reconcile-Token` con el valor del setting `reconcileToken` de la app:

```sh
curl -X POST https://staging--lindoqa.myvtex.com/_v/reconcile \
  -H 'Content-Type: application/json' \
  -H "X-Reconcile-Token: $RECONCILE_TOKEN" \
  -d '{}'
```

Sin el header, con un valor incorrecto, o **con el setting sin configurar**, responde `401`
con `{"success": false, "error": "Unauthorized"}` y no lee el CMS ni toca GitHub. El último
caso es a propósito: falla cerrado, para que un descuido de configuración no deje abierto un
endpoint que borra archivos.

La comparación es en tiempo constante sobre el SHA-256 de cada lado, porque
`timingSafeEqual` tira si los buffers miden distinto y esa excepción filtraría el largo del
secreto.

### Por qué el control de acceso está en el handler y no en la plataforma

VTEX tiene un mecanismo propio —`public: false` más una *resource-based policy*—, y es más
fuerte, porque rechaza en el borde sin que corra código nuestro. No se usa acá por una razón
concreta: **`public: true` es lo que hace que una ruta se publique en el dominio de la
tienda.** Al pasarla a privada, la ruta desaparece de `staging--lindoqa.myvtex.com` y queda
solo en el gateway interno:

```
Available service routes:
https://staging--lindoqa.myvtex.com/_v/deploy
https://app.io.vtex.com/lindo.store-theme-builder/v0/lindoqa/staging/_v/reconcile
```

Y ese gateway no acepta el par `X-VTEX-API-AppKey`/`AppToken` —eso lo entiende el edge de
comercio, no el router de IO—: responde `Unauthorized ... source: Vtex.Kube.Router`. Habría
que cambiar antes appKey/appToken por un token de VTEX ID contra
`vtexid.vtex.com.br/api/vtexid/apptoken/login`, o sea dos llamadas en un job nocturno, y con
una URL que lleva adentro la cuenta y el workspace.

Se eligió el secreto compartido: una sola llamada, URL estable, y el
`rateLimitPerReplica: { concurrent: 1 }` sigue acotando el abuso. El costo es que la ruta
sigue siendo alcanzable y el rechazo es responsabilidad de este código, no de VTEX.

`/_v/deploy` usa el mismo esquema desde la 0.3.0 (header `X-Deploy-Token` contra el setting
`deployToken`, falla cerrado): desde que puede borrar archivos ya no alcanza con que "solo
agregue contenido". El job de Jenkins manda el token desde la credencial `deploy-token`.

**Respuesta OK (200)**

```json
{
  "success": true,
  "committed": true,
  "commitSha": "a1b2c3d",
  "files": {
    "written": ["store/blocks/pages/custom/sucursales/sucursales.jsonc", "store/routes.json"],
    "deleted": ["store/blocks/pages/custom/sucursales/sucursalesnueva.jsonc"]
  },
  "routes": {
    "final": ["store.custom#sucursales"],
    "removed": ["store.custom#sucursalesnueva"]
  }
}
```

Si el repo ya coincide con el CMS, `committed` es `false`, `commitSha` es `null` y no se
genera ningún commit —ni build del theme—. `files.written` lista solo lo que realmente
cambió: el plan compara el SHA de blob de cada archivo generado contra el del árbol del
repo.

`committed: false` tiene un segundo caso, con `files.written` **no vacío**: el plan detectó
diferencias, pero al momento de commitear el árbol resultante ya coincidía con el HEAD del
repo (por ejemplo, un `/_v/deploy` publicó el mismo cambio mientras tanto). `commitFiles` lo
resuelve como `skipped`, no como error.

**Respuesta error (500)**

```json
{ "success": false, "error": "Error executing Strapi GraphQL query: ..." }
```

Mismo shape que `/_v/deploy`. Este endpoint no valida body, así que nunca responde `400`.

**Es autoritativo.** `routes.json` se **reescribe** (no se mergea como en `/_v/deploy`) y
se borra todo `.jsonc` bajo `store/blocks/pages/custom/` que no corresponda a una página del
CMS. Nada fuera de `store/` se toca, y `custom-navbar.jsonc` y `home.jsonc` se sobrescriben
pero nunca se borran. Si una custom page se publica mientras corre el reconcile, su estado
depende del timing: si ocurre después del snapshot del repo, el `.jsonc` sobrevive pero pierde
la ruta en `routes.json`; si ocurre antes, se interpreta como huérfano y se borra el archivo.
En ambos casos queda inalcanzable momentáneamente y se autocorrige en la corrida siguiente.

Asunción: **`routes.json` es propiedad exclusiva del CMS.** Una ruta agregada a mano al
theme se pierde en la primera reconciliación.

**Todo o nada.** Las tres queries y el build ocurren en memoria; recién al final hay un
único commit. Si Strapi falla, no se commitea nada.

**Primera corrida: a mano.** Antes de dejar el cron de Jenkins suelto, correr el job con
"Build Now" una vez y revisar la respuesta —en particular `files.deleted` y
`routes.removed`— para auditar el drift real del repo contra el CMS antes de que quede
desatendido.

### Estado operativo (2026-09-21)

**El endpoint está validado pero todavía no corre solo, y el job de Jenkins no está
creado.** Es a propósito: la versión instalada en el workspace `staging` es la `0.0.1`, que
no tiene esta ruta. Mientras no se publique una versión nueva, el endpoint solo existe
mientras alguien tenga un `vtex link` abierto, y un cron nocturno fallaría con 404 todas las
noches. Crear el job antes de publicar solo genera ruido.

Para destrabarlo hace falta que alguien con rol de publisher del vendor `lindo` corra:

```sh
vtex release patch stable      # bump local + tag; dispara lint.sh via prereleasy
vtex publish
vtex use staging && vtex install lindo.store-theme-builder@<version>
```

Hasta entonces, el reconcile es un procedimiento manual: linkear y pegarle con el `curl` de
más arriba. Es idempotente —una segunda corrida seguida responde `committed: false` sin
commitear—, así que correrlo a mano después de un rename sospechoso cubre el caso que
motivó todo esto.

**Lo que ya se verificó contra el repo real**, el 2026-09-21, sobre la rama `reconcile-test`
(conservada a propósito como registro) y después sobre `lindoqa`:

- El drift existía y era el esperado: `store.custom#sucursales` y
  `store.custom#sucursalesnueva` apuntaban **las dos al mismo `path`** (`/sucursales`),
  porque un rename dejó viva la ruta vieja. El reconcile borró la huérfana y su `.jsonc`.
- No se tocó nada más: 48 líneas borradas, cero agregadas, y `routes.json` de este theme
  contiene solo custom pages, así que la reescritura total no se llevó rutas del store.
- Segunda corrida consecutiva: `committed: false`, sin commit ni build del theme.

Diseño completo en
[`docs/superpowers/specs/2026-09-18-reconcile-endpoint-design.md`](docs/superpowers/specs/2026-09-18-reconcile-endpoint-design.md).

### Bloques soportados

Se resuelven por `appName` del contenido de Strapi:

- **Home page** (`utils/homepage-constants.ts`): `Slider`, `Cluster`, `MultipleStaticBanner`, `MultipleImageSelector`, `ImagePuzzle`.
- **Custom page** (`strategies/layout/custom-page/custompage-constants.ts`): `RichText`, `PaymentGroupCard`, `PaymentTab`, `PaymentTabGroup`, `Form`, `FAQ`, `BranchSelector`.

Un `appName` sin processor se ignora con un warning; no rompe el deploy.

#### Slider: imágenes y videos

Cada `Banner` de Strapi tiene `name`, `mediaType` (`Imagen` | `Video`; `null` cuenta como `Imagen`),
`desktopImage`/`mobileImage` y `desktopVideo`/`mobileVideo` (todos opcionales), `link`, `beginning` y `expiration`.
Se descartan los banners fuera de fecha. Para cada banner, si falta la variante desktop o mobile se usa la otra; un banner
sin ningún medio del tipo elegido se saltea con un warning.

- **Ningún banner es Video:** salida de siempre (`list-context.image-list#banner-N` con `slider-layout#slider`).
- **Al menos uno es Video:** se genera `slider-layout#banner-N` con un `link#banner-N-i` (si hay link) o
  `flex-layout.col#banner-N-i` por banner, cada uno con `responsive-layout.desktop/mobile` que contienen
  `image#...` o `video#...` (los props `height` y `preload` del Slider no se usan).

Para usar videos el theme necesita la dependencia `vtex.store-video` 1.x y el CSS de `.link--home-slide`,
`.imageElement--home-slide` y de `vtex.store-video`.

#### Banners estáticos (MultipleStaticBanner)

Cada `Static banner` es una fila: `list-context.image-list#static-banner-N` + `slider-layout#static-banner-N`. En desktop
se ven todos los banners de la fila; en tablet y celular, `itemsPerPageTablet` / `itemsPerPagePhone` de Strapi (1 si
vienen vacíos); si la fila se desliza en alguna pantalla, lleva `arrowSize: 14`. El `text` de cada banner va como `description` (texto alternativo) y un `link`
vacío queda como `url: ''` (imagen sin link). Las listas no llevan `preload`.

## Clases CSS de las custom pages (contrato con los themes)

El Builder solo pone clases que nombran **qué es** cada bloque; cómo se ve lo decide el theme de cada cuenta. Renombrar
una de estas clases rompe el CSS de todos los themes: si hace falta, sumar la nueva y dejar la vieja un tiempo.

| Clase | Dónde |
| --- | --- |
| `custom-page-title`, `custom-page-subtitle` | Título y subtítulo de la página. Suman `custom-page-wide` si hay un componente ancho (sucursales, pasos o video) |
| `custom-page-content` | Cada texto enriquecido |
| `custom-page-steps`, `custom-page-step`, `custom-page-step-title`, `custom-page-step-text`, `custom-page-step-icon` | Componente de pasos |
| `custom-page-faq`, `custom-page-faq-question`, `custom-page-faq-answer` | Preguntas frecuentes (la fila, cada pregunta y cada respuesta) |
| `custom-page-video`, `custom-page-video-media`, `custom-page-video-text` | Video |
| `custom-form-main`, `custom-form-row`, `custom-form-submit`, `custom-form-success-container`, `custom-form-success-text` | Formularios |
| `page-<slug>` | Todo bloque de la página que ya tiene blockClass (desde 0.4.2) |
| `page-<slug>-<n>` | Todo bloque con blockClass de la sección `n` del contenido de Strapi, contando desde 0 (el mismo número del nombre del bloque, ej. `rich-text#sobre-nosotros-1`) |

`page-<slug>` y `page-<slug>-<n>` sirven para ajustar una página o una sección puntual desde el theme sin otro release.
Si en Strapi se cambia el slug o se reordenan las secciones, cambian también: el CSS que las use hay que revisarlo.
Usan el prefijo `page-` para no chocar con las clases fijas (una página con slug `faq` daría `custom-page-faq`).

## install
node version v20

```
yarn install
vtex setup
vtex link
```

## Lint y calidad

`lint.sh` es el gate de calidad del proyecto. Lo ejecuta `vtex release` a través del
script `prereleasy` del `manifest.json`, y también se puede correr a mano:

```
bash lint.sh          # gate completo (falla si algo no pasa)
bash lint.sh --fix    # aplica los fixes automáticos de eslint y sigue
```

Pasos que corre, en orden:

1. **ESLint** sobre todo el proyecto (`eslint-config-vtex`, que ya incluye Prettier
   como regla — no hay un paso de formato aparte).
2. **`tsc --noEmit`** sobre `node/tsconfig.json`.
3. **Jest** sobre `node/`.

Instala las dependencias de `.` y de `node/` solo si falta `node_modules`
(`yarn install --frozen-lockfile`, o `npm ci` si no hay yarn). Los warnings de ESLint
no bloquean; los errores sí.

Scripts sueltos disponibles en el `package.json` de la raíz: `yarn lint`,
`yarn lint:fix`, `yarn format`.

## Tests

Jest + ts-jest. Los tests viven en `node/**/__tests__/*.test.ts`.

```
cd node
yarn test
```

## DOC

https://developers.vtex.com/docs/apps/vtex.slider-layout
https://developers.vtex.com/docs/apps/vtex.store-image
