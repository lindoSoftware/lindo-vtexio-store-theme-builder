# Store Theme Builder genérico por cuenta — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que `lindo.store-theme-builder` sirva para cualquier cuenta VTEX: repo destino por setting, cualquier Strapi bajo `*.lindo.la`, `/_v/deploy` con token que falla cerrado, vendor de `product-summary` tomado del Builder y Jenkins sin URLs fijas.

**Architecture:** el servicio node lee todo lo que cambia por cuenta de los app settings (por cuenta y workspace). La autorización por secreto compartido de `/_v/reconcile` se extrae a un helper y la usan los dos middlewares, cada uno con su setting y su header. Los jenkinsfiles (repo `lindo-vtexio-strapi-coco`) leen las URLs de variables de entorno del contenedor de Jenkins de cada instalación.

**Tech Stack:** VTEX IO node builder 7.x, TypeScript, Koa (`ctx.get`), Octokit, Jest + ts-jest; Jenkins declarative pipeline (Groovy) en Docker.

**Spec:** `docs/superpowers/specs/2026-11-30-builder-generico-design.md` (card 648, https://trello.com/c/YhRAz08C)

## Global Constraints

- `GIT_OWNER` queda fijo en `lindoSoftware`; solo el repo es por cuenta: setting `githubRepository`, default `lindo-vtexio-store-theme`.
- Policy `outbound-access` de Strapi: host `*.lindo.la`, path `*` (la de `api.github.com` no cambia).
- `/_v/deploy`: header `X-Deploy-Token` contra el setting `deployToken`; **falla cerrado** si el setting falta o está vacío; respuesta 401 con body `{ success: false, error: 'Unauthorized' }`, igual que reconcile; se verifica antes de leer el body, Strapi o GitHub.
- Vendor de product-summary: `process.env.VTEX_APP_VENDOR`, con `lindo` si no viene. No importar `@vtex/api` en ese código (al cargarse deja un timer abierto en Jest; ver `deploy.test.ts`).
- Versión **0.3.0**, la pone `scripts/release-app.sh` del theme (`NEW=0.3.0`); no se edita `version` a mano.
- Nunca escribir tokens reales en código, docs, commits ni Trello (`<deployToken>`).
- Trabajo en worktree `--no-track` `feat/builder-generico` (skill `flujo-tarea-vtex`); gate de calidad: `bash lint.sh` (eslint + tsc + jest) en la raíz del Builder.

## Review Focus

1. `githubRepository` guardado vacío (el admin guarda `""` al borrar el campo) → tiene que usar el default, no un repo `""`. Test en Task 2.
2. Request sin token y con body inválido → 401, no 400: la autorización va antes de parsear el body. Test en Task 1.
3. El token no aparece en logs ni en la respuesta del 401. Test en Task 1.
4. `VTEX_APP_VENDOR` ausente (tests, local) → `lindo.product-summary`, como hoy. Test en Task 3.
5. Variable de Jenkins sin definir → el job falla con un mensaje claro antes de hacer el POST, no le pega a `null`. Verificación manual en Task 5.

---

### Task 0: Worktree y workspace

- [ ] **Step 1:** desde el checkout principal del Builder (en `staging`, limpio):
  ```sh
  git -C lindo-vtexio-store-theme-builder fetch origin
  git -C lindo-vtexio-store-theme-builder worktree add --no-track -b feat/builder-generico ../lindo-vtexio-store-theme-builder--generico origin/staging
  git -C ../lindo-vtexio-store-theme-builder--generico push -u origin feat/builder-generico
  ```
  Expected: `git status -sb` muestra `## feat/builder-generico...origin/feat/builder-generico`.
- [ ] **Step 2:** `cd node && yarn install --frozen-lockfile` y en la raíz `yarn install`; `bash lint.sh` pasa en verde antes de tocar nada.

### Task 1: Token en `/_v/deploy` con el helper compartido

**Files:**
- Create: `node/utils/sharedSecret.ts`
- Modify: `node/middlewares/reconcile.ts` (sacar `secretsMatch` y el cuerpo de `assertAuthorized`), `node/middlewares/deploy.ts`, `node/utils/SettingsHelper.ts` (`AppSettings.deployToken?: string`)
- Modify: `node/__tests__/helpers/github-context.ts` (export `TEST_DEPLOY_TOKEN = 'deploy-token-de-test'`; settings mockeados con `deployToken`; headers por defecto con `x-reconcile-token` **y** `x-deploy-token`)
- Test: `node/middlewares/__tests__/deploy.test.ts` (bloque nuevo `deploy — autorización`), `node/utils/__tests__/sharedSecret.test.ts`

**Interfaces:**
- Produces: `assertSharedSecret(ctx: Context, opts: { setting: 'reconcileToken' | 'deployToken'; header: string; label: string }): Promise<void>` — tira `UnauthorizedError` si el setting falta/vacío (log `error`) o el header no coincide (log `warn`); compara con `secretsMatch(provided: string, expected: string): boolean` (SHA-256 + `timingSafeEqual`, movida tal cual desde reconcile). `export const DEPLOY_TOKEN_HEADER = 'x-deploy-token'` en `deploy.ts`.

- [ ] **Step 1: tests que fallan** en `deploy.test.ts`, `describe('deploy — autorización')`, con `it.each` como el de reconcile: `['sin el header', {}]`, `['con un token incorrecto', { 'x-deploy-token': 'otra-cosa' }]`, `['con el token vacío', { 'x-deploy-token': '' }]` → `ctx.status === 401`, `ctx.body` igual a `{ success: false, error: 'Unauthorized' }`, `github.commitFiles`, `github.getFileContent` y `StrapiConfigService.getConfig` sin llamar. Más:
  - `'responde 401 si falta el setting deployToken'`: settings sin `deployToken`, header correcto → 401 y `logger.error` llamado.
  - `'responde 401 antes de leer un body inválido'`: sin header y `req` que emite `'no es json'` → 401 (no 400).
  - `'no escribe el token en los logs'`: con header incorrecto, ningún argumento de `logger.warn/error` contiene `TEST_DEPLOY_TOKEN` ni `'otra-cosa'`.
  - Los tests existentes de deploy siguen pasando sin cambios (el helper ya manda el header por defecto).
- [ ] **Step 2:** `cd node && npx jest middlewares/__tests__/deploy.test.ts` → FAIL (deploy hoy responde 200/400 sin token).
- [ ] **Step 3:** `utils/sharedSecret.ts` con `secretsMatch` y `assertSharedSecret`; `reconcile.ts` llama `assertSharedSecret(ctx, { setting: 'reconcileToken', header: RECONCILE_TOKEN_HEADER, label: 'reconcile' })` (mismos mensajes de log que hoy, con el label); `deploy.ts` llama `assertSharedSecret(ctx, { setting: 'deployToken', header: DEPLOY_TOKEN_HEADER, label: 'deploy' })` **como primera línea del `try`**, y en el `catch` propaga `err.status` también para `UnauthorizedError`.
- [ ] **Step 4:** test unitario `sharedSecret.test.ts`: `secretsMatch('a','a') === true`, `secretsMatch('a','b') === false`, `secretsMatch('', 'a') === false`, largos distintos no tiran.
- [ ] **Step 5:** `bash lint.sh` → verde (incluye `reconcile.test.ts` sin cambios).
- [ ] **Step 6: Commit** `git commit -m "Requires X-Deploy-Token on /_v/deploy, sharing reconcile's secret check"`

### Task 2: Repo destino por setting

**Files:**
- Modify: `node/env.ts` (borrar `GIT_REPOSITORY`; agregar `DEFAULT_GIT_REPOSITORY: 'lindo-vtexio-store-theme'`)
- Modify: `node/clients/github.ts` (campo `private repository = ''`; los ~8 `ENV.GIT_REPOSITORY ?? ''` pasan a `this.repository`; sin el fallback `'main'`)
- Modify: `node/utils/github.helper.ts`, `node/utils/SettingsHelper.ts` (`githubRepository?: string`)
- Test: `node/utils/__tests__/github.helper.test.ts`

**Interfaces:**
- Produces: `GitHubClient.init(token: string, branch: string, repository: string): Promise<void>`. `initGitHubClient(ctx)` sin cambios de firma; resuelve `repository = (await settings.getSetting('githubRepository'))?.trim() || ENV.DEFAULT_GIT_REPOSITORY`.

- [ ] **Step 1: tests que fallan** (ctx mínimo con `clients.apps.getAppSettings` y `clients.github.init` mockeados):
  - `'usa githubRepository de los settings'` → `init` llamado con `('token', 'staging', 'lindo-vtexio-modomarket-theme')`.
  - `'sin githubRepository usa el repo de lindoqa'` → `(…, 'lindo-vtexio-store-theme')`.
  - `'githubRepository vacío o con espacios usa el default'` (`''` y `'  '`) → default.
  - `'sigue exigiendo token y rama'` → rechaza con `Missing required setting: githubBranchName`.
- [ ] **Step 2:** `npx jest utils/__tests__/github.helper.test.ts` → FAIL.
- [ ] **Step 3:** implementar; `tsc` debe obligar a actualizar cualquier otro llamado a `init`.
- [ ] **Step 4:** `bash lint.sh` → verde.
- [ ] **Step 5: Commit** `git commit -m "Reads the target theme repository from the githubRepository setting"`

### Task 3: Vendor de product-summary desde el Builder

**Files:**
- Create: `node/utils/appVendor.ts`
- Modify: `node/middlewares/strategies/layout/home-page/ClusterBlockProcessor.ts`
- Test: `node/middlewares/strategies/layout/home-page/__tests__/ClusterBlockProcessor.test.ts`

**Interfaces:**
- Produces: `appVendor(): string` → `process.env.VTEX_APP_VENDOR || 'lindo'` (leído en cada llamada, no al importar, para poder testearlo).

- [ ] **Step 1: tests que fallan:** con `process.env.VTEX_APP_VENDOR = 'lindola'` (restaurar en `afterEach`), el bloque generado es `lindola.product-summary:list-context.product-list#cluster-1` y `blocks` contiene `lindola.product-summary:product-summary.shelf#cluster`; sin la variable, `lindo.product-summary:…` (los tests actuales ya lo cubren: no cambiarlos).
- [ ] **Step 2:** `npx jest ClusterBlockProcessor` → FAIL en el caso `lindola`.
- [ ] **Step 3:** reemplazar la constante por `${appVendor()}.product-summary` dentro de `process`; mantener el comentario de por qué va el prefijo.
- [ ] **Step 4:** `bash lint.sh` → verde.
- [ ] **Step 5: Commit** `git commit -m "Takes the product-summary vendor from the Builder's own vendor"`

### Task 4: Manifest y README

**Files:** `manifest.json`, `README.md`

- [ ] **Step 1:** policy `outbound-access` `ioadmin.lindo.la` → `*.lindo.la`.
- [ ] **Step 2:** `settingsSchema`: `githubRepository` (title `GITHUB Repository`, description: repo del store theme de esta cuenta dentro de `lindoSoftware`; vacío = `lindo-vtexio-store-theme`) y `deployToken` (title `Deploy Token`, description como la de `reconcileToken`, header `X-Deploy-Token`, sin él el endpoint rechaza todo).
- [ ] **Step 3:** README: tabla de settings con los dos nuevos; sección de `/_v/deploy` con el header y un `curl` con `<deployToken>`; reemplazar la justificación vieja "`/_v/deploy` no lleva token…" (≈ línea 285) por el estado nuevo; nota "Strapi tiene que colgar de `*.lindo.la`"; sección corta "Instalar en otra cuenta" (settings a cargar y Jenkins con `BUILDER_DEPLOY_URL` / `BUILDER_RECONCILE_URL`). Marcar el hallazgo `2026-09-22-deploy-endpoint-sin-autenticacion.md` como **Estado: resuelto en 0.3.0**.
- [ ] **Step 4:** `vtex link --no-watch` en el workspace `storethemebuilder` de lindoqa (`vtex whoami` antes) → compila; si VTEX rechaza el host comodín, frenar y avisar a Ruben (cambia la decisión de Strapi).
- [ ] **Step 5: Commit** `git commit -m "Allows any Strapi under *.lindo.la and documents the per-account setup"`

### Task 5: Jenkins sin URLs fijas (repo `lindo-vtexio-strapi-coco`)

Worktree propio: `git -C lindo-vtexio-strapi-coco worktree add --no-track -b feat/builder-generico ../lindo-vtexio-strapi-coco--generico origin/staging` (+ push `-u`).

**Files:** `jenkinsfile`, `jenkinsfile.reconcile`, `docker-compose.dev.yml` (servicio `jenkins`: `environment` con `BUILDER_DEPLOY_URL` y `BUILDER_RECONCILE_URL` desde `.env`), `.env.example`, `README.md`

- [ ] **Step 1:** `jenkinsfile`: `API_POST_URL = "${env.BUILDER_DEPLOY_URL ?: ''}"`; primera instrucción del stage: si está vacío, `error('Falta BUILDER_DEPLOY_URL en el entorno de Jenkins')`. El `httpRequest` va dentro de `withCredentials([string(credentialsId: 'deploy-token', variable: 'DEPLOY_TOKEN')])` con `customHeaders: [[name: 'X-Deploy-Token', value: DEPLOY_TOKEN, maskValue: true]]`, igual que reconcile.
- [ ] **Step 2:** `jenkinsfile.reconcile`: lo mismo con `BUILDER_RECONCILE_URL` (deja de apuntar a `release20260923--lindoqa`).
- [ ] **Step 3:** `.env.example` con las dos variables (valores de ejemplo `https://<cuenta>.myvtex.com/_v/deploy`) y README: alta de la credencial `deploy-token` (secret text, mismo valor que el setting `deployToken`), que los scripts se pegan a mano en los jobs, y que la 0.2.3 ignora el header (se puede activar antes del deploy).
- [ ] **Step 4:** verificación: `docker compose -f docker-compose.dev.yml config` muestra las variables en `jenkins`; en el Jenkins local, job con la variable vacía → falla con el mensaje del Step 1 sin hacer el POST.
- [ ] **Step 5: Commit** `git commit -m "Reads the Builder URLs from the environment and sends X-Deploy-Token"`

### Task 6: QA, candidata y publicación (controlador + Ruben)

- [ ] **Step 1 (link):** workspace `storethemebuilder` de lindoqa con el worktree linkeado; settings de ese workspace: `githubBranchName` = rama de prueba del theme (p. ej. `qa/builder-generico`, creada desde `staging`), `deployToken` = valor de prueba. `curl -X POST https://storethemebuilder--lindoqa.myvtex.com/_v/deploy -d '{"section":"navbar"}'` sin header → 401; con `-H 'X-Deploy-Token: <deployToken>'` → 200 y commit en la rama de prueba (no en `staging`).
- [ ] **Step 2 (OK de Ruben)** a lo probado. Push de las ramas.
- [ ] **Step 3 (candidata):** `DEPLOY=no NEW=0.3.0 scripts/release-app.sh store-theme-builder` (logueado en `lindo`, desde la rama); instalar en `preprod` de lindoqa; repetir los dos `curl` contra `preprod--lindoqa.myvtex.com`.
- [ ] **Step 4:** Jenkins de lindoqa: variables + credencial `deploy-token` y scripts nuevos pegados en los jobs; un publish de Strapi sigue andando contra la 0.2.3 de master.
- [ ] **Step 5 (OK de Ruben para producción):** PRs `feat/builder-generico` → `staging` en los dos repos; deploy de la 0.3.0 (`NEW=0.3.0 scripts/release-app.sh store-theme-builder`) y en el mismo momento `deployToken` en los settings de master de lindoqa (`vtex ls` confirma 0.3.0).
- [ ] **Step 6 (smoke):** un cambio real en Strapi de lindoqa llega a `staging` del theme; reconcile manual responde 200.
- [ ] **Step 7:** card 648 tildada; borrar workspace `storethemebuilder`, worktrees y rama de prueba del theme.
