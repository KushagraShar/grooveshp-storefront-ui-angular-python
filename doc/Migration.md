# Migration: from Nuxt and Node to Angular and Python

This document says what became what, how it was done, how it was checked, and where the result differs from the original.
How the new storefront works is in [architecture.md](architecture.md).

| | Original | Migrated |
|---|---|---|
| Project | `grooveshop-storefront-ui-node-nuxt` | this one |
| Frontend | Nuxt 4.7, Vue 3.5, Nuxt UI 4 | Angular 22: standalone components, signals, no zone.js |
| Backend | Nitro (Node), 288 API and other routes | FastAPI, Python 3.12, the same routes |
| Drawing pages on the server | Nuxt | Angular's own server rendering, behind FastAPI |
| Styling | Tailwind CSS 4, Nuxt UI themes | Tailwind CSS 4, the same themes and tokens |
| State | Pinia | signal stores (`core/store.ts`) |
| Validation | Zod, generated from OpenAPI | Zod in the browser, Pydantic on the server, from the same OpenAPI files |
| Cache | Redis through Nitro | Redis through `core/cached.py`, with the same keys |

**Not migrated, because it was never part of the project:** the Django API, the media stream (pictures) and the agent gateway (chat).
Both storefronts are clients of these services. The “Node backend” of the original is the layer between the browser and them, and
that layer is what Python has taken over.

## 1. Rules of the migration

1. Every page, feature, setting and text of the original exists here.
2. It looks and behaves the same: same markup where it can be, same class names, same design tokens, fonts, icons and pictures.
3. It talks to the platform the same way: same API routes and answers, same cookies, same cache keys (Django purges by them), same
   environment variables. The original's `.env` works unchanged.
4. It reads as Angular and as Python, not as translated Vue.

## 2. What became what

### Frontend

| Nuxt / Vue | Here |
|---|---|
| `app/pages/**/*.vue` (84 files) | `frontend/src/app/pages/**`, listed in `page-table.ts` |
| `app/components/**/*.vue` (786) | `frontend/src/app/components/**`: `cart.ts` + `cart.html` + `cart.i18n.ts` |
| `app/layouts`, `app/middleware`, `app/plugins` | folders of the same name; run by `core/routing` and `core/app-context.ts` |
| `app/composables/useX.ts` | `composables/use-x.ts` |
| `app/stores` (Pinia) | `stores`, with `defineStore` of `core/store.ts` |
| `app/blocks/*.block.ts` | `blocks/*.block.ts`, unchanged in content |
| `shared/**` | `frontend/src/app/shared/**`, and `backend/app/shared/**` for what the server needs |
| `i18n/locales`, `<i18n>` blocks | `i18n`, `*.i18n.ts` beside each component |
| Nuxt UI, Reka UI, vaul-vue | `ui/`: a component library of its own, with Nuxt UI's themes |
| `<script setup>` | `setup(() => …)` in the class; the template reads it as `vm` |
| `ref`, `computed`, `watch` | `signal`, `computed`, `watch` of `core/reactivity.ts` |
| `v-model` | `[(name)]` |
| `v-if`, `v-for`, slots | `@if`, `@for`, `<ng-template uiSlot="…">` |
| `<component :is>` | `<ng-container [uiDynamic]="…">` |
| `useAsyncData`, `useFetch`, `useState`, `useHead` … | the same names in `core/` |
| `<LazyX hydrate-on-visible>` | `@defer (on immediate; hydrate on viewport)`, with `hydrate when …` where its data can change before |
| `<Suspense>`, `<NuxtErrorBoundary>` | `ui-suspense`, `ui-error-boundary` |
| `<NuxtImg>`, `<picture>` | `ui-image` |

### Backend

| Nitro | Here |
|---|---|
| `server/api/**` (one file per route) | `backend/app/api/**` (one router per subject) |
| `server/routes/**` | `backend/app/routes/**` |
| `server/middleware/*` | `backend/app/middleware/*`, in the order of `MIDDLEWARE` |
| `server/utils/*` | `backend/app/core/*` |
| `server/plugins/*` | `backend/app/gateway/*`, `backend/app/core/log.py` |
| `routeRules`, page cache | `backend/app/gateway/{route_rules,pages}.py` |
| `nuxt-auth-utils` | `core/{sealed_cookie,user_session,oauth_client}.py` |
| `@nuxtjs/sitemap`, `@nuxtjs/robots`, RSS, `nuxt-ai-ready` | `backend/app/seo/**` |
| `@nuxt/image` (ipx), `@nuxt/icon`, `@nuxt/fonts` | `routes/images.py`, `api/icons.py`, `routes/documents/fonts.py` |
| Zod request schemas | `backend/app/schemas/**` |

### Assets, fonts, tokens

- `public/` and `app/assets/` are copied unchanged. `tools/extract-assets` lists them.
- Fonts are the same files, with the same font faces, served from `/_fonts`.
- Tokens, font stacks and colour schemes are the original's CSS. A test compares every token with the values that the original's own
  test holds: 3 stores × 2 designs × 2 colour schemes.
- Icons are the same Lucide, Heroicons and brand icons, at the original's versions.

## 3. How it was done

1. **Reading.** Every folder of the original was read and turned into a list of routes, features and rules.
2. **A stand-in for Django** (`tools/mock-django`) with made-up data. Both storefronts run against it, so the same input gives comparable
   output, including cases a real store seldom has. At the end both also ran on the platform's real API (`docker/platform`).
3. **The backend**, written by hand in four parts. The original's own modules recorded “golden” answers, which the Python tests must match.
4. **The component library**, written by hand: forms, overlays, display, rich components.
5. **A converter** (`tools/vue-to-angular`) for the pages, components, composables and stores. It reads the original with the Vue and
   TypeScript compilers, so it knows the type of every expression, and writes Angular code.
6. **Repair by hand** of what a converter cannot know, until the type check had no error.
7. **Comparing** both storefronts: HTML, stylesheets, screenshots, and what a visitor does step by step. Each difference was either
   fixed or is listed below.

## 4. Decisions worth knowing

- **FastAPI is the public server, Angular draws behind it.** So cookies, cache keys and policies stay in one place. See architecture.md.
- **Component elements are transparent.** Angular puts an element around each component, Vue does not. Two PostCSS plugins make the
  original's class names work through them.
- **A library of our own instead of Angular Material.** The look had to be Nuxt UI's to the pixel, and so had keyboard behaviour.
- **Names stay recognisable.** `useCartStore` is still `useCartStore`, so both projects can be read side by side.
- **Ids are handed over.** The server leaves a component's generated ids on its element (`data-ids`); parts of the page go live in
  another order than they were drawn, so counting again would give others.

## 5. How it was checked

| Check | Result |
|---|---|
| Unit tests of the frontend, most of them the original's own | 5,556 passed |
| Tests of the backend | 2,560 passed |
| Backend answers against the original's recorded ones | routes 311 of 311 equal; the Markdown versions of pages (`.md`) 43 of 46 |
| Type check, ESLint, Ruff | no findings |
| **On the platform's real API** (`docker/platform`), 39 pages of the demo store, signed in and signed out | same status, title, words and height as the original. By pixel the same but for the logo (the original's security policy blocks it at this local address), the times of the sessions, and the edge of two avatars |
| Placing an order there as a guest and signed in, with a coupon and a free gift | works, with the e-mails, the live notification and the order history |
| On the stand-in (`tools/mock-django`): screenshots in the three designs, two languages, desktop and phone | 381 of 476 the same, about 50 more one pixel apart. Of the others, some have been fixed since and not all were taken again |
| What a visitor does, 20 journeys in each design, compared step by step | only the differences of section 6, and a tick set within milliseconds of a form appearing, which is lost. After the last changes the 20 journeys were repeated in the first design, and part of them in the other two |

Measured on a page load as on a phone, with the processor slowed down four times: 609 KB of scripts on the start page (original 592 KB).
On a desktop the page reacts to its first key after about 1.05 s, the original's after 0.75 s.

**Not checked:** Safari and Firefox, touch screens, right-to-left languages, card payments, sign-in with Google or Facebook, courier
connections, the map of a store's places, the chat (its service is not public), and the project's own Docker images, which have not been built.

## 6. Where it differs

### On purpose

| What | Original | Here | Why |
|---|---|---|---|
| Error pages | `robots: index, follow` | `noindex` | The original lets search engines index 404 pages |
| Session of a failed sign-in with Google or Facebook | logged without a reason | logged with provider and reason, never a token | Support |
| Icons | bundled and `/api/_nuxt_icon` | `/api/icons` | No Nuxt here |
| A fallback page | status 503 inside the server | a header between the two servers | Two processes instead of one |
| Another domain of the store, with `DEV="true"` | 301 to `https://` | 302 to `http://` on the same port | A developer's machine has no https |
| Settings of Nuxt DevTools | in the development content policy | left out | No DevTools here |
| `aria-*` of closed menus | in the server's HTML | set in the browser | No effect before the page is live |

### Small differences of the backend

- A token in an address that holds an encoded slash (`%2F`) is a 404 here and a 400 there. Real tokens have none.
- Answers to a bad request name fields and reasons, without Zod's internal details.
- `HEAD /rss.xml` answers 200 (404 there). Redirects have no HTML body.
- Resized pictures: only the operations the shop uses, no animated GIFs; SVGs are passed through.
- `/llms.txt` is built from hourly lists instead of being kept for ten minutes.

### Small differences of the frontend

- Going from page to page, data comes from the same API routes as everywhere. Nuxt fetches a copy of the page's data
  (`_payload.json`) instead.
- After a change of filter, sort order or page a list shows that it loads only once the answer takes longer than 0.3 seconds.
- Opening the filters on a phone moves the keyboard's focus into them, as every other dialog does. The original leaves it on the
  button.
- Closing the menu of a phone puts the focus back on its button.
- Raw HTML of a store (a description, terms) is written once more when the page becomes live, with the same content. Angular does that.

### Not carried over

| What | Why |
|---|---|
| `scripts/warm-cache.mjs` | Belongs to the platform's Kubernetes deployment |
| CI workflows, release automation, coverage badges | Tied to the original's repository |
| `/api/_internal/swr-tenant-probe` | A probe for the original's build, 404 in production there |
| `_payload.json` addresses | Nuxt's own format |
| Unused code: `PageWrapper`, `Error.vue`, `Blog/TagsList`, `Blog/PostsCarousel`, `UiPicture` and library options that nothing uses | No page draws them |

## 7. Taking it into use

1. **Permission.** The original's licence (PolyForm Strict 1.0.0) allows neither distribution nor new works based on the software. Ask its
   author first.
2. **Settings.** The original's variables work under their old names. New ones: `SSR_ORIGIN` and `SSR_SECRET`.
3. **Two processes instead of one.** `docker/Dockerfile` builds both images from one build; they must be deployed together.
4. **Cache.** Page keys keep their format, so Django's purge calls work without a change. Use another Redis database while both run.
5. **Sessions.** Cookies are sealed differently, so shoppers sign in once more. Carts of signed-in shoppers are kept by Django.
6. **Try first** a real payment provider in test mode and a real Google sign-in. The Django API has been tried, these have not.

## 8. Keeping it up to date

- **API changed:** put the new `schema.json` into `backend/openapi/`, run `backend/scripts/generate_schemas.py`, and `npm run openapi-ts` in
  `frontend/`.
- **A block of the page builder changed:** edit `frontend/src/app/blocks`, then
  `npm test -- tests/unit/app/builder/backend-catalogue.spec.ts -u` writes the backend's copy.
- **Compare with the original again:** `tools/parity` holds the comparisons, `tools/mock-django/README.md` says how to run both.
