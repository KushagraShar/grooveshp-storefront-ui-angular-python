# Architecture

The storefront is one application that serves every store of the GrooveShop platform, each on its own domain. It has two parts:

- **`backend/`**: FastAPI, Python 3.12. The only server a browser talks to.
- **`frontend/`**: Angular 22, TypeScript. It draws the pages, first on a server of its own, then in the browser.

Behind them stands the platform's Django API, which holds all data. It is a service of its own and not part of this project, as
it was not part of the Nuxt project. For the way from Nuxt to here, see [Migration.md](Migration.md).

## 1. The whole picture

```mermaid
flowchart LR
  Browser -->|every request| Gateway["FastAPI gateway<br/>port 3000"]
  Gateway -->|a page to draw| SSR["Angular render server<br/>port 4000"]
  SSR -->|the page's own API calls| Gateway
  Gateway --> Redis[(Redis<br/>page and data cache)]
  Gateway -->|all data| Django["Django API"]
  Browser -->|pictures| Media["Media stream"]
  Browser -->|live notifications| Django
  Browser -->|chat, editor assistant| Agent["Agent gateway"]
```

| What is asked for | Who answers |
|---|---|
| `/api/**`, `/auth/**` | FastAPI routes, most of them calls to Django with checks around them |
| `robots.txt`, sitemaps, RSS, `llms.txt`, `.md` twins of pages, web manifest | FastAPI (`backend/app/routes/documents`, `backend/app/seo`) |
| Scripts, styles, fonts, icons, resized pictures (`/_ipx`) | FastAPI (`backend/app/gateway/static_files.py`, `backend/app/routes/images.py`); built files in Brotli or gzip, packed once by `backend/scripts/compress_assets.py` |
| Everything else | A page: from the page cache, or drawn by Angular |

### Why FastAPI stands in front, and not Angular

The cache keys that Django purges by, the session cookies, the content policy and the rules for robots all belong to the origin
the browser sees. With one server in front they stay in one place. The Angular server has one job, to turn an address and a
context into HTML, and it refuses anyone but its gateway.

## 2. The life of a page

1. **Middleware** (`backend/app/middleware`, in the order of `MIDDLEWARE`): finds the store by the host, the language by the path,
   the kind of device; redirects old addresses; sets the content policy and the robots rule. What a step learns it puts on the
   `RequestContext`.
2. **Page cache** (`backend/app/gateway/pages.py`): pages that are the same for everyone (home, products, blog, information pages) are
   stored per store, language and kind of device. They are drawn for nobody in particular: no session, no cart. A stale one is
   served while a new one is drawn.
3. **Drawing** (`backend/app/gateway/ssr.py` → `frontend/src/server.ts`): the gateway sends the address with one header,
   `x-storefront-context`, which holds the store, the language, the session as the browser may know it and the public settings.
   Angular draws the page and fetches the page's data from the gateway, with a secret that proves who is asking.
4. **Finishing** (`backend/app/gateway/html.py`): the store's colours and fonts go into the head, and every script gets the nonce of
   the content policy.
5. **In the browser** Angular takes the server's HTML over (hydration). Data the server fetched travels with the page and is not
   fetched again. Heavy or rarely used parts, among them the page builder's sections below the screen, go live only when they are
   seen or touched (`@defer (…; hydrate on …)`). Until then they keep what the server drew. A part whose data can change before
   that, for example with the language, also names it: `hydrate when changed()`, with `hasChanged` of `core/reactivity.ts`.
6. **The visitor's own parts** (cart, account, favourites) are filled in after that, so a cached page never shows another visitor's.

If the Angular server is down, cached pages are still served, and other addresses get the empty document that draws itself in the
browser, with its context from `GET /api/_context`.

## 3. Backend

```
backend/app/
├── main.py          builds the app and collects the routes; a module with a `router` needs no registration
├── settings.py      environment variables (documented in `.env.example`)
├── gateway/         pages: cache, drawing, finishing, errors, static files
├── middleware/      one file per step, in a fixed order
├── api/             /api routes, one folder per subject (cart, checkout, blog, builder, account …)
├── routes/          other addresses: sign-in with Google or Facebook, payment returns, SEO documents, health
├── core/            what the routes share: Django client, sessions, cache, errors, validation, logging
├── builder/         page builder: checks documents, resolves their data, versions and publishing
├── texts/           the texts a store may change
├── seo/             sitemaps, RSS, robots, markdown twins
├── schemas/         request and answer models; `django.py` and `allauth.py` are generated
├── shared/          constants, rules and the theme, which must say the same as `frontend/src/app/shared`
└── data/            files made from the frontend: block catalogue, texts, icons, fonts
```

**A route** checks its input with a Pydantic model, calls Django through `core/backend_fetch.py`, and answers with checked data:

- `backend_fetch` adds the store, the language and the visitor's identity, and keeps to a time budget.
- `core/cached.py` stores answers with a fresh time and a stale time.
- An `HttpError` anywhere becomes the JSON error the frontend expects. For a page it becomes the error page.

**Sessions** live in one encrypted cookie (`core/sealed_cookie.py`), bound to one host. Tokens of Django never reach the browser.

**Generated files.** `backend/openapi/schema.json` describes Django's API. `scripts/generate_schemas.py` makes the Pydantic models from it.

## 4. Frontend

```
frontend/src/
├── server.ts        the render server
├── main.ts, main.server.ts, index.html
├── styles/          Tailwind entry, design tokens, fonts, a design's own colours (`tenants/`)
└── app/
    ├── pages/       thin shells: route settings and which body to draw
    ├── layouts/     the frame around a page (default, checkout, sign-in, builder)
    ├── middleware/  guards that run before a page (sign-in needed, feature switched off …)
    ├── components/  what a visitor sees
    │   ├── storefront/     the bodies of the pages
    │   ├── page-section/   the sections and elements of the page builder
    │   └── variants/       a store's own design: `webside/`, `ekfyseosfyteias/`
    ├── blocks/      one definition per block of the page builder: settings, defaults, texts
    ├── builder/     the page editor: canvas, forms
    ├── composables/ logic used by several components (`use-*.ts`)
    ├── stores/      state of the whole app: cart, user, store, editor
    ├── plugins/     run once at the start: session, analytics, error reports …
    ├── ui/          the component library: buttons, fields, dialogs, menus, tables, editor
    ├── core/        what the app stands on: routing, data fetching, head, texts, pictures, cookies
    ├── shared/      types, schemas and rules shared by all of the app
    └── i18n/        global texts, Greek and English; a component's own lie beside it (`*.i18n.ts`)
```

### Conventions

- **Standalone components, signals, no zone.js.** Inputs are `input()`, state is `signal()`, what follows from it is `computed()`.
- **`setup(() => …)`** is a component's logic in one function, run once its inputs are there. Templates read the result as `vm`.
- **Files are named in kebab case** and lie together: `cart.ts`, `cart.html`, `cart.i18n.ts`.
- **Imports go one way**: `components` → `composables` → `stores` → `core`, `shared`. `ui` knows nothing of shops.
- **A slot is a template marked `uiSlot="name"`.** The component that takes it starts its template with `<ng-content select="[uiSlot]" />`.
  Without that line a slot given inside an `@if` has no place in the server's page, and the browser draws that part a second time.
- **Import a library component from its own file** (`@ui/button/button`), and Zod as `import * as z from 'zod'`. One file that
  exports everything would put everything into the script each page loads first.
- **`shared/openapi*/` is generated**: `npm run openapi-ts` writes the types and Zod schemas from the API descriptions, each schema
  so that a page which does not use it does not load it.

### Component elements that take no part in the layout

An Angular component always has an element of its own around its template. Written naively that breaks flex and grid layouts
and selectors such as `> *`. So every component here has the attribute `data-host`:

- `styles/hosts.css` gives it `display: contents`: no box.
- `postcss/see-through-hosts.mjs` rewrites the selectors of Tailwind utilities (`space-y-*`, `*:…`, `first:` …) to look through it.
- `postcss/band-neighbours.mjs` does it for page sections that react to the one above them.
- `core/void-hosts.ts` marks the components that draw nothing with `data-void`, so that they count neither as first nor as last
  child. The server marks the page it sends, an observer in the browser keeps the marks right.
- `core/host-visibility.ts` lets an `IntersectionObserver` see such an element, which `@defer (hydrate on viewport)` relies on.

**Keep these selectors cheap.** The rewritten selectors are tried on every element of a page. A `:has()` that any element could
satisfy (`:has(*)`, `:has(:not(…))`) makes the browser restyle the whole page after each change: this is why `data-void` is an
attribute and not a question in CSS.

For the same reason `<source>` elements are drawn by `UiImage` itself: browsers want the `<img>` directly in its `<picture>`.

### Class names and design tokens

`ui/theme/*.ts` holds the classes of each library component by variant and size (tailwind-variants), `ui.config.ts` what the
storefront changes of them. Colours, radii and fonts are CSS variables. The server writes a store's own values into the page's head
(`backend/app/builder/theme_head.py`), so one stylesheet serves all stores.

### Icons

An icon is a class, `i-lucide:truck`, whose rule holds the drawing. `ui/icon/icon-registry.ts` writes the rule when an icon is first
used, so a page carries only the icons on it. The drawings of the app's own icons are in `ui/icon/icon-bundle.ts`, those a store chose in
the page builder come with the page's data (`utils/icon-drawings.ts`), any other comes from `/api/icons`.

### From one page to the next

`core/routing` runs the guards, then draws the next page out of sight while the old one stays on screen, and swaps them once the new
one has its data (`core/suspense.ts`). When the next page has another layout, that is made out of sight as well
(`core/routing/layout-outlet.ts`). `onMounted` waits for the swap, so code that measures the page finds it.

## 5. Stores and designs

`GET /api/v1/tenant/resolve` of Django says which store a host is, and with it the colours, languages, features and the **design**.

| Design | Where | Drawn for |
|---|---|---|
| Default (“volt”) | `components/storefront`, `components/chrome` … | every store without its own |
| Webside | `components/variants/webside` | the store `webside` |
| Ekfyseosfyteias | `components/variants/ekfyseosfyteias` | the store `ekfyseosfyteias` |

- `utils/variant-registry.ts` finds the body of a page, or a part of its frame, for a design; the default stands in for what a design lacks.
- `utils/component-registry.ts` does it for sections of the page builder.
- Every entry is a script of its own: no store downloads another one's design.
- A design changes only what is drawn. Routes, guards and data are the same for all.

## 6. Page builder

A page a store has edited is a **document**: a tree of blocks with settings, kept by Django.

1. `frontend/src/app/blocks/*.block.ts` define the blocks. They are the source: `backend/app/data/block_*.json` are made from them, and
   the test `tests/unit/app/builder/backend-catalogue.spec.ts` fails when the two differ.
2. `backend/app/builder` checks documents against the definitions, brings old ones up to date and fetches the data that blocks name
   (products of a category, latest posts).
3. `components/page-section/renderer.ts` draws the sections. A section that fails is left out and reported; the page stays.
4. The **editor** (`/_builder`, staff only) shows the page in a frame and talks to it by messages (`builder/canvas`). It saves drafts,
   keeps versions, shows who else is editing, and publishes.

## 7. Data and state in the browser

- `core/async-data.ts` (`useAsyncData`, `useFetch`) fetches on the server and hands the result to the browser with the page.
  Two that name the same key share one answer. When the key changes, the old answer stays in sight until the new one is there.
- `core/http.ts` is the HTTP client. On the server it calls the gateway inside the cluster, in the visitor's name.
- `core/store.ts` (`defineStore`) makes one instance of a store per application, which on the server means per request. Its signals
  travel to the browser with the page, so a store knows from the first moment what the server knew.
- When something changes that several readers of one key watch, the data is fetched once for all of them.
- On the server many pages are drawn at the same time. No module keeps state of its own; everything hangs on the application's
  injector, found through `AsyncLocalStorage`.

## 8. Security

- A content policy with a nonce per page; no inline scripts without it, no `eval`. A page from the cache has no nonce and lists its hosts.
- Session cookies are encrypted, `HttpOnly`, bound to one host. The cache never stores a page drawn for a known visitor.
- Stores' own HTML is cleaned with DOMPurify, on the server and in the browser.
- The Angular server answers only with the gateway's context header, and listens to its own machine alone by default.
- Logs leave out secrets: e-mail addresses, tokens and reset keys (`core/client_event_redaction.py`).
- Rate limits on what anyone can call (`core/rate_limit.py`); idempotency keys on orders.

## 9. Tests

| Where | What | Run |
|---|---|---|
| `backend/tests` | routes, cache, sessions, policy; golden files recorded from the original server | `pytest` |
| `frontend/tests` | logic, block definitions, theme tokens in every design and colour scheme | `npm test` |
| `tools/mock-django` | an in-memory Django for development, held to the API description | `pytest tests` |
| `tools/parity` | the original and this storefront side by side: HTML, CSS and what a visitor does | see each file's head |
| `tools/gallery` | every library component on a page, drawn by a server and taken over | see its head |

`npm run lint` holds the original's project rules, such as fetching only through `$api`, besides those of ESLint and Angular.

## 10. Deployment

`docker/Dockerfile` builds two images from one Angular build, so pages, the scripts they name and the server that caches them always
belong together. `docker/compose.yaml` starts both with Redis. Only the backend's port is public. The settings are explained in
`backend/.env.example`; `SSR_SECRET` must be the same on both sides.

`docker/platform` is for a developer's machine: the platform's published Django API and media stream with their database, queue and
search, filled with the platform's own demo store. `start.mjs` there starts it and the storefront. The storefront starts first, since
the platform asks it which blocks a page may have while it fills the store.

`deploy/vercel` makes one image of everything, for a host that runs a single container. `serve.py` starts the render server and a data
service in it, both for its own machine alone, and the storefront's server on the public port. The data service (`demo_store/`) stands
in for Django: it answers from a recording of the platform's demo store.

On Vercel (<https://storefront-angular-python.vercel.app>) several copies of that image run side by side. Files that never change are
served by Vercel's network, not by a container. What visitors do is shared through a small private function (`memory/`) that keeps it in
Vercel's runtime cache; the data service reads it before a call that is about a visitor, and hands its own changes on.
