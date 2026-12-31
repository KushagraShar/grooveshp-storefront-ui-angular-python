# AI development log

A complete log of the AI tools, prompts and development steps with which the storefront was migrated from Nuxt and Node to Angular
and Python. All of it happened on 31 December 2026; times are UTC.

| Section | |
|---|---|
| 1 | Tools |
| 2 | The user's prompts |
| 3 | How the work was organised |
| 4 | Steps, with what went wrong |
| 5 | What the AI decided without asking |
| 6 | What no one has checked |
| A–D | Every agent's prompt, the shared instructions, messages between the agents, their reports |

## 1. Tools

### AI

| Tool | Used for |
|---|---|
| Claude Code (VS Code extension), model Claude Opus 5.6 | The lead: planning, the converter, the Angular core, comparing, fixing, documents |
| 12 agents on Claude Opus 5.6 | The mock API, the backend (4), the component library (4), finishing converted code (3) |
| 3 agents on Claude Sonnet | Rewriting comments that spoke of the old framework |

Calls of the lead's tools, as the session recorded them: Bash 1513, SendMessage 40, TaskStop 37, Read 33, ToolSearch 18, Agent 15, PowerShell 15, Write 4, WebSearch 3, Monitor 1, AskUserQuestion 1. The agents' own calls are not in these numbers. No other AI
service was used. Nothing was published or uploaded until the user asked for it (section 4, “Going online”).

### Other

| Kind | Tools |
|---|---|
| Building | Angular CLI 22, TypeScript 6, Tailwind CSS 4, PostCSS, Prettier |
| Checking code | ESLint with angular-eslint, Ruff, mypy |
| Backend | Python 3.12, FastAPI, Pydantic, httpx, pytest |
| Converting | The converter in `tools/vue-to-angular`, on the compilers of Vue and TypeScript |
| Testing | Vitest, Playwright (Chromium), a pixel comparison with Python |
| Reference | An installed and built copy of the original, in front of the same API |
| Real platform | Docker, with the author's published images of the Django API and the media stream |

## 2. The user's prompts

Word for word (a few automatic messages of the tool itself, “Tool loaded.”, aside). At the start:

> I want you to clone the whole storefront node and nuxt project and migrate to storefront angular and python using the Angular for
> frontend and python for backend make the the UI and ux and all the feature should remain same as per the original project make sure
> the code quality and readablity should be good one thing that you have to make sure - - all the feature that exist in the original
> project should also be in the Migrated one - Layout and design tokens and fonts should also be same as per the original project -
> Assets and images and font and styling should have to same as per the original project make sure you create Migration.md file as well
> in the migratedproject/doc folder and also architecture.md and and also create one more md where you can store the logs of the A
> complete log of AI tools, prompts, and development steps used.

Near the end, while the last checks ran:

> the data which is actually getting served on the actual project why it is not getting served on my clone project i want my clone project
> should serve the actual project data

And while the last comparison ran:

> i want to submit the project and its time to submit why it is still not completed

After the documents were handed over:

> publish this project on vercel so that i can submit this migrated project

The AI asked three things. The answers: the site may be public, “I have permission”; it should hold a copy of the demo data; the user
signs in to Vercel themselves. While the package for Vercel was being made:

> do one thing just create a final build

And when that was there:

> i have logged in to vercel, now deploy it

## 3. How the work was organised

The lead kept what everything else depends on (the converter, the Angular core, routing, the render server) and gave agents areas with
clear borders. Every agent got a prompt of its own (appendix A) and the shared instructions (appendix B), wrote only in its own files,
and ended with a report (appendix D). When an agent found something in another's area, the lead passed it on (appendix C).

| Agent | Area |
|---|---|
| `mock-django` | An in-memory stand-in for the Django API, so both storefronts can run |
| `backend-core`, `backend-accounts`, `backend-commerce`, `backend-content` | The FastAPI backend |
| `ui-forms`, `ui-overlays`, `ui-display`, `ui-rich` | The component library |
| `fix-shop`, `fix-webside`, `fix-builder` | Finishing the converted components |
| `comments-components`, `comments-composables`, `comments-shared` | Comments |

An agent's report was not taken as proof. What counted was the comparison with the running original.

## 4. Steps, with what went wrong

### Preparing (09:53 to 10:13)

- Read the original's documents and code, measured it, chose the architecture.
- Installed and built a copy of the original as the reference. The original itself was never changed.
- Set up Angular and Python; started the agents for the mock, the backend and the component library.

### Converting (10:13 to 11:50)

- Wrote the converter. It loads the original as a typed program, so it knows for every expression whether it is a signal, a value or a
  function.
- Wrote the Angular core: application, routing, data loading, session, cookies, texts, head, error handling.
- Converted 1,706 files into 2,971. The first type check found 2,054 errors in code and later 1,518 in templates. Most had shared
  causes and were fixed in the converter, then everything was converted again. At about 700 the generated code was frozen and became
  ordinary source.
- *Mistake of the lead:* two agents were given the same component (`ContentToc`). Noticed by its files, settled by messages.

### Finishing by hand (11:50 to 12:30)

- Three agents repaired the components, the lead the shared logic, until the type check had no error.
- Faults that no type check shows, found by reading: attributes lost in about 200 calls of wrapper components, references nobody read,
  state kept per module, which on a server would have mixed visitors.

### Running for the first time (12:12 to 12:56)

- Both storefronts side by side, pages compared as HTML: address, status, head, text, markup.
- Found and fixed: the page's context did not reach the app; plugins ran in the wrong order; footer columns missing; the wrong layout
  after a redirect; an empty session on signed-in pages.
- One page in six lost its connection: the backend reused connections that the render server had just closed.
- The comments of a blog post were drawn twice, once by the server and once anew in the browser.

### Looking (12:56 to 13:31)

- Screenshots of all pages in three designs from both storefronts, compared by pixel.
- Found and fixed: error 500 on some pages after a change to deferred loading; borders between sections missing, since Angular's extra
  elements hid the neighbour from the CSS; the menu button missing on phones in the Webside design; one design's colours not loaded.
- The original's own unit tests were ported: 4,503 passed at the first run, and the failures were faults of the test set-up.
- Three agents rewrote old comments. A script proved that they changed no code.

### Using (13:31 to the end)

- A script that does what a visitor does (`tools/parity/flows.mjs`): ordering, cart, search, filters, forms, signing in, languages, the
  page editor. It ran on both storefronts, and after each step their texts, dialogs, focus and failed requests were compared.
- It found what pictures had not:
  - After a change of language, sort order or filter, data was not loaded again and part of the page stopped working.
  - The keys for the search (Ctrl+K) stopped working once the header was live, because ids were counted in another order than on the server.
  - A store with edited texts would have crashed in an endless loop. (Found by an agent reading the code.)
  - Blog pictures were cut for phones on every screen.
- Each got a fix, and the first three a unit test.

### Making it fast (14:30 to 15:35)

Measured on a page load as on a phone, with the processor slowed down four times.

| Start page | First try | Now | Original |
|---|---|---|---|
| Scripts | 3,897 KB | 608 KB | 592 KB |
| Time the page does not answer | 4.6 s | 1.0 s | 0.6 s |
| Time until it is quiet | 7.8 s | 3.3 s | 2.7 s |

- One file that exported the whole component library, and the generated API schemas, put everything into every page's first script. 926
  files now import each component from its own file, and the schemas are written so that the build can leave out the unused ones.
- Every change of the page made the browser work out the styles of the whole page again. The cause were the selectors that look through
  Angular's extra elements: a `:has()` that any element could satisfy. Found by taking the style sheet apart in Chrome until one rule
  was left. Before and after, about 25,000 elements were compared: no computed style had changed.
- All sections of a page went live at once. Now they do as they come near the screen.

### Using it again (15:35 to the end)

- The same visits once more, on the finished build, with one more store that tracks its visitors, to see the cookie banner at work.
- They found faults that the tests had not, some of them made by the step before:
  - After a change of language the header kept its Greek menu: a part that is not live yet keeps what the server drew. Vue wakes such a
    part when its data changes, Angular does not, so now each says when it has to (`hasChanged`).
  - The order confirmation did not say how much to pay at the door: code meant for the finished page ran before the order was there.
  - With advertising allowed, a look at a product was not reported to the store's trackers: the code had ended the very scope it still
    needed.
- Each got a fix and the last two a unit test, which fails without it.
- The whole page editor was used by script on both storefronts: picking, writing, moving, copying, removing, undoing, dragging, adding
  from the library, publishing, going back to an older version. Same results.
- Two pages were added to the mock, one with every type of section (34) and one with every element (51), since a sample store uses only
  some. They found what no sample page had shown:
  - One type of section, the list of blog posts, answered with error 500: its cards read the posts under another name than the section
    gave them. No type check sees that, so a script now compared the names in all 735 slots. It was the only one.
  - A slot given inside an `@if` was drawn by the server and then once more in the browser, in five components. A second script
    listed every element of the server's page that does not survive in the browser, on 60 pages.
  - Buttons in a group were not joined: the group was not found through a template used in another template, and the CSS looked
    through three component elements where there were four.
  - A double line between two sections with three empty ones between them.
  - After that both pages were the same as the original's to the pixel, in all three designs.
- Removed code nothing uses, wrote these documents.

### Real data (after the user's second prompt)

- The storefront holds no data. It comes from the platform's Django API, and until then a stand-in with made-up products had answered.
- `docker/platform` now runs the platform's own published API and picture service, filled by its own command with the content of the
  live demo store: 61 products, 14 categories, 1,504 reviews, 14 articles. The live demo site itself is not used: its `robots.txt` asks
  AI crawlers to stay away. About four requests had gone there before that was read.
- Faults of the set-up, found one by one: the store needs a host name of two parts; the storefront must run while the store is filled;
  features have a second switch; the picture service was unknown to Django, so all pictures were placeholders; the mail server refused
  the login; `localhost:3000` led to an `https` address that nobody serves.
- Faults of the migration that only the real API showed:
  - The browser's stores began empty instead of with what the server knew, so the live notifications called a wrong address.
  - A change that three parts of a page watch was fetched three times.
- Both have a unit test now. Then the original ran on the same API, and 39 pages were compared: same words, same height, same pixels.
- In the same hours: an icon missing on the page about the shop, a language button where the third design has none, ESLint with the
  original's project rules.

### The final build (after the user's last prompts)

- Vercel cannot run the platform's own API with its database, so `deploy/vercel` holds a copy of its demo store, and a small data
  service that answers from it. The service extends the stand-in of the tests with the platform's real products, prices and offers.
- `record.py` first took over five minutes: on Windows every call to `localhost` waited two seconds. With `127.0.0.1` it takes
  16 seconds, and the pictures under a minute.
- About 80 addresses were asked of the real API and of the copy in both languages, and compared. Found and mended: the English pages
  had been copied with Greek menus, lists had another order, and offers were missing from the filter “on offer”. A cart with offers,
  a coupon and a delivery quote come to the same cent. Search by words finds nearly, not exactly, the same.
- The frontend was built anew, and all of it packed into one image. With 2 GB and one processor it answers after about six seconds.
  In it an order by a guest and one by a signed-in shopper went through.
- The user asked for the build alone first, and to deploy it afterwards.

### Going online (after “now deploy it”)

- The first deployment opened, but with three visitors at once sign-ins and carts were lost. The log showed why: Vercel had started
  about twenty copies of the shop for one page, one for each script, and each remembered only its own visitors.
- Scripts, maps and photographs are now plain files beside the container. The same visit starts five copies or fewer.
- What visitors do is shared. Containers have no access to Vercel's cache, which a small test deployment showed, so a private function
  keeps it. Before it went online, two copies ran side by side on this machine with every request going to the other one.
- Found on the way: the sign-in tokens of the test tool were plain numbers. Online they are random.
- Now at <https://storefront-angular-python.vercel.app>: an order by a guest and one by a signed-in shopper went through there.

### Results at the end

- 5,556 frontend tests, 2,560 backend tests and 125 tests of the stand-in pass. Type check, ESLint and Ruff find nothing.
- An order by a guest and one by a signed-in shopper went through on the real API, with coupon, gift, e-mails and live notification.
- What was compared, and what differs, is in [Migration.md](Migration.md), sections 5 and 6.

## 5. What the AI decided without asking

- The empty folder `grooveshp-storefront-ui-angular-python` is the target.
- “Node backend” means the layer between browser and Django. Django itself stays.
- Pages are still drawn on the server, as search engines and speed of the original depend on it.
- FastAPI is the public server and Angular's render server stands behind it.
- A component library of its own instead of Angular Material, to keep the look.
- 404 pages tell search engines not to index them, unlike in the original.
- The licence of the original (PolyForm Strict 1.0.0) does not allow new works based on it without permission. The work was done
  locally as asked and nothing was published. The licence file and the author's name are kept. Asking the author is up to the user.
  Before the package for Vercel was made, the user stated that they have the permission.

## 6. What no one has checked

- Real payments, couriers, a real sign-in with Google or Facebook, and push messages.
- Safari, Firefox, touch screens, right-to-left languages.
- A real Redis under load, and the two images of `docker/Dockerfile`.
- The online shop under many visitors, and how long it stays within the limits of the free plan.
- The map of a store's places.
- The chat and the editor's AI assistant, which need the platform's agent gateway.
- No person has reviewed the code yet.

## Appendix A. Prompts given to the agents

Word for word, but for the paths of the machine: `<projects>` is the folder both projects lie in, `<scratchpad>` a folder for
temporary files, `SRC` the original, `OUT` this project, `REF` an installed copy of the original.

### mock-django: Mock Django API for parity runs

Started 10:02 UTC.

```text
You are agent `mock-django` on a migration project. First read <scratchpad>/RULES.md and follow it.

GOAL: the storefront needs an upstream Django REST API that is not in the repo. Build a small, deterministic, in-memory mock of it so that BOTH the original Nuxt app and the migrated Angular+FastAPI app can run against it and be compared page by page.

WHERE: OUT/tools/mock-django/ (FastAPI, run with OUT/backend/.venv: `python -m uvicorn mock_django.main:app --port 8900`, from that folder). It is a dev/test tool shipped with the migrated project, so keep it clean and documented (README.md in that folder: how to run, demo logins, what is and is not mocked).

WHAT TO READ: SRC/openapi/schema.yml (the contract), SRC/openapi/allauth-schema.yml, SRC/server/api/** (which upstream URLs are called, and with which generated zod response schemas from SRC/shared/openapi/zod.gen.ts: the original rejects a payload that does not match with a 422), SRC/server/utils/tenant.ts, SRC/server/utils/allAuthHandler.ts, SRC/test/fixtures and SRC/test/unit/fixtures for realistic payload shapes, SRC/test/browser/** and its setup (it already runs the production build against some stub: reuse its ideas and data where possible).

WHAT IT MUST SERVE
- /api/v1/tenant/resolve for several hosts, so all three designs can be seen: `localhost` -> default design with every feature on, both locales (el, en); `webside.localhost` -> schema `webside`; `ekf.localhost` -> schema `ekfyseosfyteias`. Read app/utils/variantRegistry.ts and shared/theme for what the payload drives (theme, features, preferences, design).
- Catalogue: ~4 nested categories, ~24 products with translations el/en, prices, discounts, VAT, stock incl. out-of-stock and low stock, variants, attributes, images, reviews, brands; filtering, ordering, search and pagination that really work; recommendations, promotions/offers, trending, stock alerts.
- Blog: categories, tags, authors, ~8 posts with HTML bodies, comments, likes.
- Cart (guest + user), quote, coupons, stock reservation, shipping options/lockers/policy, pay ways (cash on delivery, card via Stripe/Viva stubs), orders creation, order detail and list, gift cards, loyalty, withdrawal, contact/feedback, newsletter, notifications, addresses, favourites, subscriptions, B2B.
- allauth headless `app` client: login (demo user with password; list it in README), signup, session, logout, email verify, password reset, MFA/TOTP/recovery codes/webauthn endpoints (reasonable static behaviour), sessions, providers, and the Knox token flow the source expects.
- Page builder: published documents (home, header, footer, a content page), the catalogue/session/draft endpoints the editor uses, media library, texts overrides, settings.
- Media: /media_stream-image/** and static/media paths answer a deterministic generated image (Pillow, colour + label, requested width/height, caches in memory) so pages show pictures without the network.
- Fixed clock and fixed ids where the payload has dates (so two runs are identical); a POST /__reset endpoint restores the initial state.
Data lives in python modules/JSON under mock_django/data, not in one giant file.

VERIFY AGAINST THE ORIGINAL (this is the point): REF has a production build in REF/.output (a build is running now; wait for REF/../nuxt-build.log to end with a `real` time line; if it failed, diagnose and rebuild through heavy.sh; REF/.env already points Django and media at http://127.0.0.1:8900). Start it on port 3100: `cd REF && PORT=3100 node --env-file=.env .output/server/index.mjs`. Then request, for the default design in el and en: home, products, a category, a product, search, blog, a post, blog category, cart, checkout, login, signup, offers, gift-cards, loyalty-program, contact, legal pages, 404; and logged in: every /account page. Every one must answer the right status with real content and no upstream schema errors in the server log. Also check home/product/category for the other two hosts. Use playwright-core from REF/node_modules (install chromium with `npx playwright-core install chromium` if absent) to take one screenshot per page into scratchpad/shots/original/*.png and LOOK at a handful (home, product, cart with an item, checkout, account) to confirm that they are populated, not error pages.
Fix the mock until this holds. Leave the reference app and mock stopped at the end, and write OUT/tools/mock-django/run-notes in the README on how to start both.

Also write scratchpad/ENDPOINTS_SEEN.md: list of routes of the original you exercised with status codes.

FINAL REPORT (short): how to start mock + reference app, demo credentials, hosts, pages verified with statuses, pages of the original that you could not get to render and why, anything unmocked.
```

### backend-core: FastAPI backend core and SSR gateway

Started 10:02 UTC.

```text
You are agent `backend-core` on a migration project. First read <scratchpad>/RULES.md and BACKEND_CONTRACT.md in the same folder. Three other agents (backend-accounts, backend-commerce, backend-content) are porting route groups right now against that contract, so your FIRST job (in your first few minutes) is to put the core API modules in place with final signatures, then complete them.

READ: SRC/AGENTS.md, SRC/.claude/rules/{server-runtime,server-routes,multi-tenant,environment,auth}.md, then the source files below.

YOU OWN (port 1:1, tests in backend/tests/core/):
- app/main.py (create_app, router discovery, lifespan, exception handlers), app/settings.py, requirements.txt (runtime) + requirements-dev.txt, pyproject.toml (ruff, mypy, pytest config), .env.example (all variables, same documentation value as the source's), Dockerfile later under OUT/docker (backend image + compose with backend, frontend SSR, redis).
- app/schemas/django.py and allauth.py: generate from SRC/openapi/schema.yml / allauth-schema.yml with datamodel-code-generator (script: backend/scripts/generate_schemas.py, copy the two yml files into backend/openapi/). They must behave like SRC/shared/openapi/zod.gen.ts and shared/openapi-allauth/zod.gen.ts: unknown keys stripped, camelCase on the wire, date/decimal strings untouched, same enum/required/nullable behaviour, same names minus the `z` (query/path/body/response aliases per operation included). Do this very early: others import from it. Check import time stays reasonable.
- server/utils: api, backendFetch, cacheKey, cacheStorage, cachedRoute, clientEventLevel, clientEventRedaction, clientFacts, clientIdentity, csp, djangoAgent, djangoLimits, edgeCache, error, httpStatus, idempotencyKey, internalAuth, locale, noteInTime, parser, queryCacheKey, rateLimit, readCappedJson, redirects, renderBudget, requestTenant, routerParams, storeFeature, tenant, tenantBypass, tenantHost, tenantSetting, trackingParams, userSession, cartSession, auth (createHeaders and friends; backend-accounts owns allAuthHandler/oauth/socialProvider).
- server/middleware/* (all 19), server/early-plugins/*, server/plugins/* except the sitemap*, tenant-robots, tenant-theme, tenant-fonts, tenant-site-config ones (backend-content ports those as functions you call from the SSR gateway: agree on `app/builder/theme_head.py: async theme_head_html(ctx) -> str` for the per-store theme/font head markup).
- server/routes/_health, server/api/admin/** (cache purge), server/api/analytics or evlog ingest routes, and any server/api top-level folder not named in the other owners' list: backend-accounts owns _allauth, user, notification, subscriptions, emails, websocket, loyalty, b2b, server/routes/auth; backend-commerce owns cart, orders, products, shipping, pay-way, giftcard, promotions, recommendations, search, regions, settings, tenant, blog, contact, feedback, meta-capi, server/routes/cart, server/routes/checkout, handlers/cart-restore; backend-content owns builder, texts, sitemap/robots/rss/manifest/news-sitemap/.well-known/llms/indexnow. List SRC/server/api first and make sure that every folder has an owner; take the unowned ones.
- The SSR gateway described in the contract (server/handlers/custom-page + the page caching of nuxt.config.ts routeRules and shared/constants/prerender.ts, CSP and nonce, redirects, error pages/robots header, markdown negotiation, device class). In-memory LRU cache with a byte budget, or Redis, as in server/plugins/storage.ts.
- What Nuxt modules did on the server: `/_ipx/{modifiers}/{path}` image resizing (Pillow; same modifiers the app uses, same cache header), `/api/icons/{collection}.json?icons=a,b` (iconify JSON subset answered from @iconify-json data: copy only the collections the app uses into backend/app/data/icons, from REF/node_modules/@iconify-json/*), session cookie semantics of nuxt-auth-utils (sealed cookie, same max-age/flags; use AES-GCM via cryptography; GET /api/_auth/session and DELETE as the module has), color-mode cookie.
- Static serving: OUT/frontend/dist/storefront/browser and its public files with the same cache headers as nuxt.config.ts routeRules; /openapi/*.

Read nuxt.config.ts fully: routeRules, nitro, security-relevant settings.
Port the relevant specs of SRC/test/unit/server/** for your modules (the behaviours, not line by line); run them with `backend/.venv/Scripts/python -m pytest backend/tests/core -q`, plus ruff.
When the core modules exist, append to scratchpad/BACKEND_CONTRACT.md a section "Core API as built" with any signature that differs from the contract.

At the end start uvicorn on port 3000 and check with the mock Django API if it is up at 127.0.0.1:8900 (another agent builds it in OUT/tools/mock-django; if it is ready you can start it yourself, and stop it after): tenant resolution, /api/_context, a cached page through the gateway with a tiny fake SSR server, the static files, ipx, icons, purge.

FINAL REPORT (short): what is done, test counts, deviations from the source, env variables, anything not carried over.
```

### backend-accounts: FastAPI auth, account, loyalty routes

Started 10:02 UTC.

```text
You are agent `backend-accounts` on a migration project. First read <scratchpad>/RULES.md and BACKEND_CONTRACT.md in the same folder. Agent backend-core is writing the core modules at this moment: code against the contract at once, and check the real modules (backend/app/core) as they appear; also re-read the contract's section "Core API as built" when it is there. Do not edit core modules; if you need something from them, use SendMessage to `backend-core` if available, else note it in your report.

READ: SRC/.claude/rules/{auth,server-routes}.md, then every file you port.

YOU OWN, ported 1:1 to OUT/backend/app (tests in backend/tests/accounts/):
- server/api/_allauth/** (51 routes) and server/utils/{allAuthHandler,oauth,socialProvider}.ts -> app/core/all_auth_handler.py, oauth.py, social_provider.py
- server/routes/auth/{google,facebook}.get.ts (OAuth: state/nonce/PKCE exactly as the source does with nuxt-auth-utils)
- server/api/{user,notification,subscriptions,emails,websocket,loyalty,b2b}/** and server/utils/marketingOptOut.ts
- shared/auth.d.ts, shared/types/allAuth.ts, shared/schemas/body/* and other shared/ modules your files import -> app/schemas, app/shared

Note that allauth's flows depend on exact statuses (401 with flows, 410 expired session, 409, 425) and on session token handling (X-Session-Token and Knox access token kept in the sealed session, rotation on response `meta`): reproduce it, including what is cleared on which status, and what is never sent to the browser.

Port the important behaviours of SRC/test/unit/server/** for these files as pytest tests (respx for Django). Run `backend/.venv/Scripts/python -m pytest backend/tests/accounts -q` and ruff on your files.
Cross-check at the end with a script: list all SRC/server/api files you own with method+path, and assert each exists in the FastAPI app's route table with the same method; put the result in your log.

FINAL REPORT (short): routes ported/total, tests passed, deviations, anything not carried over.
```

### backend-commerce: FastAPI commerce, blog, contact routes

Started 10:02 UTC.

```text
You are agent `backend-commerce` on a migration project. First read <scratchpad>/RULES.md and BACKEND_CONTRACT.md in the same folder. Agent backend-core is writing the core modules at this moment: code against the contract at once, and check the real modules (backend/app/core) as they appear; also re-read the contract's section "Core API as built" when it is there. Do not edit core modules; if you need something from them, use SendMessage to `backend-core` if available, else note it in your report.

READ: SRC/.claude/rules/server-routes.md, SRC/AGENTS.md, then every file you port.

YOU OWN, ported 1:1 to OUT/backend/app (tests in backend/tests/commerce/):
- server/api/{cart,orders,products,shipping,pay-way,giftcard,promotions,recommendations*,search,regions,settings,tenant,blog,contact,feedback,meta-capi}/** (and any file directly under server/api with one of these names)
- server/routes/cart/**, server/routes/checkout/**, server/handlers/cart-restore.ts (all locale prefixes)
- server/utils/{cartClaim,cartLink,metaCapi,paymentLanguage,referral}.ts -> app/core/<snake_case>.py
- shared/shipping/**, shared/schemas/body/* and the other shared/ modules your files import -> app/shared, app/schemas

Keep: feature gates, cache names/TTLs/keys (sorted, canonicalised queries, tenant keyed), cookies, idempotency keys, streamed uploads (contact attachment: stream through with the size cap, never buffer), what is logged, what is forwarded (browse event headers, meta event id headers) and all status codes/redirect targets.

Port the important behaviours of SRC/test/unit/server/** for these files as pytest tests (respx for Django). Run `backend/.venv/Scripts/python -m pytest backend/tests/commerce -q` and ruff on your files.
Cross-check at the end with a script: list all SRC/server/api files you own with method+path, and assert each exists in the FastAPI app's route table with the same method; put the result in your log.

FINAL REPORT (short): routes ported/total, tests passed, deviations, anything not carried over.
```

### backend-content: FastAPI page builder, theme, texts, SEO

Started 10:03 UTC.

```text
You are agent `backend-content` on a migration project. First read <scratchpad>/RULES.md and BACKEND_CONTRACT.md in the same folder. Agent backend-core is writing the core modules at this moment: code against the contract at once, and check the real modules (backend/app/core) as they appear; also re-read the contract's section "Core API as built" when it is there. Do not edit core modules; if you need something from them, use SendMessage to `backend-core` if available, else note it in your report.

READ: SRC/.claude/rules/{nuxt-modules,server-routes,multi-tenant}.md, then every file you port.

YOU OWN, ported 1:1 to OUT/backend/app (tests in backend/tests/content/):
- server/api/builder/** (44) and server/utils/builder*.ts + builderData/* -> app/builder/<snake_case>.py
- server/api/texts/** and server/utils/{textCatalogue,textValidation}.ts
- the shared/ logic the server needs: shared/builder/** (document upgrade, placement, links, pointers, data sources, contrast rules, json schema, catalogue), shared/theme/** (compile per-store theme CSS), shared/pageSections.ts, shared/i18n/*, shared/utils used by them -> app/builder, app/shared (snake_case names)
- server/utils/{storeTheme,tenantFontFaces}.ts and server/plugins/{tenant-theme,tenant-fonts,tenant-site-config}.ts: expose `app/builder/theme_head.py: async theme_head_html(ctx) -> str`, the head markup (style/link tags, byte-equivalent CSS) that the SSR gateway puts in each page
- SEO documents: sitemap.xml (what the @nuxtjs/sitemap module served: read the sitemap block of nuxt.config.ts, server/api/**sitemap**, server/utils/sitemap*, server/plugins/sitemap-*), news-sitemap.xml, robots.txt (server/plugins/tenant-robots + module config), rss feeds (server/handlers/rss-feed.ts, utils/rssFeed.ts), manifest.webmanifest, .well-known/**, aiSurfaces/llms documents, indexnow key helper if used by a route.

The block catalogue (SRC/app/blocks/*.block.ts, compiled by SRC/modules/builder-blocks*) and the text catalogue (modules/text-catalogue*, built from all <i18n> blocks and i18n/*.json) are data produced at build time from TypeScript. Do not retype them by hand: write OUT/tools/export-catalogues/ (a node script run against REF, which has node_modules and .nuxt) that evaluates the originals and writes backend/app/data/block_catalogue.json, text_catalogue.json (and whatever else is build-time data: icons list, elements.json, font stacks and font face files metadata, tailwind palettes), and have the Python code read these files. Say in the script's header how to run it again.

Verify equivalence by numbers, not by eye: write a node script in scratchpad that runs the ORIGINAL TypeScript functions (theme compile, document upgrade, placement, link/pointer resolution, text validation, contrast) over a set of inputs, incl. SRC/test/fixtures/builder and test/fixtures/texts, dump JSON, and a pytest that feeds the same inputs to your port and compares. Store these golden files in backend/tests/content/golden/.

Also port the important behaviours of SRC/test/unit/server/** for these files as pytest tests (respx for Django). Run `backend/.venv/Scripts/python -m pytest backend/tests/content -q` and ruff on your files.
Cross-check at the end with a script: list all SRC/server/api files you own with method+path, and assert each exists in the FastAPI app's route table with the same method; put the result in your log.

FINAL REPORT (short): routes ported/total, golden comparisons passed, tests passed, deviations, anything not carried over.
```

### ui-forms: Angular UI library: form controls

Started 10:12 UTC.

```text
You are agent `ui-forms` on a migration project (Nuxt/Vue storefront -> Angular 22). Read first, in <scratchpad>: RULES.md and UI_CONVENTIONS.md, then the sample components it names. You port part of @nuxt/ui v4 to Angular signal components in OUT/frontend/src/app/ui.

YOU OWN: ui/core/form-field.ts, ui/core/field-group.ts, and Form, FormField, FieldGroup, Input, Textarea, InputNumber, InputDate, InputTime, InputRating, InputTags, PinInput, Checkbox, CheckboxGroup, RadioGroup, Switch, Slider, FileUpload, ColorPicker, Calendar, AuthForm.
Note that the application overrides two of them: SRC/app/components/UForm.vue and UAuthForm.vue (read what they add and build it in).
Form: `state` + zod/standard-schema `schema`, `validate`, `validateOn`, nested forms, `submitted`/`errored` outputs with the same event payload ({ data, ... }), loadingAuto, and the template-ref API the app calls (setErrors, getErrors, clear, submit, validate, dirty...: grep the app for `form.value?.`/useTemplateRef('form')). Application state objects are made with `reactiveState()` of @core/reactivity, or signals: read them inside tracked contexts. zod is v4.
Text inputs: modelModifiers (trim, number, lazy, nullable, optional), autofocus, IME safety, autoresize textarea, `inputRef`/`textareaRef` exposure when the app uses it.
UiButton exists already but does not know field groups nor form loading: extend it (same behaviour as Button.vue: fieldGroup orientation/size, `formLoading` for loadingAuto submit).

FIRST (others wait for it): write the gallery harness: a client-only Angular build config for src/testing/gallery/*.ts pages (its own tsconfig + a separate angular.json project `gallery`, port/output outside dist/), global stylesheet src/styles/main.css with the real app CSS (copy SRC/app/assets/css/main.css to src/styles/main.css adapted to plain Tailwind 4: replace `@import "@nuxt/ui"` by what that package's css provides (REF/.nuxt/ui.css + @nuxt/ui/dist/runtime/index.css + keyframes.css; put these in src/styles/ui-library.css), fix @source paths to src/app/**, keep every token, utility and rule; also copy the css it imports (accessibility.css, tenants/*) and REF/.nuxt/font-stacks.css to src/styles/; add `[data-host] { display: contents !important }`). Because hosts are transparent for layout but not for selectors, redefine there the Tailwind pieces that look at siblings/children so that they see through [data-host]: `space-x-*`, `space-y-*`, `divide-x`, `divide-y`, variants `first`, `last`, `only`, `odd`, `even`, `first-of-type`, `last-of-type`, `*`, `**` unaffected (an element that is the root of a [data-host] host counts as child of the host's parent, at any nesting depth of hosts up to 3, and the `not-first/not-last/not-only` forms used by the button's fieldGroup). Verify that the compiled class rules match the ones of the original's built stylesheet (REF/.output/public/_nuxt/entry.*.css): write a script OUT/tools/parity/compare-css.mjs that parses both and lists selectors/declarations of the original entry.css which are missing or different in ours (classes only used in files not migrated yet are expected to be missing for now).
Then write scratchpad/GALLERY.md: how to add a page, build, serve and screenshot it.

Then the components, form-field.ts and field-group.ts first. Test them in the browser: validation messages and aria links, submit blocked/allowed, keyboard for radio/switch/slider/pin/number/date.

FINAL REPORT (short): components done, exported names, forms API, deviations, unported props, checks run with results.
```

### ui-overlays: Angular UI library: overlays and menus

Started 10:12 UTC.

```text
You are agent `ui-overlays` on a migration project (Nuxt/Vue storefront -> Angular 22). Read first, in <scratchpad>: RULES.md and UI_CONVENTIONS.md, then the sample components it names. You port part of @nuxt/ui v4 (and the reka-ui / vaul behaviour under it) to Angular signal components in OUT/frontend/src/app/ui.

YOU OWN: ui/core/overlay/* (portal to body, layer stack for Escape/outside press, focus trap and return, scroll lock, presence with data-state and exit animation, floating positioning that sets the --reka-* CSS variables the themes read), ui/core/locale.ts, and Modal, Slideover, Drawer, Popover, Tooltip, DropdownMenu, Select, SelectMenu, CommandPalette, Collapsible, NavigationMenu, Banner, Toaster + Toast + the `useToast()` service, App (UApp: toaster options, tooltip provider), `useOverlay()` (create/open/close/patch, promise result: grep the app for its use), ColorModeSelect, ColorModeButton, LocaleSelect and the color mode service `useColorMode()` they need in core/color-mode.ts (preference system/light/dark in a cookie `nuxt-color-mode` as REF/node_modules/@nuxtjs/color-mode does with the options of nuxt.config.ts `colorMode`; class on <html>; no flash: also export the inline head script text for the server).

Write ui/core/locale.ts and ui/core/overlay first: other agents use them.
SRC/patches (reka-ui patch) and SRC/AGENTS.md describe a behaviour change for dialogs: `pointer-events` is never written on <body>; keep it that way. Read SRC/app/components for how each is used (slots `content`, `body`, `footer`, `header`, `title`, `item`, `item-leading`..., `:close`, `@after:leave`, `v-model:open`, `:content`, `:ui`), including PageSection/OpenSlot*, Chrome/*, Checkout/*, Builder/*.

Toast: duration, progress, pause on hover, actions, close, `useToast().add/update/remove/clear`, `toasts` signal, duplicates pulse, max, expand, position from the app's APP_TOASTER constant.

A gallery harness for browser checks is written by agent ui-forms: see scratchpad/GALLERY.md when it appears; begin with the code.
Test in the browser: keyboard (Tab trap, Escape order in nested overlays, arrows, typeahead, Home/End), outside press, focus return, exit animation, scroll lock without layout jump, select inside a modal.

FINAL REPORT (short): components done, exported names and service APIs, deviations, unported props, checks run with results.
```

### ui-display: Angular UI library: display components

Started 10:12 UTC.

```text
You are agent `ui-display` on a migration project (Nuxt/Vue storefront -> Angular 22). Read first, in <scratchpad>: RULES.md and UI_CONVENTIONS.md, then the sample components it names. You port part of @nuxt/ui v4 to Angular signal components in OUT/frontend/src/app/ui.

YOU OWN: Avatar, AvatarGroup, Badge, Card, Chip, Container, Empty, Kbd, Separator, Skeleton, Progress, ProgressGroup, Alert, User, Accordion, Tabs, Breadcrumb, Pagination, Carousel (embla-carousel + its plugins, installed), Table (@tanstack/angular-table or table-core, installed), Tree, Timeline, Stepper, Marquee, ScrollArea, Main, Header, Footer, FooterColumns, PageCard, PageGrid, PageColumns, PageList, PageLogos, PageSection, PageFeature, PageHeader, PageHero, PageCTA, PageLinks (only what is reached), PricingPlans, PricingPlan, BlogPosts, BlogPost, ContentToc, ColorModeAvatar, ColorModeImage.
Begin with the ones used most (Badge, Alert, Skeleton, Card, Container, Separator, Empty, Avatar, Breadcrumb, Progress, Kbd, Chip, Pagination, Tabs, Accordion, Carousel), then the rest.
UiButton (ui/button) draws an avatar in Button.vue (`avatar` prop): add it once your Avatar exists. Avatar uses an image: plain <img> with the same attributes and fallback/loading behaviour as Avatar.vue (the app's own image provider is not your concern).
ui/core/locale.ts and ui/core/overlay come from agent ui-overlays, form/field-group from ui-forms: import them when present, otherwise begin with components that do not need them.
Accordion/Tabs/Stepper/Tree/Pagination keyboard and aria behaviour as in reka-ui; accordion content height animation variables (`--reka-accordion-content-height`); tabs indicator position variables (`--reka-tabs-indicator-size/position`).
Carousel: SSR must draw all slides in the same markup; options, arrows, dots, autoplay, autoheight, `select` output, the exposed emblaApi/emblaRef the app uses (grep it).

A gallery harness for browser checks is written by agent ui-forms: see scratchpad/GALLERY.md when it appears; begin with the code.

FINAL REPORT (short): components done, exported names, deviations, unported props, checks run with results.
```

### ui-rich: Angular UI library: chat, editor, chart, dashboard

Started 10:12 UTC.

```text
You are agent `ui-rich` on a migration project (Nuxt/Vue storefront -> Angular 22). Read first, in <scratchpad>: RULES.md and UI_CONVENTIONS.md, then the sample components it names. You port part of @nuxt/ui v4 to Angular signal components in OUT/frontend/src/app/ui.

YOU OWN: ChatMessage, ChatMessages, ChatPalette, ChatPrompt, ChatPromptSubmit, ChatTool, ChatShimmer, ChatAttachment, ChatReasoning (if reached), Editor and EditorToolbar (on @tiptap/core, framework-free; same extensions and markdown/html/json content types as Editor.vue; toolbar items/handlers), Chart (on @tanstack/charts core as Chart.vue does), DashboardGroup, DashboardSidebar, DashboardSidebarToggle, DashboardSidebarCollapse, DashboardResizeHandle, DashboardPanel, DashboardNavbar, DashboardToolbar (those that are reached), and the markdown renderer the application uses through @comark/vue (grep SRC for Comark/comark; `@comark/angular` or the framework-free `comark` package may be installed; check what is there and that it renders the same elements and classes), plus the prose components that renderer or the editor uses (themes in ui/theme/prose).
ui/core/locale.ts and ui/core/overlay come from agent ui-overlays, form/field-group from ui-forms, Avatar etc. from ui-display: import them when present; begin with what does not need them.
See SRC/app/components/Chat*, Builder/** (Assistant, RichTextField, Sidebar panels), PageSection/** and app/private-preview for the usages, slots and exposed APIs.

After that port the application's framework-free third-party wiring that belongs to no component, as Angular services/functions under OUT/frontend/src/app/core/ (read the Vue originals in SRC/node_modules-equivalents under REF/node_modules):
- core/scripts.ts: what @nuxt/scripts gives the app: useScript, useScriptTriggerConsent, useScriptGoogleAnalytics, useScriptMetaPixel, useScriptTikTokPixel, useScriptClarity, useScriptStripe and any other useScript* the app calls (grep SRC/app). Same script URLs, same `proxy`/`onLoaded`/`status`/`load`/consent semantics, nothing loaded on the server.
- core/web-socket.ts: VueUse useWebSocket with the options the app passes.
- core/image.ts: @nuxt/image's `$img`/`useImage()` with the app's providers (SRC/app/providers/mediaStream.ts, and ipx: `/_ipx/w_320&f_webp/...` URL format), sizes/densities/screens of nuxt.config.ts `image`, and components `app-nuxt-img` equivalents: `UiImage` (NuxtImg: same attributes on <img>, srcset/sizes, preload link, placeholder, nonce) and `UiPicture` (NuxtPicture) in ui/image/.
- core/device.ts: useDevice() of SRC (find which module/composable gives it) reading the device class the server found.

FINAL REPORT (short): components and services done, exported names, deviations, unported props, checks run with results.
```

### fix-shop: Finish shop component code by hand

Started 11:51 UTC.

```text
You are agent `fix-shop` on the migration of a Nuxt storefront to Angular 22 + FastAPI. Read these two files first, they hold the goal, paths, rules, how to check and the usual fixes:
- <scratchpad>/RULES.md
- <scratchpad>/FIXING.md

YOUR AREA (only these, all under OUT/frontend/src/app): every folder and file of `components/` EXCEPT `components/variants`, `components/builder`, `components/page-section`, `components/steps*`, `components/shop-time*`, `components/dynamic-form`. So: storefront, product, products, form, chrome, checkout, account, blog, withdrawal, cart, order, loyalty, gift-card, chat, search, auth, contact-form, error-screen, img-with-fallback, page, shipping, and the rest. About 185 faults at the start. Regex for the check: `src/app/components/(?!variants|builder|page-section|steps|shop-time|dynamic-form)` (lines in `check.out` start with `src/`).

Known hand ports among them: `form/phone-input` (`triggerRef`, the small functional component `BesideTheNumber`, `inputIdInjectionKey`), `form/street-input` (its form bus: see `FORM`/`useFormField` in `ui/core/form-field.ts`), `storefront/sections-below` (a `Sections` component made in the script), `storefront/saved-page` (`PageDrawing`, which `utils/component-registry.ts` loads by name from it: export it so that `m.PageDrawing` works; the registry belongs to agent `fix-builder`), `storefront/product/main` (`ProductPage` render function), `Cart/Extras`, `chrome/navbar` and `chrome/funding-banner` (`useTemplateRef` inline), `chrome/cookie-consent`, `blog/listen`, `product/review` (`$el`), `blog/quiz` (groups of refs in a loop), `product/image-modal` (carousel api: `emblaApi` is a signal on `UiCarousel`).

Others at work at the same time: `fix-webside` has `components/variants/**`, `fix-builder` has builder/page-section and their utils, the main session has composables, stores, plugins, other utils and core. The `components/variants/webside/...` twins of your components often have the same fault: agree by using the same fix pattern, but edit only your own files. Composables belong to the main session, which is repairing them now: where a fault of yours comes from a composable's type, check whether check.out also shows a fault in that composable, and leave it to them unless it is a one-line change of a parameter type (those you may make).

Finish when the check shows 0 faults in your area (or only ones caused by files that are not yours, listed), and the `issues.txt` lines for your files have been gone through.
```

### fix-webside: Finish webside variant code by hand

Started 11:51 UTC.

```text
You are agent `fix-webside` on the migration of a Nuxt storefront to Angular 22 + FastAPI. Read these two files first, they hold the goal, paths, rules, how to check and the usual fixes:
- <scratchpad>/RULES.md
- <scratchpad>/FIXING.md

YOUR AREA (only this): OUT/frontend/src/app/components/variants/** , the two other designs of the shop (`webside`, `ekfyseosfyteias`), and `components/chrome/variants/**`. About 195 faults at the start. Regex for the check: `src/app/components/(chrome/)?variants/`.

Known hand ports among them (webside): `storefront/checkout-success` and `loyalty/transactions` (table `cell` functions with `h`, see `ui/table/table.ts` for the slot names), `account-area/table` (passes slots on: `slots` is declared twice), `storefront/product-detail` (`ProductPage` render function), `products/filters/attribute-filter`, `error-screen` (`error` input typed as a function: should be `input<AppError | undefined>`-like, see the original's prop), `account/login/code/form`, `account/password/reset-form`, `account/signup/passkey-form`, `page/burger-menu` (`useTemplateRef` inline), `search/*` (`$el` of an input: use `inputRef()`), `account-area/product/card`, `product/card` (`'master' in product` narrowing), `product/image-modal` and carousels (`emblaApi` is a signal on `UiCarousel`).

Others at work at the same time: `fix-shop` has the rest of `components/` (the default design's twins of your components, which often have the same fault: agree by using the same fix pattern, but edit only your own files), `fix-builder` has builder/page-section and their utils, the main session has composables, stores, plugins, other utils and core. Composables are being repaired now: where a fault of yours comes from a composable's type, check whether check.out also shows a fault in that composable, and leave it to them unless it is a one-line change of a parameter type (those you may make).

Finish when the check shows 0 faults in your area (or only ones caused by files that are not yours, listed), and the `issues.txt` lines for your files have been gone through.
```

### fix-builder: Finish page builder code by hand

Started 11:51 UTC.

```text
You are agent `fix-builder` on the migration of a Nuxt storefront to Angular 22 + FastAPI. Read these two files first, they hold the goal, paths, rules, how to check and the usual fixes:
- <scratchpad>/RULES.md
- <scratchpad>/FIXING.md

YOUR AREA (only these, under OUT/frontend/src/app): `components/builder/**`, `components/page-section/**`, `components/steps*`, `components/shop-time*`, `components/dynamic-form/**`, `builder/**`, `blocks/**`, `private-preview/**`, `utils/builder-*`, `utils/ui-components.ts`, `utils/component-registry.ts`, `utils/variant-registry.ts`, `utils/page-sections.ts`, `utils/section-*`, `utils/table.ts`, `utils/legal-guarantee.ts`, `composables/use-builder*`, `composables/use-window-opening.ts`, `composables/use-element-*`, `composables/use-section*`, `composables/use-map-libre.ts`. About 285 faults at the start. Regex for the check:
`src/app/(components/(builder|page-section|steps|shop-time|dynamic-form)|builder/|blocks/|private-preview/|utils/(builder|ui-components|component-registry|variant-registry|page-sections|section|table|legal)|composables/use-(builder|window-opening|element|section|map-libre))`

Known hand ports among them:
- `components/shop-time.ts` (`ShopTime`, a date in the store's time zone; a render function with `inheritAttrs`; see `core/time-text.ts`, whose file and the overlap must be settled into one clear component; many components use `ShopTime`, keep its inputs).
- `page-section/window`, `page-section/element/{ui,opener,form-field}`, `page-section/words` (`h`, `getCurrentInstance`, `resolveComponent`), `page-section/hero-carousel` (`typeof props.aspect`), `utils/ui-components.ts` (one lazy loader per UI element: `import('@ui/<name>/<name>')`, all 43 exist under `ui/` except where noted there), `utils/component-registry.ts` (`m.PageDrawing` comes from `components/storefront/saved-page`, which agent `fix-shop` is repairing: it will export it).
- `components/builder/rich-text-field.ts` (editor types come from `@ui`; plain nested functions that use `this`), `builder/outline-tree` (`useSortable`/`insertNodeAt`/`removeNode` of VueUse over sortablejs: write the small helper on `sortablejs`, which is in package.json or add nothing without checking there), `builder/canvas`, `builder/settings-form` (`update` emits path and value), `builder/media-picker` (an input and an output both called `selected`: rename the output `picked`), `builder/top-bar` (`$el`), `builder/library` (`[fuse]`).
- `utils/builder-editor-blocks.ts`: use the generated `blocks/block-table.ts` (`BLOCKS`) instead of `import.meta.glob`; `utils/builder-page-designs.ts` and `utils/builder-form-designs.ts`: import the JSON files of `builder/pages` and `builder/forms` explicitly; `utils/builder-icons.ts` (`@iconify-json/lucide`, `builder/icons/el.json`: how the picker lists icon names; the server answers icons at `/api/icons`); `builder/reference-worker.ts` with `import.meta.url` (a web worker: `new Worker(new URL('./reference-worker', import.meta.url), { type: 'module' })` works with Angular's builder); `utils/legal-guarantee.ts` (two SVG files imported as urls: put `SRC/app/assets/legal-guarantee/*.svg` into `frontend/public/assets/legal-guarantee/` and use their addresses; do the same for the other files of `SRC/app/assets/{icons,images}` that code imports).
- `composables/use-map-libre.ts` (`maplibre-gl` css and its worker file as url: serve the worker through an `assets` entry in `angular.json` to `/vendor/maplibre/`, load the css when a map is first drawn, as the original does).
- `composables/use-builder-labels.ts` (`vue-i18n` import, label JSON), `use-builder-mark.ts`, `utils/section-failure.ts`.

Others at work at the same time: `fix-shop` has the other components, `fix-webside` has `components/variants/**`, the main session has the remaining composables, stores, plugins, utils and core. Edit only your own files; where a fault of yours comes from a file that is not yours, a one-line change of a parameter type is allowed, else list it.

Finish when the check shows 0 faults in your area (or only ones caused by files that are not yours, listed), and the `issues.txt` lines for your files have been gone through.
```

### comments-composables: Rewrite comments: composables, plugins, stores

Started 13:21 UTC, on Claude Sonnet.

```text
Read <scratchpad>/COMMENTS.md and do that task. Your name: comments-composables. Your folders (relative to the frontend folder named there): src/app/composables, src/app/plugins, src/app/stores, src/app/middleware. About 120 files have such comments. Work through every one of them; comments only, no code. Do not start other agents.
```

### comments-components: Rewrite comments: components, ui, blocks

Started 13:21 UTC, on Claude Sonnet.

```text
Read <scratchpad>/COMMENTS.md and do that task. Your name: comments-components. Your folders and files (relative to the frontend folder named there): src/app/components, src/app/ui (without src/app/ui/theme), src/app/blocks, src/app/layouts, src/app/pages, src/app/builder, src/styles, src/index.html, src/app/app.ts, src/app/error.ts. About 80 files have such comments. Work through every one of them; comments only, no code. Do not start other agents.
```

### comments-shared: Rewrite comments: shared, utils, core

Started 13:21 UTC, on Claude Sonnet.

```text
Read <scratchpad>/COMMENTS.md and do that task. Your name: comments-shared. Your folders and files (relative to the frontend folder named there): src/app/shared (without src/app/shared/openapi and src/app/shared/openapi-allauth), src/app/utils, src/app/core, src/app/i18n, src/app/private-preview, src/app/types, src/app/vendor, src/app/ui.config.ts, and also the folder tests (its specs, helpers and fixtures were carried over too; there, `test/nuxt/...`, `pnpm vitest run --project=unit test/unit/...` become `tests/unit/...` and `npm test -- tests/unit/...`; a test's title or any string stays as it is). About 130 files have such comments. For the tests folder there is no copy for the checker: make one first with `cp -r tests <scratchpad>/comments-before/`. Work through every file; comments only, no code. Do not start other agents.
```

## Appendix B. Instructions the agents shared

### Rules for everyone (`RULES.md`)

```text
# Shared rules for every agent on this migration

GOAL: migrate the GrooveShop storefront (Nuxt 4 + Nitro/Node) to Angular 22 (frontend) + Python/FastAPI (backend).
Same features, same URLs, same JSON, same look. Nothing silently dropped or simplified.

PATHS
- SRC  = <projects>/grooveshop-storefront-ui-node-nuxt      READ ONLY. Never write there.
- REF  = <scratchpad>/original   installed copy of SRC (node_modules, .nuxt, .output). Reference app. Do not edit its source.
- OUT  = <projects>/grooveshp-storefront-ui-angular-python    the migrated project (backend/, frontend/, tools/, doc/)
- scratchpad = <scratchpad>
Write only in OUT (your own files, listed in your brief) and in scratchpad.

MACHINE: Windows 11, 16 GB RAM with ~4 GB free. Shell: Git Bash.
- Anything heavy (ng build, ngc/tsc over the project, nuxt build/start, playwright) runs through
  `bash <scratchpad>/heavy.sh <command>` so only one runs at a time.
- Slow commands: split independent parts and run them at the same time in one tool call; scripts finish in about a minute.
- Python: use OUT/backend/.venv (Python 3.12). Active `python` on PATH is another project's venv: never install into it.
- Stop only processes you started, by pid. Never delete something you did not create.
- No git commits. No publishing or uploading of anything. Never put the user's name, email or project in a request to an outside service.

QUALITY
- Idiomatic, typed, readable code. Short docstring/comment where the WHY is not obvious; keep the source's important
  "why" comments in condensed form. No dead code, no TODO stubs, no fake data in product code.
- If something cannot be carried over, do not hide it: list it in your final report and log.
- Report honestly: what you ran, what passed, what failed, what you did not check.

LOG: write <scratchpad>/ailog/<your-agent-name>.md as you go: what you ported (source -> target), decisions, commands run
with real results, known gaps. It is merged into the project's AI development log. Plain facts, no personal data.
```

### What the backend modules offer each other (`BACKEND_CONTRACT.md`)

```text
# Backend contract (FastAPI port of server/ + the parts of shared/ the server uses)

The Node/Nitro server is a backend-for-frontend: it resolves the store (tenant), proxies to the upstream Django REST API,
keeps sealed sessions, caches, and serves SEO documents. The Python backend is a 1:1 port of it. Django stays upstream.

NAMING IS THE CONTRACT. Everyone can predict where a thing lives without asking:
- server/utils/fooBar.ts            -> backend/app/core/foo_bar.py           (or app/builder/, see owner table)
- exported fn  useFooBar(event, x)  -> foo_bar(ctx, x)     (drop `use`, snake_case, `event` becomes `ctx: RequestContext`)
- exported fn  doThing()            -> do_thing();  constants keep UPPER_CASE; types -> dataclass/pydantic PascalCase
- shared/utils/x.ts, shared/constants/x.ts -> backend/app/shared/utils/x.py, backend/app/shared/constants/x.py (snake_case)
  Port the shared modules YOUR files import, if not there yet; check first, another agent may have written it.
- server/api/a/b/index.get.ts, [id].put.ts ... -> backend/app/api/a/b.py : one APIRouter per resource folder, named `router`,
  full path on each route or via prefix. app/main.py includes routers found by walking app/api and app/routes
  (every module that has a `router` attribute), so nobody edits main.py. Static paths must be declared before `{param}` ones.
- server/routes/** -> backend/app/routes/**, server/middleware/N.x.ts -> backend/app/middleware/x.py

CORE API (owned by agent backend-core; the others code against it immediately)
  app/core/context.py
    class RequestContext: request (starlette Request), tenant (dict | None, the resolve payload, camelCase keys as on the wire),
      tenant_host: str, locale: str ('el'|'en'), device_class: str, request_id: str, log: BoundLog (.set(**fields), .info/.warn/.error),
      response_headers: MutableHeaders (added to whatever response is sent), set_cookie(...), delete_cookie(...),
      state: SimpleNamespace for anything else event.context held
    Ctx = Annotated[RequestContext, Depends(get_context)]      # what routes take
  app/core/backend_fetch.py
    backend_fetch(ctx) -> BackendClient;  backend_fetch_for(tenant_host, locale=None, headers=None) -> BackendClient
    BackendClient: await client(url, method='GET', query=None, body=None, headers=None, timeout=None) -> parsed JSON | None
                   await client.raw(...) -> httpx.Response ;  raises FetchError(status, data, headers) on non-2xx
  app/core/error.py      FetchError, HttpError(status, message, data=None) (= createError); global exception handlers in main
                         reproduce handleError exactly, so a route needs NO try/except unless the source does something special
  app/core/parser.py     parse_data_as(data, Model) -> JSON-ready python (camelCase, unknown keys stripped, like z.object)
                         validation failure -> the same 422 "Data parsing failed" contract error as the source
  app/core/cached_route.py  @cached_route(name=..., max_age=..., swr=..., key=lambda ctx: ...)   (goes under the router decorator)
                            cached_function(name=..., max_age=..., swr=..., key=...) for defineCachedFunction
  app/core/cache_key.py  tenant_cache_key(ctx, suffix), hashed_cache_key(...)
  app/core/store_feature.py  require_store_feature(ctx, 'cart')
  app/core/auth.py / user_session.py / cart_session.py   create_headers(...), get_user_session(ctx), cart_session(ctx) ...
  app/core/validation.py  validated_query(ctx, Model), validated_body(ctx, Model), router_params(ctx, Model)
                          -> 400 with data.issues shaped as the source's (getValidatedQuery / readValidatedBody / parseRouterParams)
  app/settings.py        settings = get_settings(); snake_case of runtimeConfig keys: settings.api_base_url, settings.django_url ...
  app/schemas/django.py, app/schemas/allauth.py    pydantic v2 models GENERATED from openapi/schema.yml and openapi/allauth-schema.yml
      naming: zod `zListProductQuery` -> `ListProductQuery`, `zListProductResponse` -> `ListProductResponse`, `zProduct` -> `Product`.
      dates and decimals stay strings exactly as sent (no reformatting on the way through).
Hand-written zod bodies in shared/schemas/** -> app/schemas/<name>.py by whoever needs them.

RULES
- Same path, method, status codes, response headers, cookies' semantics, cache TTLs and cache-key ingredients, error bodies.
- Every env var is read as the new name without prefix AND the old NUXT_* name, so an existing .env keeps working.
- async everywhere; httpx.AsyncClient shared; type hints everywhere; ruff-clean (line length 120); python 3.12 syntax.
- Tests: pytest + respx (upstream mocked) for the behaviour that matters in your area. Take the source's own specs
  (test/unit/server/**) as the list of behaviours and port the important ones. Each agent's tests live in backend/tests/<area>/.

SSR GATEWAY (backend-core)
- FastAPI is the public origin (port 3000 by default). It serves /api, /auth, SEO documents, static files (the Angular browser
  build and public/), /_ipx images; every other GET is a page: proxied to the Angular SSR server
  (settings.ssr_origin, default http://127.0.0.1:4000), with the page caching, CSP, theme/font injection, render budget,
  redirects, robots and error handling that Nitro's middleware, route rules and plugins did.
- To Angular it sends header `x-storefront-context`: base64url(JSON) {tenant, tenantHost, locale, deviceClass, session (the public
  user session: loggedIn, user...), nonce, requestId, publicConfig, colorMode, headHtml?}. In the browser without SSR (ng serve)
  the same JSON comes from GET /api/_context.
- During SSR Angular calls FastAPI at its own origin with the visitor's cookie, `x-forwarded-host` and `x-ssr-secret`
  (settings.ssr_secret); only with a valid secret is x-forwarded-host believed as the tenant host.
- If the SSR server is not reachable, serve the built index.csr.html with the right status (never a blank error).

---
# Core API as built (backend-core, binding)

GENERAL
- JSON flows through as plain dicts with the WIRE names (camelCase), as in the source. Models validate and strip; they are not
  carried around. `parse_data_as` is SYNC; `validated_query`, `validated_body`, `router_params` are ASYNC. All four return
  JSON-ready python (dict/list/scalar) exactly like zod's output: absent optional keys stay absent, defaults are filled in.
- A route returns dict / list / str / None. None -> 204 with no body (as h3 does). Returning a starlette Response also works.
  Status other than 200: `ctx.status_code = 201`. Response headers: `ctx.response_headers["X"] = ...`; cookies: `ctx.set_cookie`.
- Routes do not catch: FetchError, HttpError and contract errors raised anywhere are answered as `handleError` does.
  Allauth routes that used `forwardAllAuthFlow` / `handleAllAuthError`: `except Exception as e: return await forward_all_auth_flow(ctx, e)`
  or `await handle_all_auth_error(ctx, e)` (always raises), both in app/core/error.py. `forward_upstream_documented_error(ctx, e, Model)` too.
  `return await handle_error(ctx, e)` exists for a route that must do something first.

app/core/context.py    RequestContext: .request .method .path (decoded? no: as sent) .query (dict[str, str | list[str]], h3 getQuery) .headers
                       .header(name) -> str|None  .cookie(name) -> str|None  .url (yarl-free: starlette URL)
                       .tenant .tenant_host .locale .device_class .request_id .log .status_code .response_headers .state .client_ip
                       .set_cookie(name, value, *, max_age=None, http_only=False, secure=None, same_site="lax", path="/", expires=None)
                       .delete_cookie(name, *, path="/")  .response_cookies() -> list[str] (Set-Cookie lines so far)
                       .redirect(url, status=302) -> Response ; .run_later(coro) = event.waitUntil
                       Ctx = Annotated[RequestContext, Depends(get_context)]; current_context() -> RequestContext | None (contextvar)
app/core/log.py        `log.info/warn/error/debug(tag_or_none=None, message=None, **fields)`  e.g. log.warn(tag="tenant", message="...", domain=d)
                       ctx.log.set(**fields) adds to the request's wide event
app/core/storage.py    cache_storage() -> .get_item(key) .set_item(key, value, ttl=None) .remove_item(key) .get_keys(prefix="") (= useStorage('cache'))
app/core/backend_fetch.py  as in the contract; `timeout` is in MILLISECONDS (READ_LIMIT_MS ... in app/core/django_limits.py);
                       `query` drops None, repeats lists, writes true/false; `body` dict/list -> JSON, bytes/str as is, `files=`/`form=` for multipart.
                       `client.raw(...)` returns httpx.Response and raises FetchError on >= 400 too.
app/core/proxy.py      proxy_upload(ctx, url, headers=None) -> Response : h3 proxyRequest with UPLOAD_FETCH_OPTIONS + refuseUpstreamFault
app/core/parser.py     parse_data_as(data, Model, status=422, message="Data parsing failed"); safe_parse(data, Model) -> (ok, value)
app/core/validation.py request_validation_error(issues) -> HttpError ; validated_query/validated_body/router_params(ctx, Model)
app/core/error.py      HttpError(status, message=None, data=None, *, status_text=None); FetchError(.status .status_text .data .headers .message)
app/core/cached_route.py   @cached_route(name, max_age, key, swr=True, stale_max_age=None, varies=(), should_bypass_cache=None, valid_until=None)
                       @cached_function(name, max_age, key, swr=True)  (key gets the same args as the function; use hashed_cache_key)
                       Inside a cached route ctx carries NO visitor headers (as Nitro strips them).
app/core/api.py        read_every_record(tenant_host, url, keep, locale=None), create_cached_fetcher(name, max_age, swr, keep), get_mime_type
app/core/auth.py       create_headers(ctx, session_token=None, access_token=None), get_all_auth_headers(ctx), get_all_auth_access_token(ctx),
                       require_all_auth_access_token(ctx), process_all_auth_session(ctx, response), store_all_auth_tokens(ctx, session_token=, access_token=),
                       request_has_session(ctx), read_user_session(ctx), fetch_user_data(ctx, response), require_user_session(ctx)
app/core/user_session.py   get_user_session, replace_user_session, clear_user_session, write_user_session(ctx, change, starts=False),
                       end_user_session(ctx, by, at_once=False), while_session_may_change(ctx, change), session_moved_meanwhile(ctx),
                       session_judged_in(ctx), request_began_at(ctx)
app/core/cart_session.py   get_cart_session, update_cart_session(ctx, cart_id), get_cart_identity_headers, get_cart_headers, handle_cart_response, clear_cart_session
app/core/{rate_limit,read_capped_json,internal_auth,idempotency_key,locale,tenant,tenant_host,request_tenant,tenant_setting,note_in_time,...}.py : 1:1 snake_case.

SCHEMAS (app/schemas/django.py, allauth.py): pydantic v2 BaseModel classes, names = zod names minus `z`; enums are `Literal[...]` type aliases,
arrays/refs are plain type aliases, so pass any of them to parse_data_as. Python attribute = wire name.
Hand-written ones: subclass `app.schemas.base.WireModel` (strips unknown keys, strict types, attribute = wire name); an optional key (zod `.optional()`) is
`x: Opt[str] = MISSING` (null refused, absent stays absent), `.nullish()` is `x: Opt[str | None] = MISSING`, `.default(v)` is `x: str = v`.
String helpers in app.schemas.base: IsoDateTime, IsoDate, Url, Email, Uuid (strings are validated, never reformatted).

app/core/page_render.py (backend-core, for backend-content's `.md` mirrors)
    async render_page(ctx: RequestContext, path: str) -> Response   (.status_code, .headers, .body)
      The page at `path` (path + optional query, on ctx's store), as the gateway answers it to an ANONYMOUS visitor: goes through
      the page cache, the CSP and head injection, sends no session, and never through markdown negotiation (so a `.md` route may
      call it for its own page). A redirect is not followed: 30x with its `location`. An SSR server that is down answers the
      CSR shell with the status the gateway would use.

SPLIT core / content (agreed by the lead)
- core: every middleware and plugin (markdown-negotiation, ai-ready-gate, tenant-canonical, indexnow-key, tenant-favicon,
  builder-render-epoch, edge-cache), page cache + route rules (the /sitemap.xml and /news-sitemap.xml caches included), admin/cache/purge.
- content exposes, core calls: app/builder/theme_head.py theme_head_html(ctx), request_store_theme(ctx);
  app/builder/document_purge.py builder_document_matchers, builder_record_data_matchers, move_builder_epoch(host), watch_builder_epoch(ctx);
  app/builder/session.py require_builder_staff(ctx), builder_framing(ctx); app/builder/ai_surfaces.py;
  routes /sitemap.xml, /news-sitemap.xml, /robots.txt, feeds, /manifest.webmanifest, /.well-known/**, /llms.txt, /<route>.md.
  Those routes are PLAIN handlers: do not cache /sitemap.xml or /news-sitemap.xml yourselves, the route rules in core do.

app/core/render_budget.py   `with render_budget(arrived_at):` (epoch ms) one time budget for all reads of a page being rendered;
                       within_render_budget(awaitable) -> 504 when it is used up; render_time_is_up(); outside_render_budget(job)
app/gateway/page_context.py  page_context(ctx, path, *, anonymous=False, error=None) ; public_session(ctx)
app/gateway/ssr.py     render_page(ctx, url, *, anonymous=False, error=None) -> RenderedPage

GATEWAY AS BUILT (between FastAPI and the Angular server)
- Order (app/gateway/asgi.py): files of the build -> moved addresses -> app/middleware -> FastAPI route -> unknown `/api` = 404 JSON
  `Page not found: <path>` -> page (cache or render). Every answer but a file leaves through app/gateway/answer.py.
- FastAPI asks `GET {SSR_ORIGIN}{path and query}` with `x-storefront-context` = base64url JSON, no padding:
  {tenant, tenantHost, origin, locale, deviceClass, anonymous, session, colorMode, nonce, requestId, arrivedAt, publicConfig, robots, error},
  and `x-forwarded-host`, `x-forwarded-proto`, `x-ssr-secret`; unless `anonymous` also the visitor's cookie, user-agent,
  accept-language and referer.
- Calls of the Angular server to `/api`: `x-ssr-secret` (SSR_SECRET, same value on both sides) and `x-forwarded-host` name the store;
  `x-ssr-arrived-at` (= context.arrivedAt) puts the read in the page's time budget, without it the read has none;
  `x-language` states the language (without it: the store's default); cookie only for a page that is not anonymous.
- Answer: status, `location` for a redirect, `x-degraded-render: 1` when a part is a fallback (then no cache keeps it). Kept headers:
  content-type, location, cache-control, x-robots-tag. A 5xx that is not HTML is a crash: the error page is rendered instead.
- `error` {status, statusCode, statusText, statusMessage, message, data?}: render the error page; the status stays the gateway's.
- Robots: `context.robots` is the rule of the address, for the page's meta. The page's own `x-robots-tag` wins over the gateway's.
  On every page with a status >= 400 the gateway sets header and meta to `noindex, nofollow`: the app writes no robots meta there.
- In a browser without a rendered page: `GET /api/_context?path=<location.pathname>` = the same object plus `headHtml` (the theme).
- The gateway puts the store's theme before `</head>` and the nonce on every script and preload link.
- Page keys hold the Host WITHOUT its port, so a purge for a store matches in development too. Purge header: `X-Cache-Purge-Token`.
- `/chat` is no route here (nor was it in the source's server): a dev proxy points it at AGENT_GATEWAY_URL itself.
- Containers: SSR_HOST=0.0.0.0, SSR_PORT=4000, API_GATEWAY_ORIGIN=http://backend:3000 (docker/compose.yaml).
```

### How the component library is written (`UI_CONVENTIONS.md`)

```text
# Conventions of the Angular UI library (frontend/src/app/ui), the Angular counterpart of @nuxt/ui v4

Read the finished samples first: src/app/ui/{icon,link,button}/, ui/core/{slot,attrs,theme,tv}.ts, core/reactivity.ts, core/app-config.ts, core/routing/router.ts.
Reference: REF/node_modules/@nuxt/ui/dist/runtime/components/<Name>.vue (+ .d.vue.ts for prop types) and reka-ui (REF/node_modules/.pnpm/reka-ui*/node_modules/reka-ui/dist) for behaviour.
Themes are already in src/app/ui/theme/*.ts (generated from the original; never edit them).

THE RESULT MUST LOOK AND BEHAVE THE SAME: same elements, nesting, classes, `data-slot`, `data-state`, roles, aria-*, ids linked, keyboard
behaviour, focus handling, open/close animation classes. Compare your template with the .vue file line by line.

1. Files: ui/<kebab-name>/<kebab-name>.ts (+ .html when the template is more than ~25 lines). Class `Ui<Name>`, selector `ui-<kebab-name>`.
   Export from ui/index.ts (append a line; keep the file alphabetical by path; re-read it just before editing, others edit it too).
2. Standalone, OnPush, signal inputs only. Angular 22, zoneless: no ngZone, no ChangeDetectorRef, no lifecycle-hook classes where a signal does.
3. Host element: `host: { 'data-host': '' }`. It is `display: contents` through global CSS, so layout sees through it. Never style the host.
4. Inputs have the same camelCase names as the Vue props. Every optional input accepts `undefined` (`input<boolean | undefined>(false)`);
   where the default matters use `input('md', { transform: orDefault('md') })`.
   v-model -> `modelValue = model<T>()`; `v-model:open` -> `open = model<boolean>()`; same for page, expanded, etc. An uncontrolled component
   (nothing bound) must work too, and `defaultValue`/`defaultOpen` are honoured.
5. Fallthrough: `rootClass = input<ClassValue>()` replaces Vue's `class`; `rootAttrs = input<RootAttrs>()` replaces `$attrs`; `ui = input<UiOverrides>()`.
   Put them on exactly the element that the Vue component puts `class` / `$attrs` on.
6. Outputs: camelCase of the Vue event. A name that a DOM event also has gets this other name, always:
   click->clicked change->changed input->inputted submit->submitted reset->resetted select->selected close->closed open->opened focus->focused
   blur->blurred error->errored load->loaded cancel->cancelled toggle->toggled scroll->scrolled drag->dragged copy->copied keydown->keydowned
   `update:x` is the model of rule 4. `after:leave` -> afterLeave. Native DOM events on the root bubble through the host, so do not re-emit them.
7. Slots: named and scoped slots are `<ng-template uiSlot="name" let-x="x">`; collect them with
     readonly slotTemplates = input<SlotMap>();
     private readonly slotRefs = contentChildren(UiSlot);
     protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
   and draw with `<ng-container [ngTemplateOutlet]="tpl" [ngTemplateOutletContext]="{ ... }" />`, passing every slot prop of the Vue component
   plus `ui: styles()`, and the Vue fallback in @else. Slot names keep their Vue spelling, dynamic ones too (`item-label`, `body-cell`, `<item.slot>`).
   The default slot is `<ng-content>` (with the Vue fallback inside it, and `<ng-content select="[uiSlot]" />` placed first in the template so
   that slot templates do not count as content). A default slot that is scoped or repeated is also accepted as `uiSlot="default"`.
   A component whose default slot is a trigger (Modal, Popover, Tooltip, DropdownMenu, Collapsible...) wraps nothing around it: the first
   element inside the projected content is the trigger (reka's `as-child`): put aria/data attributes, id and listeners on it. Projected
   Angular components have `data-host` hosts: the trigger is the first descendant element without `data-host`.
8. Class building: `styles = componentTheme('modal', theme, () => ({ ...variants }))`, then `styles().content({ class: [ui()?.['content']] })`.
   Same variants and the same `class` order as the Vue file.
9. Icons: `<ui-icon [name]>`; default icons from `useAppConfig().ui.icons[...]`. Links: `a[uiLinkTo]`.
10. Overlays: Angular CDK (`@angular/cdk/overlay`, `a11y` FocusTrap/ListKeyManager, `portal`), or @floating-ui/dom if CDK positioning cannot
   reproduce the original's placement/`--reka-*` CSS variables that the theme reads (set those variables; the theme files use them).
   Put portalled content directly in <body> as reka does (theme classes position it): no CDK backdrop or panel styling, no CDK prebuilt CSS.
   Escape, outside press, focus trap and return, scroll lock, nested overlays (only the top one reacts), `dismissible`, SSR: closed overlays
   draw nothing on the server; an open one must not crash there.
   Shared overlay code lives in ui/core/overlay/ (owner: agent ui-overlays; others import it).
   Exit animations: keep the element with data-state="closed" until its CSS animation ends, then remove it (as reka's Presence does).
11. Forms: ui/core/form-field.ts (owner: agent ui-forms) is the port of useFormField: FORM_FIELD / FORM tokens by DI; name, size, color, error,
   id, aria-describedby, aria-invalid, input/blur/change/focus bus. Field groups: ui/core/field-group.ts (owner: ui-forms).
12. Texts: `useLocale()` texts of Nuxt UI (aria labels, "No data"...) come from ui/core/locale.ts (owner: ui-overlays): el and en, copied from
   @nuxt/ui/dist/runtime/locale/{el,en}.js, following the page's language (`useRouter().locale()`).
13. SSR safe: no window/document at construction; DOM work in afterNextRender / effects guarded by isPlatformBrowser.
14. Imports: `@ui` only from outside ui/; inside ui/ import relatively, to avoid cycles.
15. `as` is a keyword in Angular 22 templates: write `this.as()`. `input()`/`model()`/`contentChildren()` only as direct field initialisers.

Only the features that the application uses must be complete (see your list: grep SRC/app for `<U<Name>` and for `LazyU<Name>`, `resolveComponent`, and
SRC/shared/builder/nuxt-ui/elements.json: those elements are placed by merchants with any of the listed props). Props nobody can reach may be left out: list
them in your log. Do not invent props.

CHECK: `bash <scratchpad>/tc.sh "ui/<yours>"` typechecks the app (about a minute; prints errors matching the filter; WIDTH/N env vars widen it).
Other agents' files may be broken for a moment: only fix your own.
BROWSER CHECK: put a demo page per component group in src/testing/gallery/<agent>.ts (a standalone component using your components in the variations the app
uses), and render it next to the original: ask for how in scratchpad/GALLERY.md (owner: ui-forms writes that harness first: a client-only Angular build of the
gallery pages, plus a small Nuxt-side equivalent is NOT needed: compare with the Vue template and theme instead). Test keyboard and pointer behaviour with
playwright-core (REF/node_modules; chromium is installed) against your gallery page. Look at a screenshot.
```

### How a library component is shown and tested (`GALLERY.md`)

````text
# Component gallery (owner: ui-forms)

A client-only Angular build of ONE page of components, without backend, SSR or the rest of the app. Build: ~4 s.

ADD A PAGE: `OUT/frontend/src/testing/gallery/<agent>.ts` (one per component group: `<agent>-<group>.ts` is fine)

```ts
import { Component } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';   // import components from their files, NOT from '@ui':
import { showGallery } from './harness';                 // the index pulls in everybody's half-done work

@Component({ selector: 'gallery-buttons', imports: [UiButton], host: { 'data-host': '' }, template: `<main class="p-6 space-y-4">…</main>` })
class ButtonsPage {}

showGallery(ButtonsPage);           // last line: the file is the entry point. Second argument: extra providers
```

BUILD:  `cd "<projects>/grooveshp-storefront-ui-angular-python" && bash <scratchpad>/heavy.sh node tools/gallery/gallery.mjs build <page>`
        Only that page and what it imports is typechecked. Output: frontend/.gallery/<page> (never dist/).
SERVE:  `node tools/gallery/gallery.mjs serve <page> 4300` (choose your own port, stop it when done)
ADDRESS: `?dark` dark mode, `?design=volt` the Volt design, a path under `/en/` for English (default Greek).

TEST / SCREENSHOT with a script of your own in scratchpad (it serves the build on a free port by itself):

```js
import { openGallery } from 'file:///D:/Practice%20Proj/grooveshp-storefront-ui-angular-python/tools/gallery/gallery.mjs'
const { tab, problems, close } = await openGallery('buttons', { path: '/?dark', context: { viewport: { width: 390, height: 800 } } })
await tab.keyboard.press('Tab')                                   // `tab` is a Playwright page
await tab.screenshot({ path: '<scratchpad>/buttons.png' })        // then look at it with Read
console.log(problems)                                             // console errors and exceptions
await close()
```
Run it: `PLAYWRIGHT_HOME=<scratchpad>/original bash <scratchpad>/heavy.sh node <scratchpad>/my-test.mjs`

STYLES: src/styles/main.css is the real stylesheet (tokens, utilities, hand-written rules); classes are found in src/app/** and in the gallery pages.

HOSTS: every component host has `data-host` (display: contents). `postcss/see-through-hosts.mjs` rewrites all compiled utilities so that they see
through hosts: `space-*`, `divide-*`, `first:`, `last:`, `only:`, `*:`, `has-[>…]`, `[&>…]`, `peer-*`, `empty:` behave as if hosts were not there (up to 3
nested hosts; a host that draws nothing does not count). So use the original's classes unchanged. Not covered: `:nth-child(2…)` and
`first-of-type`/`last-of-type` when one host draws several roots; hand-written CSS outside `@layer utilities` (component `styles`): use
descendant selectors there, or count the hosts in. Put `data-host` on `<router-outlet>` too.

PARITY of the stylesheet with the original build:
  `node tools/parity/compare-css.mjs <scratchpad>/original/.output/public/_nuxt/entry.CANkSSch.css` ("different" must stay at the 6 theme/property lists;
  "missing" shrinks as files are migrated)
  `node tools/parity/check-see-through-hosts.mjs <that css> <scratchpad>/original` tests the plugin on random trees in Chromium.

TEMPLATES: ngc reports no template errors (NG…) while any TypeScript error is left anywhere in the project. A typecheck without errors in your folder
does not cover your templates until the whole project is clean; a gallery build of a page that uses them does.

PAGES OF THE APP: gallery builds swap `src/app/pages/page-table.ts` for an empty one (`fileReplacements` of the project `gallery` in angular.json).
Components that look a page up in the table find none there.
````

### How to repair converted code (`FIXING.md`)

```text
# Finishing the converted application code by hand

Read RULES.md first (paths, machine, quality, honesty). UI_CONVENTIONS.md tells how the `@ui` library is used.

STATE. A compiler of ours (OUT/tools/vue-to-angular) turned every `.vue`/`.ts` file of the original `app/` and `shared/` into Angular source
in OUT/frontend/src/app. It is FROZEN: never run it into the project again. The files are ordinary source now, to be edited by hand.
What is left are the places a machine could not translate, each of which shows as a type or template fault.
Original of a file: `components/product/card.ts|html|i18n.ts` <- `SRC/app/components/Product/Card.vue`
(`components/x/y-z` <- `app/components/X/YZ.vue`; `composables/use-x` <- `app/composables/useX.ts`; `@shared` <- `shared/`).
The converter's own notes on what it could not do: `issues.txt` (scratchpad), one line per source file. Go through the lines of your files too:
some are faults no type check sees (`v-show on a component`, `function ref`, `the value of an assignment to a signal is used`, `uses h`, ...).

CHECK (24 s, one at a time through the lock; everything also lands in scratchpad/check.out, so read that instead of running again when
somebody has just run it):
    bash <scratchpad>/heavy.sh node --max-old-space-size=5000 <scratchpad>/check.mjs "<regex of your files>"
Fix many files between two runs. Goal: 0 faults in your area, by doing what the original does, never by silencing:
no `any`, no `$any(...)`, no `as unknown as`, no `// @ts-ignore`, no invented default that hides missing data, no dropped feature.

HOW CONVERTED COMPONENTS LOOK
- Sync components: Vue refs/computed/props are class fields that are signals. `props.x` = `this.x()`; refs `x.value = 1` = `x.set(1)`.
- Components with a top-level `await` keep their whole script in `setup(async () => { ...; return { ... } })` as `vm`; the template reads `vm.name`.
  What the template needs must be in the returned object.
- `useI18n()` texts are in `<name>.i18n.ts`; scoped styles in `<name>.css`.
- Core replacements of Vue/Nuxt/VueUse are in `src/app/core/*` (`@core/reactivity`, `lifecycle`, `app-context`, `async-data`, `http`, `browser`,
  `routing/*`, `i18n`, `head`, `store`, `suspense`, `lazy-component`, ...). Read the one you need. Owner: the main session. Missing something small
  there? Add it if it is purely additive and say so in your report; anything else: SendMessage to `main`.
- `core/api-routes.ts`: `$fetch`/`useFetch`/`useApi` know what each `/api` address answers.
- `ui/**` is finished and tested. A small additive fix is fine (say so in the report). Do not change its behaviour.

USUAL CAUSES AND THE WANTED FIX
- A signal read twice does not narrow. In scripts take it into a const first (`const product = this.product(); if ('master' in product) ...`).
  In templates `@let` or `@if (x(); as name)`, or `!` where the surrounding `@if` already proves it.
- A type that the original accepted as optional (`string | undefined` into a required prop): look at what the original declares and passes, then give the
  receiving input the honest type (e.g. `input<string | undefined>()`), if it really handles it.
- A template ref is `Signal<T | undefined>` here, `T | null` in Vue: widen the receiver to `| null | undefined`.
- `useTemplateRef('name')` inside a composable: the composable takes the element as a signal parameter; the component passes its `viewChild`.
  Changing a composable's signature is fine when all its callers are updated (grep them, tell the owner of the caller if it is not yours).
- `h(...)` render functions: table `cell`/`header` functions -> `<ng-template uiSlot="<column id, dots as _>-cell" let-row="row">`; elsewhere a small
  component of its own with a template, or `ng-template`s. `resolveComponent`/`<component :is>` -> `[uiDynamic]`, `[uiDynamicProps]`, `[uiDynamicSlots]`.
  In `[uiDynamicProps]`, handlers must have a stable identity: build the object in a `computed`, not in the template (else NG0103).
- `getCurrentInstance()`: used for "what element is mine / am I hydrating": `inject(ElementRef)`, `isHydrating` helpers of `@core/app-context`.
- `ref.$el` -> the component's `element`/`inputRef()` (see its class). `emit(name, a, b)` with two values -> one output object or tuple.
- NG8009 `track` may only use the item, `$index` and class members: an outer loop variable in the key is not needed, as keys only count within a loop.
- Unknown inputs: `rootAttrs` on ui-modal/ui-slideover/ui-popover/ui-dropdown-menu had no effect in the original: remove. `[fuse]="{ resultLimit }"`
  -> `[resultLimit]`. `(keydown.capture)` on a ui component -> `[rootAttrs]="{ onKeydownCapture: ... }"`.
- Toast titles written as `title: () => h(...)`: see `ui/toast` for what a toast takes; draw the same words and marks.
- Leftover Vue names (`vue`, `@vueuse/core`, `h`, `Ref`) must be gone from imports and comments of what you touch, but keep comments that explain WHY,
  reworded for Angular where they speak of Vue/Nuxt machinery that is not here.

The result must behave and look exactly like the original: open the `.vue` file beside each one you repair and compare what you change.
Report at the end (short): files repaired by kind, anything you could not carry over or are unsure of, additive changes in core/ or ui/, last check result.
Log: scratchpad/ailog/<your name>.md.

CHANGED SIGNATURES (main session, done; callers are yours to update)
- `useItemListTracking(id, name, products, offset, listElement)`, `useProductSuggestions(props, suggestionStrip)`,
  `useCheckoutPlace(step, awaits, stepper)`, `useContactAttachmentsControl({ t, filePicker })`,
  `useCodeEntry({ input: () => this.codeInput(), ... })` (`input` answers the `UiPinInput` or `UiInput` instance): the element that the composable
  used to look up by its template-ref name is now a parameter, an `ElementTarget` (signal of an element or ElementRef). In the component:
  `viewChild<ElementRef<HTMLElement>>('listElementRef', { read: ElementRef })`. The ref may sit on a component tag: `unrefElement` finds the element
  that component draws.
- `usePromotionTracking(...)(index, name)` gives a stable object with `ref` and `onClickCapture`; `[uiAttrs]`/`rootAttrs` understand a `ref` function now
  (called with the element, and with `null` when it goes). So `...vm.promotion()` in an attribute object just works.
- Trails: `trail.crumbs.set(() => ({ component: PageBreadcrumb, props: { ... } }))`; `useCustomPage(slug, label => ({ component: X, props: { label } }))`;
  `PageTrail` gives `() => this.defaultSlot()`; the `page_trail` element draws `trail.crumbs()?.()`, a TemplateRef or `{ component, props }`
  (`TrailDrawing` in `composables/use-page-trail.ts`).
- `onReactivated` is gone: pages are never kept alive, in the original neither, so it never ran.

PROPS THAT FALL THROUGH (found by fix-webside; no compiler reports it)
Vue hands undeclared props down to the root of a wrapper. When that root is a component, they were props of it. The converter put them in
`[rootAttrs]="{ size, icon, ... }"`, where they would become meaningless DOM attributes. List them (2 s, needs no lock), from `frontend/src/app`:
    python $S/fallthrough.py
It must print nothing for your callers when you are done. The wrapper gets real inputs with the camelCase names that its callers use (only those), typed
like the inner component's inputs, and binds them; the callers bind `[size]`, `icon="..."`. `name`, `title`, `type`, `value` count as real attributes in
that list: check by eye whether the inner component has an input of that name. Real attributes of the element that is drawn (alt, loading, fetchpriority of
an image) may stay in rootAttrs when the inner component passes them on to that very element; if so, add the name to REAL with a comment.
Owners of the wrappers: fix-shop: button-product-add-to-favourite, cart-extras, form-password-input, form-picker, region-picker, img-with-fallback,
marketing-opt-out, pagination, product-image, user-avatar, withdrawal-link. fix-builder: page-section-button, page-section-words, steps, dynamic-form.
fix-webside: every app-webside-*. Each agent fixes the CALLERS in its own area, for the wrappers of others too, with the names in the list in camelCase
(`page-size` -> `pageSize`). shop-time: done, inputs of TimeText.

SILENT FAULTS (no check reports them; clear them in your area)
a. LOST `this`: class methods handed on bare (`onMounted(this.load)`, `watch(x, this.restart)`, `.map(this.nodeName)`) throw when called. Use arrow functions.
   `python $S/fs-unbound-others.py` lists them (lines marked TEMPLATE are false hits). Known: builder/assistant.ts (3), builder/publish.ts (2).
b. MENU_HYDRATION is pointermove, pointerdown, focusin: `@defer (on immediate; hydrate on hover; hydrate on interaction)`, not `hydrate on interaction` alone.
   Known: variants/webside/page/navbar.html:24.
c. CONTEXT OF FORWARDED SLOTS: a template finds providers from where it is WRITTEN. A component that provides a context and draws a template it was
   handed (an input, `slotTemplates`, a forwarded slot) needs `[ngTemplateOutletInjector]="injector"` with its own `inject(Injector)`.
d. Template refs nobody reads (`#xRef` whose signal lives in a composable): `ref: vm.x.set` in uiAttrs.
e. State hoisted to module level: `const x = new Map()` / `let` of `<script setup>` belongs in the class.
```

### How to rewrite comments (`COMMENTS.md`)

```text
# Task: make the comments describe the project they stand in

Project: `<projects>/grooveshp-storefront-ui-angular-python/frontend` (Angular 22 app, served behind a FastAPI backend in `../backend`).
It was migrated from a Nuxt/Vue storefront. Comments were carried over, and many still speak of the old project: `X.vue` files,
Nuxt, Nitro, Pinia, VueUse, Reka UI, `nuxt.config.ts`, `app.vue`, `<script setup>`, `v-if`, slots of `UButton`, plugins of `@nuxt/...`,
incident notes with dates about the old build, issue numbers. A reader who never saw the old project must understand every comment.

## Rules
1. **Change comments only.** Not one character of code, template, class list, string, or JSON. Comments are `/** */`, `/* */`, `//` in
   `.ts` and `.css`, `<!-- -->` in `.html`. (`nuxt-ui` folder names, `--reka-*` CSS variables, `data-reka-*` attributes, `'nuxt-ui-colors'`,
   `NUXT_PUBLIC_*` environment names, import paths and `'vue:error'`-like string literals are CODE: leave them, also inside a comment that names them exactly.)
2. Say what the code here does and why. Read the code around the comment (and the file it names) before you write; never state something you did not check.
3. A `.vue` file named in a comment becomes the file that took its place, relative to `src/app` (`Storefront/BlogPost.vue` -> `components/storefront/blog-post.ts`,
   `app.vue` -> `app.ts`, `error.vue` -> `error.ts`). Check that the file exists. "`error.vue`'s one-shot reload" -> look how `error.ts` does it.
4. Server words: Nitro routes / `server/api/...` -> the backend's route (`backend/app/api/...`, check the path); Nitro's page cache / route rules -> the backend's
   page cache (`backend/app/gateway/`). Vue hydration/Suspense/setup -> what Angular does here, or drop it when it no longer applies. Pinia store -> store. VueUse/Reka -> drop the name,
   keep the reason if it still holds.
5. A comment that only explained a quirk of the old framework, or an incident of the old build, and says nothing true about this code: delete it (whole comment). Do not leave empty lines doubled.
6. Keep the length about the same or shorter. Plain sentences, same style as the neighbours, line width like the neighbours (max 120). Do not add new comments, do not praise, do not mention the migration
   (no "was", "formerly", "ported from", "in the original").
7. Files to leave alone: `src/app/ui/theme/**`, `src/app/shared/openapi*/**`, `*.json`, anything outside your list of folders.

## How to work
- Find lines: `grep -rnE "\.vue\b|\b([Nn]uxt|[Nn]itro|[Pp]inia|[Vv]ue[Uu]se|[Rr]eka|[Vv]ue|vaul)\b|\bU[A-Z][a-z]+[A-Z]?[a-z]*\b" <folder> --include=*.ts --include=*.html --include=*.css` (skip hits that are code). `UButton`, `UModal`… are our `ui-button`, `ui-modal` (`src/app/ui`).
- "Nuxt UI" as the name of the component library whose look `src/app/ui` has: say "the UI library" (`src/app/ui`).
- A copy of `src` as it was is in `<scratchpad>/comments-before/src`. When done, run
  `node <scratchpad>/check-comments.mjs <folder>...` : it strips comments from both and reports any file whose CODE changed. Fix until it reports none of the files you edited (a file you did not touch may be listed because someone else works on it).
- Edit files with the Edit tool or small Python scripts (UTF-8, `newline='\n'`). Never run git, npm install, builds, or anything heavy. Do not touch running processes.
- Other people edit other parts of these files at the same time: re-read a file right before you write it, never write back an old copy of a whole file.
- Finish with a report of at most 15 lines: number of files changed, comments you deleted and why (grouped), anything you found in the code that looks like a real fault (file:line, one sentence each).
  Also write to `<scratchpad>/ailog/<your name>.md`: the task, the steps, the result (facts only, no personal data).

`<scratchpad>` = `<scratchpad>`
```

## Appendix C. Messages of the lead to agents at work

### 10:06 UTC, to backend-core

```text
Ownership split between backend-core (you) and backend-content, agreed by the lead.
YOU keep all middleware/plugins: markdown-negotiation, ai-ready-gate, tenant-canonical, indexnow-key, tenant-favicon, builder-render-epoch, edge-cache, page cache + route rules (including the /sitemap.xml and /news-sitemap.xml caches), admin/cache/purge.
BACKEND-CONTENT exposes for you to call: app/builder/theme_head.py `theme_head_html(ctx)`, `request_store_theme(ctx)`; app/builder/document_purge.py `builder_document_matchers`, `builder_record_data_matchers`, `move_builder_epoch(host)`, `watch_builder_epoch(ctx)`; app/builder/session.py `require_builder_staff(ctx)`, `builder_framing(ctx)`; app/builder/ai_surfaces.py; and the routes /sitemap.xml, /news-sitemap.xml, /robots.txt, feeds, /manifest.webmanifest, /.well-known/**, /llms.txt and `/<route>.md`.
PLEASE PROVIDE for content: `app/core/page_render.py: async render_page_html(ctx, path) -> tuple[int, str]`, the finished HTML of a page as the gateway would answer it to an anonymous visitor (page cache included, no recursion through markdown negotiation), used for the `.md` mirrors. Put its signature in "Core API as built".
Direct addresses (agentId, for SendMessage): backend-content = ad5ed1934e526aa16, backend-accounts = a1ce751bbe0139b16, backend-commerce = a7bd859b825f2562f, mock-django = aee07603fe7b93763.
```

### 10:06 UTC, to backend-content

```text
Your split is confirmed and passed on to backend-core as you wrote it.
For the `.md` mirrors code against `app/core/page_render.py: async render_page_html(ctx, path) -> tuple[int, str]`; I asked core to provide it. backend-core's address for SendMessage is ac6b936e56ed29a1c, so talk to it directly from here on.
```

### 10:16 UTC, to ui-forms

```text
Two inputs for the global stylesheet you own (src/styles/**, .postcssrc.json).
1) Seeing through [data-host]: instead of redefining `space-*`, `divide-*`, `first`, `last`, `*:` one by one, consider a small PostCSS plugin that runs after @tailwindcss/postcss: for each selector with a child combinator or a child-position pseudo (:first-child, :last-child, :only-child, :nth-child, :*-of-type) it adds equivalents that pass through nested hosts, e.g. `.x > :not(:last-child)` also as `.x > [data-host]:not(:last-child) > *`, up to 3 hosts deep. It would also cover arbitrary variants (`[&>div]:`, 9 uses in the app), theme classes (chat-message `*:first:mt-0`, chat-messages `[&>article]:last-of-type:`) and hand-written rules in the app's css. Beware: the root element inside a host is always :first-child/:last-child of that host, so the ORIGINAL position rules must stop matching there (`:not([data-host] > *)` or equivalent) or every item of a list would match `first:`/`last:`. Keep specificity as it was (`:where()` for what you add). Put the plugin in frontend/tools or frontend/postcss, check that the Angular builder accepts a local plugin from .postcssrc.json, and measure the css size before/after. If it does not work out, keep the per-utility way of your brief. Your decision; record it in your log.
2) Fonts: `:root{--font-stack-*}` and the metric-adjusted fallback faces are exported to OUT/backend/app/data/fonts/font-stacks.css; copy that content into src/styles/font-stacks.css. The per-store @font-face rules arrive with each page from the backend, so the stylesheet must NOT declare the web font faces themselves.
```

### 10:27 UTC, to ui-forms

```text
Shared helpers now exist in frontend/src/app/ui/core, please reuse them instead of writing your own (from ui-display, I checked that the files are there):
- primitive.ts: <ui-primitive [as]> for Vue's <Primitive :as>, and resolveAs().
- default-slot.ts: defaultSlot() = Vue's `slots.default`, undefined when nothing stands between the tags.
- dynamic.ts: <ng-container [uiDynamic]="UiButton" [uiDynamicProps]="{...}" /> = v-bind="obj" / h(component, props).
- component-icons.ts, visually-hidden.ts; ui-overlays has core/overlay/*.
Two things that wait for you:
1. core/field-group.ts and core/form-field.ts: UiButton and UiBadge still lack field-group size/orientation until field-group.ts exists. Please put those two first if they are not done.
2. Child selectors through hosts: `[data-host]{display:contents}` does not make `space-y-*`, `divide-*`, `*:`, `first:`/`last:` on a parent see what a component draws; they hit the host element. ui-display handles it inside its own components only. The global answer in src/styles is yours, and the converted application pages (about 780 components) will depend on it, so please test it with an app-like case: a native `<div class="space-y-4 divide-y">` holding three component hosts, one of them drawing nothing.
No reply needed unless one of these is impossible; put the solution in your log.
```

### 10:27 UTC, to ui-overlays

```text
Shared helpers now exist in frontend/src/app/ui/core, please reuse them instead of writing your own (from ui-display, I checked that the files are there):
- primitive.ts: <ui-primitive [as]> for Vue's <Primitive :as>, and resolveAs().
- default-slot.ts: defaultSlot() = Vue's `slots.default`, undefined when nothing stands between the tags.
- dynamic.ts: <ng-container [uiDynamic]="UiButton" [uiDynamicProps]="{...}" /> = v-bind="obj" / h(component, props); unknown props fall through to rootAttrs.
- component-icons.ts, visually-hidden.ts.
UiButton and UiLink were extended by ui-display (avatar, `as`, square without a label, bare paths localized; LinkTo's ariaCurrentValue may be null). Child selectors on a component's root (`space-y-*`, `divide-*`, `*:`, `first:`/`last:`) act on hosts, not on what they draw: handle that inside your own components, the global CSS answer is with ui-forms. No reply needed.
```

### 10:42 UTC, to ui-forms

```text
UiTextarea needs a `fixed` input (found by ui-rich while porting ChatPrompt).
Source: @nuxt/ui ChatPrompt.vue passes `fixed` to UTextarea, and Textarea.vue hands it to the theme (compound variants `fixed: false` -> `md:text-sm`). Without it the chat prompt's text is 14px instead of 16px from `md` on.
Change in ui/textarea/textarea.ts: `readonly fixed = input<boolean>();` and `fixed: this.fixed()` among the componentTheme variants. ui/chat-prompt/chat-prompt.ts already binds `[fixed]="true"` and does not compile until it is there. Please check the same for UiInput, UiInputMenu, UiSelect, UiSelectMenu and UiInputNumber wherever their Vue file has a `fixed` prop.
Also, the converted application imports these TYPE names from '@ui', so please export the ones that belong to your components (same fields as the Vue types; add missing ones as interfaces): FormSubmitEvent, FormErrorEvent, FormError, FormErrorWithId, FormSchema, FormProps, FormSlots, AuthFormField, AuthFormProps, SelectItem, SelectMenuItem, InputMenuItem, RadioGroupItem, CheckboxGroupItem, InputProps, SelectProps, SelectMenuProps, TextareaProps, RadioGroupProps, FileUploadProps, ColorPickerProps.
```

### 10:42 UTC, to ui-rich

```text
I passed the `fixed` input on to ui-forms (owner of UiTextarea) with your exact change; leave the file to them, your `[fixed]="true"` can stay as it is.
For your side: the converted application imports type names from '@ui' that match the Vue ones. Please export those that belong to your components, e.g. EditorToolbarItem, ContentTocLink, PricingPlanProps, PageCardProps and whatever else of yours the app imports as a type (grep REF/app for `from '@nuxt/ui'` and `from '#ui/types'`). The app also names UContentToc: class UiContentToc, selector ui-content-toc, if you or ui-overlays have not ported it yet, please take it.
```

### 10:42 UTC, to ui-overlays

```text
The converted application imports these type names from '@ui' (same fields as the Vue types). Please export the ones that belong to your components: NavigationMenuItem, DropdownMenuItem, ContextMenuItem, AccordionItem, StepperItem, TabsItem, CommandPaletteItem, CommandPaletteGroup, TreeItem, PopoverProps, ModalProps, SlideoverProps, DrawerProps, TooltipProps, ToastProps, Toast, LinkProps.
It also uses UColorModeButton, UColorModeSelect and ULocaleSelect: classes UiColorModeButton, UiColorModeSelect, UiLocaleSelect with selectors ui-color-mode-button, ui-color-mode-select, ui-locale-select. They need the colour mode: I am writing `useColorMode()` in '@core/color-mode' now (signals `preference` (writable) and `value`), code against that. No reply needed.
```

### 10:42 UTC, to backend-core

```text
Two fixes in your modules, found by backend-commerce while porting (both route agents are finished now; you own these files):
1. app/core/context.py `parse_cookies`: a cookie value that is not valid percent-encoding is damaged (`_fbp=%E0%A4%A` becomes U+FFFD plus `%A`). The source passes it on unchanged and has a spec for it. Decode with errors="strict" and keep the raw value when that fails; port the source's spec as a test.
2. app/main.py `create_app`: the comment says fixed paths go before `{id}` ones, but routers are included in plain name order, so `/api/products/{id}` answered for `/api/products/search`, `/favourites`, `/reviews` and `/api/orders/{id}` for `/api/orders/my-orders`. backend-commerce worked around it by naming its modules `single.py` (guarded by test_route_order.py). Please make the order hold for every router (sort routes so that a literal segment comes before a parameter at the same position) and test it over the whole route table.
Also for the env example: `APP_URL`, `AUTH_TRUST_FORWARDED_HOST`, `OAUTH_GOOGLE_REDIRECT_URL`, `OAUTH_FACEBOOK_REDIRECT_URL` (each also with the `NUXT_` prefix) are read by `OAuthSettings` in app/core/oauth_client.py and need a line there.
Put the results in your final report.
```

### 10:44 UTC, to ui-overlays

```text
UiDropdownMenu needs checkbox items (found by ui-rich while porting the editor toolbar).
Builder/RichTextField.vue line 245 reaches one through EditorToolbar: { type: 'checkbox', icon, label, checked, disabled, onUpdateChecked }. Please port it from @nuxt/ui DropdownMenuContent.vue: role="menuitemcheckbox" with aria-checked and its check icon, and in DropdownMenuItem `type?: 'label' | 'separator' | 'link' | 'checkbox'` (keep the ones the Vue type has), `checked?: boolean`, `onUpdateChecked?: (checked: boolean) => void`. UiEditorToolbar passes these fields through unchanged. No reply needed.
```

### 10:52 UTC, to ui-rich

```text
ui/content-toc: your version stays, because UiContentToc was assigned to you.
You can go on working in that folder (content-toc.ts, content-toc.html, active-headings.ts, scroll-shadow.ts). Please leave scroll-spy.ts where it is: I am asking ui-overlays and ui-display whose it is and whether they had a content-toc.ts/.html of their own that yours replaced. Its owner removes it. If they had something yours lacks, I will pass it on to you to merge.
Before creating files in a folder under ui/ that you did not make, check again that it is still absent at the moment you write (for example `set -o noclobber`, or `[ -e file ]`), since several agents write there at once.

Device: I take the first option. composables/use-device.ts will re-export useDevice from @core/device, as a hand port. Nothing for you to do.
Image: agreed, export UiImage from '@ui'. I will change the import path in catalogue.mjs.
```

### 10:52 UTC, to ui-display

```text
Did you write frontend/src/app/ui/content-toc/scroll-spy.ts (16:14:31), or a content-toc.ts/.html in that folder?
Two agents wrote into ui/content-toc in the same minute. UiContentToc is assigned to ui-rich, so its content-toc.ts/.html stay; they may have replaced versions of yours under the same names.
If it was you: (1) tell me what your version did that the present one does not, so that ui-rich can add it; (2) remove scroll-spy.ts, provided it is yours and nothing imports it; (3) do not write over ui-rich's four files (content-toc.ts, content-toc.html, active-headings.ts, scroll-shadow.ts). The UiContentToc and ContentTocLink exports in ui/index.ts can stay.
If it was not you, just say so and leave the file alone. Then go on with your own work.
```

### 10:52 UTC, to ui-overlays

```text
Did you write frontend/src/app/ui/content-toc/scroll-spy.ts (16:14:31), or a content-toc.ts/.html in that folder?
Two agents wrote into ui/content-toc in the same minute. UiContentToc is assigned to ui-rich, so its content-toc.ts/.html stay; they may have replaced versions of yours under the same names.
If it was you: (1) tell me what your version did that the present one does not, so that ui-rich can add it; (2) remove scroll-spy.ts, provided it is yours and nothing imports it; (3) do not write over ui-rich's four files (content-toc.ts, content-toc.html, active-headings.ts, scroll-shadow.ts). The UiContentToc and ContentTocLink exports in ui/index.ts can stay.
If it was not you, just say so and leave the file alone. Then go on with your own work.
```

### 10:52 UTC, to backend-core

```text
Please add one field to the page context (backend/app/gateway/page_context.py): `"robots"`, the string `robots_rule_of(<path of the page>)` returns.
Why: the original renders `<meta name="robots" content="…">` on every page, with the same rule as the X-Robots-Tag header; the Angular head writes that tag and needs the rule. Angular still answers `x-robots-tag` itself where a page overrides the rule (the builder's surfaces), and your gateway should let that header win over the middleware's, as _KEPT_HEADERS suggests it already does. On an error page (context.error set) Angular writes no robots meta, since errors.py adds it.
`GET /api/_context` should carry the field too, for the path the browser asks about if you have it, otherwise the rule for "/". Please cover it with a test, and mention in your report whether the header override really wins.
```

### 10:54 UTC, to ui-rich

```text
ui/content-toc is settled: it is yours alone. The other author was ui-display.
The clash was my mistake: ui-display's brief already listed ContentToc when I gave it to you.
ui-display has removed its scroll-spy.ts and its duplicate core/scroll-shadow.ts, so only your four files are left; the exports in ui/index.ts stay.
Its version also had: inputs `as` and `trailingIcon`, `class`/`ui` per link, and an optional `depth`. The app's only use (Storefront/BlogPost.vue) passes links, title, color, highlight and highlightColor, so you need not add any of them.
Neither version has been run in a browser by its author, as far as I know. Please run yours once in the gallery (scrolling through headings, folding below lg, the mark) and say in your report what you saw.
```

### 10:54 UTC, to ui-display

```text
Thank you, that settles it: ContentToc is ui-rich's, and removing your two files was right.
The clash was my mistake, not yours: your brief listed ContentToc, and I gave it to ui-rich later without telling you.
I know of no other component on your list that I gave to someone else, but I have not compared the briefs line by line. So before you create a component's folder, check at that moment that it does not exist. If it does, leave it and tell me.
```

### 11:20 UTC, to ui-overlays

```text
Yes, make the UiAttrs change yourself: keep `placed` as a field, write the non-listener attributes again in ngAfterViewInit, and tell ui-forms/ui-display/ui-rich only if a signature changes (it should not).
Core status: app-context.ts:184 is already fixed (`order` numbers). The @shared/* modules are being written into src/app/shared right now by the converter (kebab-case file names: @shared/utils/store-description, @shared/openapi/types.gen). I fix cookie.ts:105 and head.ts:93 next, so leave those two files alone. `src/app/{components,composables,pages,layouts,plugins,stores,utils,blocks,builder,middleware,shared}` is now real converted code: do not edit it, report problems to me.
Finish UiSelect/UiSelectMenu and then hand back.
```

### 11:27 UTC, to ui-display

```text
Both fixed: icon-registry.ts uses appendChild now, and app-context.ts:184 no longer fails. Remove your stand-in for `append` and repeat your SSR check, then hand back. If domino lacks another DOM method one of your own components uses, fix it in your files the same way.
```

### 11:53 UTC, to fix-shop

```text
Signatures of element-bound composables changed: re-read the last section of FIXING.md ("CHANGED SIGNATURES").
useItemListTracking, useProductSuggestions, useCheckoutPlace, useContactAttachmentsControl and useCodeEntry now take the element as a parameter instead of looking up a template ref; page trails are `{ component, props }` or a template instead of h(). Your components that call them need the matching viewChild. I also removed the `onReactivated` calls from storefront/blog-post.ts.
```

### 11:53 UTC, to fix-webside

```text
Signatures of element-bound composables changed: re-read the last section of FIXING.md ("CHANGED SIGNATURES").
useItemListTracking, useProductSuggestions, useCheckoutPlace, useContactAttachmentsControl and useCodeEntry now take the element as a parameter instead of looking up a template ref; page trails are `{ component, props }` or a template instead of h(). Your components that call them need the matching viewChild. I also removed the `onReactivated` calls from the two blog-post.ts files in your area.
```

### 11:53 UTC, to fix-builder

```text
Signatures of element-bound composables changed: re-read the last section of FIXING.md ("CHANGED SIGNATURES").
For you: `usePromotionTracking(...)(index, name)` returns a stable object with `ref` and `onClickCapture`, and [uiAttrs]/rootAttrs now understand a `ref` function; page trails are `{ component, props }` or a TemplateRef (`TrailDrawing` in composables/use-page-trail.ts), drawn by your `page-section/element/page-trail`; `useItemListTracking` takes the list element as its fifth parameter (products-grid, products-slider). `useFoundBeforeHydration` and `useKeepTypedBeforeHydration` keep their signatures.
```

### 11:53 UTC, to fix-shop

```text
Two shared decisions, already in the code: ShopTime has real inputs now, and product cards take `CardProduct`.
1. `components/shop-time.ts` is done (I wrote it; it extends `TimeText` with the shop's zone). The converter wrote its callers as `[rootAttrs]="{ datetime, locale, 'date-style': ... }"`, which no check reports and which would draw nothing: rewrite every `<app-shop-time>` in your area to inputs (`[datetime]`, `[locale]`, `dateStyle`, `timeStyle`, `[relative]`, `numeric`, `month`, ... see core/time-text.ts), `rootClass`, and `rootAttrs` only for real attributes.
2. `types/product.ts` has `CardProduct = Product | ProductCard | ProductMeiliSearchResult`. Use it for the `product` input of product/card, button/product/add-to-cart, product/rating and what they pass it to; a search hit has `name` instead of `translations` and `master` instead of `id`. I am widening use-product-add-to-cart, use-cart-added-announcement, use-shopper-price and utils/stock. No `as unknown as Product` at the callers then. fix-webside does the same for its twins.
```

### 11:54 UTC, to fix-webside

```text
All three agreed, with these details.
1. ShopTime is done (components/shop-time.ts extends TimeText, so its inputs are those of core/time-text.ts plus rootClass/rootAttrs). Your rewriting of the callers under variants/** is right.
2. `types/product.ts` now has `CardProduct = Product | ProductCard | ProductMeiliSearchResult`. Use it for the card, add-to-cart, rating and so on. I am widening use-product-add-to-cart, use-cart-added-announcement, use-shopper-price and utils/stock now; do not touch those.
3. `utils/table.ts`: fine, I will delete it once you are done.
fix-shop has been told about 1 and 2 as well. To reach it, message `main` and I pass it on.
```

### 11:54 UTC, to fix-builder

```text
components/shop-time.ts is done by me: leave it as it is. It extends TimeText with the shop's zone, so its inputs are those of core/time-text.ts.
The converter wrote callers as `[rootAttrs]="{ datetime, locale, 'date-style': ... }"`, which no check reports and which would draw nothing: rewrite every `<app-shop-time>` in your area to real inputs (`[datetime]`, `[locale]`, `dateStyle`, ...), `rootAttrs` only for real attributes. Also: product cards take `CardProduct` from types/product.ts now (product, product card or search hit).
```

### 11:54 UTC, to fix-shop

```text
Props that fell through in Vue are lost in `[rootAttrs]`, in about 200 callers: read the last section of FIXING.md ("PROPS THAT FALL THROUGH").
You own these wrappers and should give them real inputs: button-product-add-to-favourite, cart-extras (group), form-password-input (disabled), form-picker (disabled, icon, size, color, placeholder), region-picker (size, icon, color, placeholder), img-with-fallback, marketing-opt-out (icon, color, label, ui), pagination (all of its props), product-image, user-avatar (imgHeight, imgWidth), withdrawal-link (target).
Please do the wrappers FIRST: fix-webside is already binding its callers to those names and shows NG8002 until they exist. Then the callers in your area. `python $S/fallthrough.py`, run from frontend/src/app, must print nothing for your files at the end.
```

### 11:54 UTC, to fix-webside

```text
Good find. Your approach is confirmed, and owners are now set in the last section of FIXING.md ("PROPS THAT FALL THROUGH").
`python $S/fallthrough.py`, run from frontend/src/app, lists every such caller; it must print nothing for your files at the end. fix-shop does the shared wrappers first (region-picker, form-picker, marketing-opt-out, cart-extras, withdrawal-link, img-with-fallback, user-avatar, form-password-input) and fix-builder does steps, dynamic-form and page-section-button. You do every app-webside-* wrapper and all callers under components/variants. Binding to names that do not exist yet is fine: camelCase of the names in the list.
```

### 11:54 UTC, to fix-builder

```text
Props that fell through in Vue are lost in `[rootAttrs]`, in about 200 callers: read the last section of FIXING.md ("PROPS THAT FALL THROUGH").
You own these wrappers and should give them real inputs: page-section-button (trailingIcon, ui), page-section-words (words, pointer, after), steps (disabled, orientation, color, size, linear, ui), dynamic-form (color, rounded, size, submitButtonUi, ui, variant). Please do them FIRST: fix-webside already binds to those names and shows NG8002 until they exist. Then the callers in your area. `python $S/fallthrough.py`, run from frontend/src/app, must print nothing for your files at the end.
```

### 11:58 UTC, to fix-webside

```text
The shared wrappers from fix-shop have their real inputs now, so your NG8002 rows for them should go; three names on the list were not added.
Inputs: button-product-add-to-favourite: variant, square. cart-extras: group (draws the open slot). form-password-input: disabled. form-picker: name, disabled, icon, size, color, placeholder. region-picker: placeholder, icon, size, color. marketing-opt-out: icon, color, ui. pagination: count, page, pageSize, totalPages, cursorKey, links, strategy. product-image: preload. withdrawal-link: target.
Not added: (1) user-avatar imgHeight/imgWidth had no effect in the original: remove them at the caller (webside blog/post/comments/card.html:10). (2) marketing-opt-out `label` is a false hit, a key inside `ui`. (3) pagination pageTotalResults is read by nothing: drop it at your callers, also in ekfyseosfyteias/storefront/blog-index.html:204.
fallthrough.py has a REAL_OF map now that lets alt, loading, fetchpriority and style keys through for img-with-fallback and product-image. form-phone-input and form-street-input accept `string | undefined`.
```

### 12:00 UTC, to fix-shop

```text
Two kinds of silent fault were found by the other agents; please clear both in your area.
1. TEMPLATE REFS NOBODY READS. Where a ref came from a composable (`ref="productGridRef"`, `ref="cardElementRef"`), the converter wrote `#productGridRefRef` and nothing sets the composable's signal, so the feature is dead without any error: products/list never scrolls to its top on a page change, and Stripe's card field in storefront/gift-cards never mounts. Fix as fix-webside does: `[uiAttrs]="{ ...rootAttrs(), ref: vm.productGridRef.set }"` (uiAttrs calls `ref` with the element, and with null when it goes), with the signal returned from the setup. `<scratchpad>/fix-webside/refs.py` lists refs the class never looks up (BASE in fix-webside/ed.py says where; copy both and point it at your folders, do not edit theirs). Known in your area besides those two: the code pages, contact-form, checkout, search, recently-viewed, suggestions, favourite-products, cart/drawer, chrome/navbar, chrome/funding-banner, storefront/sections-below.
2. STATE HOISTED TO MODULE LEVEL. A `const x = new Map()/new Set()` or `let` of `<script setup>` belongs to one instance; the converter may have put it above the class, where all instances share it (on the server: all visitors). Known: checkout/smartpoint-map.ts:33 `markers`. grep `^const \w+ = new (Set|Map|WeakMap)` and `^let `, and compare with the original: only what stood in a plain `<script>` or a module stays there.
Also: app-dynamic-form gets no submitButtonUi/color/size/ui (they had no effect in the original): drop them in blog/post/comments/comments.html:76.
```

### 12:00 UTC, to fix-webside

```text
Good find on the refs; fix-shop and fix-builder clear theirs the same way. Notes for you from fix-builder:
- Inputs that exist now: page-section-button (trailingIcon, ui), page-section-words (words, pointer, after), steps (size, color, orientation, linear, disabled, ui).
- app-dynamic-form gets no submitButtonUi/color/size/ui input: the original spread them on a plain div, without effect. Drop them in webside/blog/post/comments/comments.html:78.
- `screenReaderHeader` (utils/table.ts) goes, as you planned: `<ng-template uiSlot="actions-header"><span class="sr-only">...</span></ng-template>`.
- variant-registry.ts imports ProductPage, ProductReviewsBand and ProductSuggestionsBand from variants/webside/storefront/product-detail; keep those names exported.
One more kind of fault to grep for in your area: state hoisted to module level. A `const x = new Map()/new Set()` or `let` of `<script setup>` belongs to one instance, but the converter may have put it above the class, where all instances share it (on the server: all visitors). grep `^const \w+ = new (Set|Map|WeakMap)` and `^let `, and compare with the original.
```

### 12:00 UTC, to fix-builder

```text
Relayed to both. `$builderSurface` and `$privatePreview` are already declared in plugins/builder-surface.ts by me; do not add them again.
Changes in core that touch you: `onErrorCaptured((error, part, place))` in a chunk boundary now gets a `LostPart` for `place === 'load'` (core/lazy-component.ts), `applyUiTheme` became the pure `withUiTheme(ui, overlay)` in utils/design-theme.ts (use it if the canvas switches designs), and `onBeforeMount` inside `asyncSetup` runs right before the drawing.
One more silent fault, found by fix-webside, to clear in your area: template refs that came from a composable (`ref="x"`) were written as `#xRef` and nothing sets the composable's signal, so the feature is dead without an error. Fix: `[uiAttrs]="{ ref: vm.x.set }"` with the signal returned from the setup. `<scratchpad>/fix-webside/refs.py` lists refs the class never looks up (BASE in fix-webside/ed.py; copy both, do not edit theirs). Known in your area: page-section/renderer, products-grid, products-slider.
```

### 12:05 UTC, to fix-webside

```text
New section "SILENT FAULTS" (a to e) at the end of FIXING.md: please clear a, b and c in your area as well as d and e, which you know.
a: class methods handed on bare (`onMounted(this.load)`) throw when called; `python $S/fs-unbound-others.py` lists them. b: variants/webside/page/navbar.html:24 needs `hydrate on hover; hydrate on interaction` (the original's MENU_HYDRATION is pointermove, pointerdown, focusin). c: a component that provides a context and draws a template it was handed needs `[ngTemplateOutletInjector]`. No reply needed.
```

### 12:05 UTC, to fix-builder

```text
New section "SILENT FAULTS" (a to e) at the end of FIXING.md: please clear all five in your area.
Known there: a (methods handed on bare, they throw when called): builder/assistant.ts `onMounted(this.focusPrompt)` and `.map(this.nodeName)` twice, builder/publish.ts `.filter(this.blank)` and `.some(this.changed)`; `python $S/fs-unbound-others.py` lists them. c (context of forwarded slots) probably matters for the section renderer, page-section/body and the canvas: whatever provides a context (PAGE_ANCHOR, section, form) and draws a template it was handed needs `[ngTemplateOutletInjector]`.
Also: `PageDrawing` is a component exported from components/storefront/saved-page.ts, so component-registry.ts has to read `.then((m) => m.PageDrawing)`. UiSuspense takes `slotTemplates` now. No reply needed.
```

### 12:07 UTC, to fix-builder

```text
ErrorBoundary now catches on the server too: it emits `errored`, draws the `error` slot, and hands a public form of the error to the browser, which starts from it.
It has no rootClass/rootAttrs (the original ignored them too), and the method to draw the content again is `clearError()` (no `clearBoundaryError`): please adjust page-section/boundary. The slot context is `{ error, clearError }`. `markDegradedRender(event)` is wired to the server's answer now, and `useSectionFailure` logs through `log.error` with store and path. ErrorCapture places are 'load' | 'setup' | 'draw' | 'later', so utils/section-failure.ts (yours) becomes `place !== 'later'`; page-section/body.ts still passes `instance` and `place` in that form.
```

### 12:08 UTC, to fix-shop

```text
Five notes from fix-webside that also hold in your area:
1. chrome/announcement-bar.html:8: ui-banner's `id` becomes optional (without one it closes but is not remembered). fix-webside makes that change in ui/banner; do not edit it.
2. chrome/navbar.html:64 lost its label: add `[rootAttrs]="{ 'aria-label': i18n.t('navigation') }"` as in the original.
3. `v-show` on a component was dropped: blog/post/comments/card.html (`v-show="showReplies"` on the nested card) and blog/reading-aids. Put `[style.display]="vm.showReplies() ? null : 'none !important'"` on the component's tag (a host is `display: contents !important`).
4. `viewChild<ElementRef<HTMLElement>>('x', { read: ElementRef })` does not type-check; `viewChild('x', { read: ElementRef<HTMLElement> })` does.
5. app-translated-text needs `[i18n]="i18n"` when the texts are the component's own (a messages file beside it), else it looks them up in the global ones. No compiler says so.
```

### 12:10 UTC, to fix-shop

```text
Signature change: useLoginCodeConfirm, useTotpActivation, useTwoFactorAuthenticate and useVerifyEmail now take `input: CodeInput` in their options, as useCodeEntry does.
Callers pass the element signal of the code field, e.g. `input: () => this.codeInput()` (type `CodeInput` is exported by the useCodeEntry file). The type check reports each caller in your area. No reply needed; mention it in your final report only if a caller could not be moved.
```

### 12:10 UTC, to fix-webside

```text
Signature change: useLoginCodeConfirm, useTotpActivation, useTwoFactorAuthenticate and useVerifyEmail now take `input: CodeInput` in their options, as useCodeEntry does.
Callers pass the element signal of the code field, e.g. `input: () => this.codeInput()` (type `CodeInput` is exported by the useCodeEntry file). The type check reports each caller in your area. No reply needed; mention it in your final report only if a caller could not be moved.
```

### 12:18 UTC, to fix-webside

```text
In components/variants/webside/chrome/auth-frame.html:44 please drop `[rootClass]` and `[rootAttrs]` on `app-storefront-auth-page`.
fix-shop removed those inputs from storefront/framed-page.ts, storefront/auth-page.ts, storefront/confirmation-page.ts and chrome/auth-frame.ts: StorefrontAuthPage draws only StorefrontFramedPage, which has several roots, so attributes passed to it land nowhere in the original too. Before you delete the bindings, check that this also holds for the webside use (the original's variants/webside/chrome/AuthFrame.vue). No reply needed.
```

### 12:23 UTC, to fix-shop

```text
components/chrome/navbar.html:107 listens to `(hydrated)`, which nothing emits without a directive: please add `Hydrated` (`core/hydrated.ts`, written by fix-webside) to the `imports` of components/chrome/navbar.ts.
Without it a live language switcher is drawn again when the language changes and loses the focus. Please check the other `(hydrated)` listeners in your area the same way. fix-webside also has scans you may run for your files, in <scratchpad>/fix-webside/: merged.py (composables called less often than in the original), defaults.py (props that lost their default), tags.py (attributes and events a component does not declare; it lists a few `(input)` and `(submit)` events in shared components that nobody has looked into). The auth-frame binding you reported is removed.
```

### 12:30 UTC, to fix-builder

```text
The app builds and renders now (without type check): nearly all public pages match the original's HTML. Three points for your area:
1. A component that is drawn with `[uiDynamic]` AND a `default` slot must take `slotTemplates`; `<ng-content />` alone draws nothing there. In your area that is PageSectionBandMagazine (cta-banner.html) and any page-section element: it also is used as a tag, so keep the content: `<ng-template #content><ng-content /></ng-template>` … `[ngTemplateOutlet]="slotTemplates()?.['default'] ?? content"`. In development the console says `X has no input "slotTemplates"`.
2. `<template v-if="x" #default>` must become `@if (x) { <ng-template uiSlot="default">…</ng-template> }`, not a bare `@if`: a bare one counts as content that is given, and hides what the component draws by itself. I fixed new-page, share-dialog and version-history.
3. `[class]="x && 'a'"` is refused by Angular in development; I turned all into `x ? 'a' : ''`.
Only these files of the whole app still import Vue or Nuxt: components/page-section/element/{opener,plan,ui}.ts, components/page-section/window.ts, components/storefront/product/main.ts?, composables/use-element-{data,items}.ts. Please finish those first, so that the real build runs, and send your report as soon as they and the type faults of your area are at 0; polish can follow.
```

## Appendix D. The agents' own reports

As each agent wrote it at the end of its work. What was open then may have been closed since: section 4 says what was found later.

### backend-accounts: sign-in, account, notifications, subscriptions, loyalty, B2B

Agent: Claude Code subagent (Opus 5.6). Prompt, in short: port `server/api/_allauth/**`, the OAuth routes and
`server/api/{user,notification,subscriptions,emails,websocket,loyalty,b2b}/**` with their helpers 1:1 to FastAPI, port the
important specs to pytest, and prove with a script that every route exists.

#### What was ported

| Source | Target |
| --- | --- |
| `server/utils/allAuthHandler.ts` | `app/core/all_auth_handler.py` (decorator `all_auth_handler`, `ask_all_auth`, `ask_and_keep_session`), `app/core/all_auth_tokens.py` |
| `server/utils/oauth.ts` | `app/core/oauth.py` |
| `nuxt-auth-utils` (`defineOAuthGoogleEventHandler`, `defineOAuthFacebookEventHandler`, state, redirect URL) | `app/core/oauth_client.py` |
| `server/utils/socialProvider.ts`, `shared/utils/socialProviders.ts` | `app/core/social_provider.py`, `app/shared/utils/social_providers.py` |
| `server/utils/marketingOptOut.ts`, `shared/constants/marketingOptOut.ts` | `app/core/marketing_opt_out.py`, `app/shared/constants/marketing_opt_out.py` |
| `server/routes/auth/{google,facebook}.get.ts` | `app/routes/auth/{google,facebook}.py` |
| `server/api/auth/oauth-params.get.ts` | `app/api/auth/oauth_params.py` (not in the brief; the sign-in cannot finish without it and nobody had it) |
| `server/api/_allauth/app/v1/**` (51 files) | `app/api/_allauth/app/v1/{config,account/*,auth/*}.py` (15 modules; `two_factor.py` serves `/auth/2fa`) |
| `server/api/user/**` (21) | `app/api/user/{account,addresses,email_preferences}.py` |
| `server/api/notification/**` (12) | `app/api/notification/{push,user}.py` |
| `server/api/subscriptions/**` (7), `emails/**` (2), `websocket/**` (1), `loyalty/**` (8), `b2b/**` (3) | `app/api/{subscriptions,emails,websocket,loyalty,b2b}.py` |
| `shared/i18n/{consentSentence,newsletterConsent}.ts` | `app/shared/i18n/{consent_sentence,newsletter_consent}.py` |
| hand-written Zod (TOTP setup body, newsletter form, account summary type) | `app/schemas/all_auth_totp_svg.py`, `app/schemas/body/newsletter_form.py`, `app/schemas/account_summary.py` |
| `shared/auth.d.ts`, `shared/types/allAuth.ts` | not carried over as files: types only. The session and allauth bodies are plain dicts with the wire names, checked by the generated `app/schemas/allauth.py` |

#### Decisions

- One decorator instead of 51 try/catch blocks: `@all_auth_handler()` raises (`handleAllAuthError`),
  `@all_auth_handler(forward_all_auth_flow)` returns allauth's 4xx body. Both strip `session_token` / `access_token` from
  every way out and note a change of session under way for every method but GET. A test asserts that all 51 routes use it.
- Sign-out: the error is synced with the session first and the session ended after, in `finally`; the other way round the
  tokens in allauth's 401 would start a new session after the old one was cleared.
- Expired session (410) on `/config`: session ended, config asked again as nobody.
- OAuth as the source did it: a random `state` in the httpOnly cookie `nuxt-auth-state` for 10 minutes. The source's
  Google and Facebook handlers use neither PKCE nor a nonce, so the port does not either. Provider tokens go in the sealed
  session and are handed to the callback page once.
- Path parameters are quoted again before they go into Django's address.

#### Deviations from the source

1. A token in a path that holds an encoded slash (`..%2Faccount`) is a 404 here, since Starlette decodes the path before it
   matches. The source passed it on, quoted again, and Django refused it with 400. Real tokens hold no slash.
2. `PATCH /api/user/account/{id}` with a body that is no form is a 400; the source failed with a 500 while parsing it. The
   form's bytes are passed on as sent, where the source parsed and rebuilt the form.
3. A failed social sign-in is also logged as a warning (provider and reason, never a token). A provider's failure while the
   code is exchanged is answered without the address that was called, which can hold the shopper's token.
4. A token answer of the provider without an access token lands on the callback page with `error=oauth_error`.
5. `APP_URL`, `AUTH_TRUST_FORWARDED_HOST`, `OAUTH_GOOGLE_REDIRECT_URL`, `OAUTH_FACEBOOK_REDIRECT_URL` (also with the
   `NUXT_` prefix) are read by `OAuthSettings` in `app/core/oauth_client.py`, since only this flow uses them.

#### Tests

`backend/tests/accounts/` runs the real application (`app.main`) with Django, allauth, Google and Meta played by respx and
a browser that keeps its cookies: `test_all_auth_tokens`, `test_all_auth_session`, `test_all_auth_routes`,
`test_session_replaced` (425 / `Retry-After`), `test_oauth`, `test_user`, `test_notifications`, `test_subscriptions`,
`test_loyalty`, `test_access` (feature gates, 401 for guests, every allauth route wrapped). They port the behaviours of
`test/unit/server/{utils/{allAuthHandler,oauth,socialProvider,marketingOptOut},routes/auth,api/{_allauth,user,...}}`.
Until `app/main.py` existed they were run against a throwaway stand-in kept in the scratchpad; the results below are from
the real application.

#### Commands and results

- `backend/.venv/Scripts/python -m pytest backend/tests/accounts -q`: 289 passed.
- `ruff check` and `ruff format --check` on my files: clean. `mypy` on my product files: no issues.
- Route cross-check (scratchpad `accounts/cross_check.py`: every source file's method and path against the FastAPI route
  table): `_allauth` 51/51, `user` 21/21, `notification` 12/12, `subscriptions` 7/7, `emails` 2/2, `websocket` 1/1,
  `loyalty` 8/8, `b2b` 3/3, `routes/auth` 2/2, `auth/oauth-params` 1/1. Total 108/108, none missing.
- Schema cross-check (scratchpad `accounts/compare_schemas.py`: the schemas, feature gates and helpers each source file
  names against its Python function): three differences, each read by hand and equivalent.

#### Not checked

- No sign-in against a real Google or Meta app, nor against a running Django: every upstream is mocked.
- `shared/auth.d.ts`, `shared/types/allAuth.ts`: types for the browser; the Angular side writes its own.

### backend-commerce: catalogue, cart, orders, shipping, gift cards, blog, search

Agent: Claude Code subagent (Opus 5.6). Prompt, in short: port
`server/api/{cart,orders,products,shipping,pay-way,giftcard,promotions,recommendations,search,regions,settings,tenant,blog,contact,feedback,meta-capi}/**`,
the cart and Viva redirects and their helpers 1:1 to FastAPI; keep feature gates, cache names, lifetimes and keys, cookies,
idempotency keys, streamed uploads, logged fields, forwarded headers, status codes and redirect targets; port the important
specs to pytest; prove with a script that every route exists. The core modules belong to `backend-core` and were not edited.

#### What was ported

| Source | Target (`backend/`) |
| --- | --- |
| `server/api/products/**` (28 files) | `app/api/products/{listing,single,search,attributes,brands,categories,alerts,favourites,reviews}.py` |
| `server/api/blog/**` (24) | `app/api/blog/{posts,comments,taxonomy}.py` |
| `server/api/orders/**` (17) | `app/api/orders/{create,listing,single,withdrawal}.py` |
| `server/api/cart/**` (16) | `app/api/cart/{cart,items,coupons,reservations,checkout_reminder}.py` |
| `server/api/shipping/**` (7) | `app/api/shipping/{costs,lockers,acs}.py` |
| `server/api/giftcard/**` (6) | `app/api/giftcard/{cards,withdrawal}.py` |
| `server/api/search/**` (4), `promotions/**` (2), `contact/**` (2) | `app/api/search/search.py`, `app/api/promotions/offers.py`, `app/api/contact/contact.py` |
| `server/api/{recommendations.get,feedback,meta-capi,pay-way,regions,settings,tenant}` (7) | `app/api/{recommendations,feedback,meta_capi,pay_way,regions}.py`, `app/api/settings/public.py`, `app/api/tenant/legal_identity.py` |
| `server/routes/cart/claim.get.ts`, `server/handlers/cart-restore.ts` (`/cart/restore/:uuid`, `/en/cart/restore/:uuid`) | `app/routes/cart/links.py` |
| `server/routes/checkout/viva-return.get.ts` | `app/routes/checkout/viva_return.py` |
| `server/utils/{cartClaim,cartLink,metaCapi,paymentLanguage,referral}.ts` | `app/core/{cart_claim,cart_link,meta_capi,payment_language,referral}.py` |
| hand-written Zod under `shared/schemas/**` and inside the routes | `app/schemas/{cart,giftcard,localized_query,orders,products,recommendations,shipping,text_schema}.py`, `app/schemas/body/{cookie_consent,form_answer,text_validate}.py` |
| the `shared/` modules these files import | `app/shared/cookie_control.py`, `app/shared/constants/{analytics,cart_notice,payment_language,referral}.py`, `app/shared/i18n/checkout_reminder_consent.py`, `app/shared/utils/optional_services.py` |

New, with no file of its own in the source: `app/core/bearer.py` (the one `Authorization` header) and `app/core/raw_query.py`
(the query as the source's cache keys write it).

#### Decisions

- One router per topic instead of one file per method, so reads and writes of a resource sit together.
- A route raises; the application answers (`handleError`). One catches only where the source does something of its own with the
  failure: a documented refusal, an expected 404, a field of the wide event, or the redirects, which must always end at a page.
- Cache keys are built from the query as sent, before it is judged, as in the source: a refused request takes no entry, and a
  parameter the route does not forward makes none.
- The restore link is registered in a loop over the supported locales, as the source registers its handler.
- `app/main.py` includes the routers by module name and does not sort them, so the two modules with the `{id}` routes are named
  `single.py`, after their siblings; with `detail.py`, `GET /api/orders/my-orders` and `/api/products/{favourites,reviews,search}`
  were taken by `{id}`. `tests/commerce/test_route_order.py` guards it.
- `shared/shipping/**` (the carrier registry) was not ported to Python: nothing under `server/` imports it. It belongs to the
  Angular side.
- The key `schema` of the text routes keeps its name on the wire; pydantic warns that it hides a deprecated method, and that one
  message is filtered in `app/schemas/text_schema.py`.

#### Tests

`backend/tests/commerce`: the whole application with Django behind respx. Payloads are made from the generated schemas
(`samples.py`), so they cannot drift from them. One file per area, and three tables across the areas: the feature gates (each
route, each feature it needs), guest or signed in (25 calls, with and without a cart), and the cached routes (40: name,
lifetime, store, language, epoch, key).

#### Commands and results (2026-12-31)

| Command (in `backend/`) | Result |
| --- | --- |
| `.venv/Scripts/python -m pytest tests/commerce -q`, against the real `app.main` | 667 passed |
| `.venv/Scripts/python -m pytest tests -q` (everyone's tests as they stood at 16:11) | 1481 passed |
| `ruff check` and `ruff format` on the files above and `tests/commerce` | clean |
| `mypy --follow-imports=silent` on the files above, without the tests | no issues in 76 files |
| `<scratchpad>/commerce_routes.py`: each owned file of `server/api` with its method and path, against the route table of `app.main` | 117 expected, 117 found (113 API routes, claim, Viva return, restore in two languages); none that the source lacks |
| `<scratchpad>/commerce_order.py`: does an earlier `{param}` route take another's address | 4 taken before the rename above, 0 after |

Until `app/main.py` existed the tests ran against a stand-in in the scratchpad (660 passed). The numbers above are the real one's.
The first run failed 31 tests: faults of the tests (sample payloads, sampled log lines, a counted tenant lookup), and one real
difference, the alert token with an encoded slash below.

#### Deviations and gaps

- OPEN, in a core module: `parse_cookies` (`app/core/context.py`) turns a cookie value that is no valid percent-encoding into
  U+FFFD; h3 keeps it as written. `_fbp=%E0%A4%A` reaches Django damaged. The source has a spec for it; it is NOT ported, as it
  would fail. The change: decode with `errors="strict"` and keep the raw value when that fails. `backend-core` could not be
  reached by message (tried twice).
- `/api/products/{id}/recommendations` takes plain digits only. The source's `Number()` also took `1e1`, `0x10`, `10.0`, `+5`.
- An alert token with an encoded slash (`%2F`) is a 404 here; the source sent it to Django as text. Real tokens have none.
- `POST /api/cart/quote` with the JSON body `null` quotes the cart as an empty body does; the source answered 400.
- A whole float is written `37.0`, not `37`: the same number in JSON.
- Not ported: `shared/shipping/**`, see above.
- The spec "no `meta` when there is nothing to attribute" has no counterpart: a request here always has a peer address.
- Not checked: a real Django, Redis, a real upload over a socket, the storefront in a browser.

### backend-content: page builder, texts, themes, and the documents for crawlers and agents

Agent: Claude Code subagent (Opus 5.6). Prompt, in short: port `server/api/builder/**`, `server/api/texts/**`, their helpers and
the `shared/` logic behind them 1:1 to FastAPI, with the theme head and the SEO documents (sitemaps, robots, RSS, manifest,
`.well-known`, `llms.txt`, Markdown twins); export the block and text catalogues from the TypeScript by a script instead of
retyping them; prove equivalence with golden files made by the original; port the important specs to pytest; prove with a
script that every route exists. The core modules belong to `backend-core` and were not edited.

#### What was ported

| Source | Target |
| --- | --- |
| `server/api/builder/**` (44 files) | `backend/app/api/builder/{assistant,brand_guide,catalogue,documents,media,pickers,presence,preview,published,publishing,session}.py` |
| `server/api/texts/**` (3) | `backend/app/api/texts/` |
| `server/utils/builder*.ts`, `server/utils/builderData/**`, `shared/builder/**` as far as the server needs it | `backend/app/builder/**`, `backend/app/schemas/{builder,builder_assistant}.py` |
| `server/utils/{textCatalogue,textValidation}.ts`, `shared/i18n/*` | `backend/app/texts/**`, `backend/app/shared/i18n/**`, `app/shared/utils/{message_compiler,message_shape}.py` |
| `shared/theme/**`, `server/utils/{storeTheme,tenantFontFaces}.ts`, `server/plugins/{tenant-theme,tenant-fonts}.ts` | `app/shared/theme/**`, `app/builder/{store_theme,theme_head}.py` (`theme_head_html(ctx)`), `app/routes/documents/fonts.py` |
| `server/plugins/tenant-site-config.ts` and the site config module | `app/seo/site.py` |
| `@nuxtjs/sitemap` with `server/plugins/sitemap-*.ts`, `server/routes/news-sitemap.xml.ts` | `app/seo/{sitemap,sitemap_pages,sitemap_document,news_sitemap,listed_locales}.py`, `app/routes/documents/sitemaps.py` |
| `server/plugins/tenant-robots.ts` and `@nuxtjs/robots` | `app/seo/robots_txt.py`, `app/routes/documents/robots.py` |
| `server/handlers/rss-feed.ts`, `server/utils/rssFeed.ts` | `app/seo/{rss_feed,rss_document}.py`, `app/routes/documents/feeds.py` |
| `server/routes/manifest.webmanifest.get.ts`, `server/routes/.well-known/**` | `app/routes/documents/{manifest,well_known}.py`, `app/seo/agent_skills.py` |
| `nuxt-ai-ready` and `mdream` (`/llms.txt`, `/llms/*.txt`, `<page>.md`) | `app/seo/{llms_txt,markdown_paths,markdown_twin,html_to_markdown,html_tree}.py`, `app/routes/documents/agents.py` |

`tools/export-catalogues/` loads the original's own modules through Vite, as its unit tests do:

- `export.mjs` writes `backend/app/data/`: block catalogue (three designs), block definitions with every settings schema as a
  descriptor, text catalogue, icons, theme defaults, font faces and files.
- `golden.mjs` writes `backend/tests/content/golden/` from the original's modules; `capture_documents.py` writes
  `golden/seo_documents.json` from a RUNNING original in front of the mock Django, whose answers it keeps.

Run a second time, `export.mjs` and `golden.mjs` gave byte-identical files (but for one field removed on purpose).

#### Decisions

- Zod schemas are data: `app/builder/settings_schema.py` reads the exported descriptors and answers what Zod keeps or reports.
- One router per topic instead of one file per method.
- `placement.ts`, `contrastRules.ts`, `theme/scale.ts`, `oklch.ts`, `upgradeCheck`, `defineBlock`, `builderListCount` were NOT
  ported to Python: no server code uses them. The page editor of the frontend needs the TypeScript files.
- `render_page` of the core gained the status and the location on request, for the twins of redirects and missing pages.
- The HTML parser of the standard library feeds the Markdown converter: no new dependency.

#### Tests: `backend/tests/content` (977)

Golden, against the original's answers (624 tests): settings schemas and list rules, documents through every step to props,
elements, upgrades, theme CSS and contrast, texts and message checks, small rules, 48 bits of HTML and
6 whole pages as Markdown, 39 documents of three stores. Behaviour, ported from `test/unit/server/**` (353 tests): sign-in, every staff route (as the staff
member, 401, a refusal, a fault, bad input), assistant, previews and share links, published pages, menus, catalogues, texts,
theme head, robots, manifest, sitemaps, RSS, `llms.txt`, twins.

#### Commands and results (2026-12-31)

| Command | Result |
| --- | --- |
| `pytest tests/content -q` | 977 passed |
| `pytest tests -q` (everyone's tests as they stood at 16:58) | 2555 passed |
| `mypy app` | no issues in 363 files |
| `ruff check`, `ruff format --check` on `app`, `tests`, `tools/export-catalogues` | clean |
| `<scratchpad>/bc/routecheck.py`: each owned file of `server/api` with method and path, against the route table | 47 expected, 47 found, none twice; `server/routes`: 13 files, all but `_skills.ts`, which is a helper |
| The original and this server side by side in front of one mock Django, 7 stores: `/api/builder/*`, `/api/texts/*`, documents | the same bodies, but for the deviations below |
| `mdream` of the original and ours on 38 real pages | the same text (runs of blank lines counted as one) |
| Our twins against the original's `.md` answers, 46 pages | 43 the same; `/account` is a redirect, `/en` and `/de` are named with a closing slash there |
| Our theme head against 45 pages the original rendered (one store) | stylesheet, theme colour and 33 font faces the same |

First runs that failed were mostly faults of the tests. Real faults found by comparing: a hard break lost at the start of a
list item, bare numbers in the YAML front matter.

#### Deviations

- Sitemap: no credit comment of the module; `x-default` is the last alternate of a custom page too; the published pages are read
  once per build instead of twice.
- `llms.txt`: not kept for 600 s on the server (built from the hourly lists of the sitemap); 503 with `Retry-After` while a list
  cannot be read, where the original served what it had.
- Markdown: an address is plain text, parts of a term list have their own lines, a quote that opens a list item starts on its
  line, what an item holds is indented, two struck texts side by side are one. A page the Angular server did not render has no
  twin (503). A twin carries its page's own `x-robots-tag`, so a missing page's says `noindex`; the original's said `index`.
- Redirects have no body (the original sends a small HTML page). `HEAD /rss.xml` answers 200 (404 in the original).
- `x-robots-tag` is also on the 404s of unknown hosts and gated paths. Core behaviour.
- The 400 of a bad body names the fields and reasons, without Zod's `origin` and `pattern`. Core behaviour.
- `POST /api/texts/validate` explains a syntax error in words. The original's production build answers a number there.
- A failed staff route also says `private, no-store`. An assistant call ends at the gateway when the browser leaves.
- The cache of a published page has no bound of one hour on stale answers, as `cached_function` has none; it is fresh for 5
  minutes and purged by every release.

#### Not checked

A real Django, Redis, a real agent gateway, a real upload over a socket. The twins were compared on the ORIGINAL's HTML; the
Angular pages were not rendered here. Documents of stores with more than 80,000 characters of `llms.txt` have unit tests only.

### backend-core: the server itself, the gateway in front of Angular, the shared core

Agent: Claude Code subagent (Opus 5.6). Prompt, in short: write the core modules every other backend agent builds on (tenant, cache,
sessions, Django client, errors, validation, generated schemas), then the application around them: middleware, plugins, page cache,
route rules, purge, SSR gateway, images, icons, static files, client log, health, session route, settings and Docker files; port the
relevant server specs to pytest; keep `BACKEND_CONTRACT.md` true; at the end run the server against the mock Django API.

#### What was ported

| Source | Target (`backend/`) |
| --- | --- |
| `server/utils/{tenant,tenantHost,tenantBypass,requestTenant,tenantSetting,storeFeature,noteInTime}.ts` | `app/core/` files of the same name in snake_case |
| `server/utils/{backendFetch,djangoLimits,renderBudget,internalAuth,clientIdentity,clientFacts}.ts`, `djangoAgent.ts` | `app/core/` likewise; `djangoAgent` is `http_clients.py` |
| `server/utils/{cacheKey,cachedRoute,cacheStorage,queryCacheKey,edgeCache}.ts`, plugin `storage.ts` | `app/core/{cache_key,cached,cached_route,storage,query_cache_key,edge_cache}.py` |
| `server/utils/{userSession,cartSession,auth,allAuthHandler,socialProvider,oauth}.ts` | `app/core/{user_session,sealed_cookie,cart_session,auth,all_auth_handler,all_auth_tokens,social_provider,oauth,oauth_client}.py` |
| `server/utils/{error,parser,routerParams,httpStatus,readCappedJson,rateLimit,idempotencyKey,locale,redirects,marketingOptOut}.ts` | `app/core/{error,exceptions,parser,validation,issues,...}.py` |
| `server/utils/{csp,clientEventLevel,clientEventRedaction,trackingParams}.ts` | `app/core/{csp,client_event_level,client_event_redaction}.py`, `app/shared/utils/tracking_params.py` |
| `server/middleware/*` (19 files) | `app/middleware/*` (order in `app/middleware/__init__.py`), log redaction and rate limit in `app/api/client_log.py` |
| `server/plugins/*` and `early-plugins/*` (without sitemap, tenant fonts, theme and site config) | `app/gateway/*`, `app/core/log.py`, `app/settings.py`, `app/main.py` |
| `routeRules` of `nuxt.config.ts`, Nitro's page cache, SWR | `app/gateway/{route_rules,pages}.py`, `app/shared/constants/prerender.py` |
| Nuxt's renderer | `app/gateway/{ssr,page_context,html,answer,errors}.py` in front of the Angular server |
| `@nuxt/image` (ipx), `@nuxt/icon`, static assets, `/openapi/*` | `app/routes` images, `app/api/icons.py` with `app/data/icons/*.json`, `app/gateway/static_files.py` |
| `server/api/{admin,analytics,countries,forms,...}`, `/_health`, `/api/_alive`, the auth module's session route | `app/api/**`, `app/routes/**` |
| `shared/openapi/zod.gen.ts` (django and allauth) | `app/schemas/{django,allauth}.py`, written by `scripts/generate_schemas.py` from `backend/openapi/` |

New: `scripts/copy_icons.py`, `scripts/compress_assets.py`, `docker/Dockerfile` (two targets), `docker/compose.yaml`.

#### Decisions

- FastAPI is the only server a browser talks to. It resolves the store and the visitor, hands both to Angular in one header, and
  finishes the document (theme, nonce, robots). So the cache keys Django purges by, the edge headers and the sessions stay in one place.
- Page keys keep Nitro's format, a contract with Django's cache purge. They hold the Host without its port.
- JSON travels as plain dicts with the wire names; models validate and strip, as Zod did.
- An own schema generator: the usual one renames fields and loosens types. Its output was compared with `zod.gen.ts` name by name.
- Routes are sorted once in `create_app`, literal paths before parameters, and a test reads the whole table.
- A page's own `X-Robots-Tag` wins over the middleware's; a page with a status of 400 or more is always `noindex, nofollow`.

#### Mistakes found by testing, and fixed

- The shared httpx clients kept cookies: a `Set-Cookie` of Django or Angular for one visitor went out with the next visitor's
  call. Found by a test that saw another test's cookie; the live check had not shown it, as the mock sets none. 6 tests failed before
  the fix. No pool keeps cookies now.
- A widened pattern for route names in web-vitals reports would have let password reset keys into the log. Back to the source's.
- The render budget stayed set for whatever ran next in the same task. It is a context manager now.
- A purge matched no page when the Host had a port. A 405 was answered as 500. The page's `X-Robots-Tag` did not win.
- A crashed Angular render reached the visitor as an empty text. The app's error page is rendered instead.
- `text/*` files went out without a charset. `docker/compose.yaml` named variables the Angular server does not read.

#### Commands and results (last run)

- `ruff check app scripts tests`, `ruff format --check ...`: clean. `mypy app`: no issues in 364 files.
- `pytest tests`: 2103 passed in 20 s, with the other agents' tests; `pytest tests/core`: 622 passed.
- Generated schemas against `zod.gen.ts`: allauth the same names; Django two known differences (`CartListLineRequest`, `OrderDetail`).
- `docker compose config`: valid. `docker build --check`: did not run, no Docker daemon on the machine.
- Server on port 3000 with the mock Django (8900) and a small fake SSR server (4000), checked with curl and a script: store
  resolution and an unknown store, `/api/_context`, a page rendered once and replayed, a private page, errors as page and as
  JSON, redirects, static files (br, immutable), ipx, icons, purge (token, dry run, one document, one store), 304, HEAD, sign-in and
  sign-out, no user data on a cached page. With the SSR server stopped: kept pages are served, others are the browser document.
- A second, short run after the last fixes: a cookie set by the SSR server reaches no later request, a crashed render is the error
  page with status 500, `/account` redirects, `/account.md` redirects to the twin of the login page.
- About 350 to 400 requests a second with 40 at once, client and server on the same machine; single requests 1 to 4 ms.

#### Not checked

- The real Angular server together with this gateway (no build existed yet), the Docker images, a real Redis (a fake client in tests),
  a real Django.

#### Not carried over

- `scripts/warm-cache.mjs` (warm-up after a Kubernetes deploy, tied to the infrastructure repository), the Coveralls token,
  `/api/_internal/swr-tenant-probe` (404 in production there; a test covers its guarantee), `_payload.json`, Nuxt DevTools' CSP sources.
- ipx: only the operations the app uses; no animated GIFs, SVGs are passed through.

### comments-components

Task: make the comments in frontend/src/app/{components,ui (without theme),blocks,layouts,pages,builder}, src/styles,
src/index.html, src/app/app.ts and src/app/error.ts describe this project (comments only).

Steps: searched comments for old-project names, old paths and dated notes; checked the named files in src and backend;
edited with scripts under scratchpad/cc-comp; ran check-comments.mjs.

Result: old framework names, .vue paths, old server paths, references to specs that do not exist and dated incident
notes rewritten; 2 comments deleted (quirk of the old i18n files). check-comments.mjs reports no code change in components,
blocks, layouts, styles, app.ts, error.ts, ui/core, ui/link, ui/drawer (drawer-drag.ts, drawer.css). It lists
ui/chat-palette, chat-prompt, drawer.html, footer, form-field, modal, page-card, page-header, slideover, which this agent
did not edit.

Found: src/styles/tenants/ekfyseosfyteias.css is imported nowhere (angular.json lists only main.css).

### comments-composables

#### Task
Rewrite comments in frontend/src/app/{composables,plugins,stores,middleware} so they describe this project. Comments only.

#### Steps
- Extracted all comment blocks and filtered those naming the old stack, old files, dates or issue numbers.
- Checked named files and behaviour against the Angular app and the backend; applied edits with a script that replaces comment lines.
- Fixed edit-script faults found on the way (doubled `/**` openers, doubled lines).
- Re-scanned for leftovers and ran check-comments.mjs on the four folders.

#### Result
- 398 files checked, 194 differ from the copy, no code changes reported.
- Not built or tested (not part of the task).
- Code faults seen while reading (not changed):
  - plugins/text-overrides.ts with core/i18n.ts:98: the wrapped mergeLocaleMessage/setLocaleMessage recurse without end when a store has a global text override (from reading, not run).
  - plugins/tracking-location.ts: payload.path is never set on the server, so the plugin does nothing.
  - vendor/zod-jitless.ts: no `zod` alias points at it, so jitless is never applied.

### comments-shared

#### Task
Rewrite comments that speak of the previous project in src/app/{shared (not openapi*),utils,core,i18n,private-preview,types,vendor,ui.config.ts} and tests. Comments only.

#### Steps
1. Copied tests to comments-before/tests.
2. Listed the hits, read the code behind them, edited the comments in batches.
3. Checked named files exist; checked line width and doubled empty lines.
4. Ran check-comments.mjs on all the assigned folders.

#### Result
- 654 files checked, 205 changed, no file reported as CODE CHANGED.
- Tests, builds and git were not run.

### fix-builder: page builder, page sections, steps, dynamic form, private preview

Area: `frontend/src/app/` `components/{builder,page-section,dynamic-form,steps}`, `builder/`, `blocks/`, `private-preview/`,
`utils/{builder-*,ui-components,component-registry,variant-registry,page-sections,section-*,legal-guarantee}`,
`composables/use-{builder*,element-*,section*,window-opening,map-libre}`. The converter was not run again.

#### Result
- Type and template check (`check.mjs` through `heavy.sh`), last run after the last edit: 0 faults in the area, 0 in the whole app.
- No import from Vue, Nuxt or VueUse is left in the app.
- `fallthrough.py`, `early.mjs` (inputs read in a constructor), search for table/template refs: nothing in the area.
  `fs-unbound-others.py`: only its known false hits (translation keys named like methods).
- Lines of `issues.txt` for these files: gone through.
- NOT done: no `ng build`, no server render, no unit test, no browser. All was compared with the original by reading.

#### Repairs, by kind
- Wrappers (words, steps, dynamic-form, button, bands) take real inputs where props fell through; callers pass them.
- What the original drew with `h()` / `resolveComponent` is templates now: `element/ui`, `opener`, `window`, `plan`, `image`, `words`.
  The lists and data parts are own components: `element/items` (accordion, stepper, tabs, timeline),
  `element/data` (table, chart, tree, plans, progress). `use-element-items` / `use-element-data` return data only.
- Error boundary and renderer on the app's own `LostPart` / `UiErrorBoundary`; `section-failure` tells our own error kinds.
- `import.meta.glob` / file addresses: lists written out, `core/built-file.ts` for files the build emits.
- MapLibre is loaded from `/vendor/maplibre` (assets in `angular.json`), as its worker needs an address.

#### Faults no type check showed
- `style` objects in `rootAttrs` came out as `[object Object]`: `styleText()`.
- Lost `this`: assistant (3), publish (2).
- Canvas: outlines, click targets and text editing went by `children` / `parentElement` / a Range box and met Angular host elements,
  which have no box: `childrenOf` / `parentOf` in `builder/canvas/marks.ts`, `boxInside` in `bridge.ts`. Same in `element/scroll.ts`.
- Components drawn by `[uiDynamic]` ignored a `default` slot: magazine band and ten `ui` components.

#### Changes outside the area
- `ui/`: container, page-columns, page-grid, page-list, pricing-plans, field-group, chip, popover, collapsible, dropdown-menu draw
  `slotTemplates()['default']` when given, else their content as before.
- `ui/core/dynamic.ts`: `exportAs: 'uiDynamic'`, signal `instance`.
- New `core/built-file.ts`, `assets/files.d.ts`, `assets/legal-guarantee/{el,en}.svg`.
- `components/blog/rail.ts`, `rail-bold.ts`: one parameter type each.
- `angular.json`: MapLibre's worker files as assets. `package.json` and lock: dev dependency `@iconify-json/lucide`.

#### Known gaps
- `dynamic-form` has no inputs for the buttons' own props: the original spread them on a plain div, where they did nothing.
- Still without a `default` from `slotTemplates`: ui main, scroll-area, skeleton, tooltip, blog-posts, dashboard-group, form, modal,
  slideover, drawer, footer, form-field, page-card, page-header. Matters only when one is drawn by `[uiDynamic]` with a default slot.
- Outside the area, found on the way, not changed: input read before it is set in `components/quantity/selector.ts:52`,
  `components/search/modal.ts:209`, `components/variants/webside/search/modal.ts:146`; `composables/use-product-listing.ts:140`
  looks for `:scope > ol`, which misses a list inside a host element.
- To look at in a real build: the MapLibre worker, addresses of the built files, the reference images' worker, a page with every
  element, windows and openers, the editor's canvas (outlines, moving, text editing).

### fix-shop: components of the shop, repaired by hand after the conversion

Area: `frontend/src/app/components/**` without `variants`, `builder`, `page-section`, `steps*`, `shop-time*`, `dynamic-form` (`chrome/variants/**` included).

#### Repaired, by kind
- Wrappers and their callers: props that fell through to a root element are inputs again; objects of attributes became inputs.
- Template refs nobody read: code inputs, list and strip elements, the navbar's menu button, the funding banner's copy, the contact form's file picker, the checkout's stepper, the gift cards' card field.
- Hoisted state: the map's markers (`checkout/smartpoint-map.ts`) are per instance.
- Class methods handed on bare, which lost `this`.
- Vue code: `h`, `defineComponent`, `useTemplateRef`, `$el`, slot functions, `onVueMounted`.
- Narrowing in templates, `any` (schemas of the checkout steps, review events, caught errors), `$any`, track keys, converter names (`templateValue1`, `handleEvent1`).
- `v-show` on a component (nested comment cards, the button back to the top).
- `[i18n]` on every `app-translated-text` (16 places in 13 components).
- Comments: class comments the converter lost or put on a member; words of Vue and Nuxt.

#### Silent faults found, which no type check shows
- The order confirmation never learned that its body was drawn, so the store's sections below never came: now `ui-suspense (resolve)`.
- `trustedHtml()` and `trustedUrl()` gave a new object at every check; Angular compares by identity, so HTML was set again and frames loaded again. Now the same text gives the same object.
- The provider mark lost `mode="svg"`: Google's artwork is inline SVG again (`IconRegistry.markup()`).
- The error screen printed an object as `[object Object]`: now its JSON.
- `standard-page.ts` and `product/main.ts` import each other: `forwardRef`. Two components imported themselves, which fails while the file loads: removed.
- `sheetReview.set(undefined)` was passed on as a value.
- The region's autofill `<select>` set its value before its options existed: the options carry `selected`.

- `(hydrated)` in the header had no directive that sends it: `Hydrated` is imported.
- Hydration triggers: the header's language switcher also goes live on hover and focus, the post's quiz 600 px before it is reached, as in the original.

#### Decisions
- `config.public.debug` is not in the public configuration of the original or here: the error screen's debug card shows in development only.
- `FramedPage`, `AuthPage`, `ConfirmationPage`, `Chrome/AuthFrame`: class and attributes land nowhere in the original (several roots), so the inputs are gone.
- `as` cannot be read in an Angular template: `product/card`, `product/card-skeleton`, `blog/post/card` read it as `tag`.
- A step or tab chosen (`string | number`) is looked up among the known ones, not cast.

#### Changed outside the area
- `core/suspense.ts`: `slotTemplates`, own injector, no `resolve` after it is gone.
- `core/trusted-html.ts`: remembers its last 500 values, signatures unchanged.
- `ui/icon/icon-registry.ts`: `markup(name)`.
- `ui/core/choice-items.ts`, `ui/radio-group/radio-group.ts`: generic value type, `string` by default.
- `composables/use-page-drawing.ts` (new type of what it carries), `use-kept-place.ts`, `use-map-libre.ts` (parameter also `undefined`), `use-order-parcel.ts` (`ParcelScan` is a type, not an interface).

#### Commands and results
- `check.mjs` for the area, `ui/` and `core/`: 0 faults; 16 in the whole app (15 in `page-section/element/opener.ts`, `page-section/element/ui.ts`, `page-section/window.ts` and `shop-time.ts`, 1 in `utils/table.ts`).
- `fallthrough.py`: nothing for the area. `fs-refs.py`: two hits, both read in their own template. `fs-unbound.py`: nothing outside labels.
- fix-webside's `merged.py`: only `useRuntimeConfig` of the error screen (see above). `defaults.py`: nothing. `tags.py`: four hits, looked at, none a fault.
- `fs-cycles.py`: no file of the area names a class of its own import cycle while loading.

#### Known gaps
- Nothing was run: no build, no server render, no browser, no unit test.
- `lost.py` was run for the folders, not for the components at the top level.
- `variants/webside/blog/post/comments/card.ts` still imports itself in its decorator (not this area).

### fix-webside: finishing the converted `webside` and `ekfyseosfyteias` components by hand

Area: `frontend/src/app/components/variants/**`, `frontend/src/app/components/chrome/variants/**`
(from `app/components/variants/**`, `app/components/Chrome/variants/**`). The converter was not run again.

#### Result
- Type and template check of the area (`check.mjs`): about 195 faults at the start, 123 at the first full run of the second half, 5, 2, then 0.
  Last run: 0 in the area, 15 in the whole app, none of them in these files.
- NOT done: no `ng build`, no server render, no browser. Everything below was compared with the original by reading, not by running.

#### Repairs, by kind
- Element-bound composables get their element from a `viewChild` signal; trails are `{ component, props }`.
- Props that fell through to a wrapper's root are real inputs now (every `app-webside-*` wrapper, all callers in the area).
- `h()` table cells (loyalty transactions, checkout success) are `uiSlot` cells.
- `UiDynamic` with a fixed component is the component's own tag (cart cards, picture carousel, product images, notify-me, footer accordion).
- Required inputs read too early moved into `setup`; narrowing by `@let`, `@if (...; as x)` or a const.
- Nullable types widened to what the original accepts.
- Import cycle product-detail / standard-page closed with `forwardRef`.
- Comments about Vue/Nuxt machinery that is gone were reworded or removed.

#### Faults no type check showed
- Checkout, personal details: the setup that keeps what was typed before the page is live never ran, as the template did not read it.
- Product listing: the `intro` and `footer` slots threw.
- Header cart: "drawer ready" was always true.
- Picture carousel: links, promotion marks and aria-labels were lost. Navigation menu: its aria-label.
- Blog card (desktop): the default picture sizes by device were lost (`default()` functions of props).
- Footer: two `useLocaleKeyUntilHydrated()` had become one, so the newsletter going live also fixed the footer's language.
- `(hydrated)` was listened to, but nothing sent it: a live part was drawn anew at a change of language, losing focus and typed text.
- Section shell: context of a forwarded slot.
- Account banner: the new username was written into the input's object, which nothing notices; it is written to the session now.

#### Changes outside the area
- New `core/hydrated.ts`: directive `Hydrated`, output `(hydrated)`.
- `ui/banner/banner.ts`: `id` optional; without one the banner closes and is not remembered.
- Parameter types (`| undefined`) in composables use-api-form-errors, use-address-form, use-business-profile, use-settings-form,
  use-saved-address-errors, use-checkout-shipping-step, use-article-read, use-blog-post-page; `utils/form-errors.ts`.

#### Known gaps
- `any` stays where the original has it: `schema` of the three checkout steps, loyalty tier-system, products toolbar, `EntityOrdering<any>` in four account lists.
- Language switchers go live on `interaction` only; the original also on pointer enter and focus.
- 183 templates of the area are not in Prettier's format (the converter's own layout); the `.ts` files are.

#### Scans written (scratchpad/fix-webside)
`tags.py` (attributes and events a component does not declare), `merged.py` (composables called less often than in the original),
`defaults.py` (props that lost their default), `lost.py`, `refs.py`, `unused.py`, `cycles.py`. Those with a regex argument work for the whole app.

### mock-django: a stand-in for the upstream Django API

Agent: Claude Code subagent (Opus 5.6). Prompt, in short: build a small, deterministic, in-memory mock of the Django REST API
that is not in the repository, so that the original Nuxt app and the migrated app can run against it and be compared page by
page; verify it against the production build of the original, with screenshots; document it.

#### What was built

| Part | Where |
| --- | --- |
| The app, `POST /__reset`, error answers | `tools/mock-django/mock_django/main.py`, `state.py`, `context.py`, `http.py` |
| What the store knows and does | `mock_django/domain/*` (13 modules) |
| The API's addresses | `mock_django/routers/*` (15 modules) |
| Seed data | `mock_django/data/*.json`, page builder documents in `data/documents/*.json` |
| Pictures, drawn from their address | `mock_django/media.py` |
| Tests against `backend/openapi/schema.json`, and of the behaviour | `tools/mock-django/tests/*` |
| Preload that lets the original run on Node 24 | `tools/mock-django/node24-fetch.mjs` |
| How to run, accounts, what is and is not mocked | `tools/mock-django/README.md` |

The mock has no counterpart in the original. The shapes come from the OpenAPI file, the zod schemas and the handlers in
`server/api/**`; the values are invented.

#### Decisions

- The answers are checked against the OpenAPI file by tests, since a wrong field would only show as a missing part of a page.
- The clock stands still (15 December 2026) and ids are counted up, so two runs that do the same are equal. Dates that the
  storefront compares with the real clock lie in 2099.
- One store per design, chosen by host: `localhost`, `webside.localhost`, `ekf.localhost`.
- The original's Dockerfile asks for Node 26, this machine has Node 24. There every call to Django failed with 503, because the
  undici 8 it bundles does not fit the `fetch` of Node 24. A preload calls undici's `install()`; the original is unchanged.
- An address that is not mocked says so (`The mock has no GET /...`), to tell it from a record that does not exist.

#### Mistakes the checks found, all corrected

- By the contract tests: extra fields in product cards, reviews, favourites and the company profile; the shape of the quiz; the
  category of a post; `/promotion` has no pages; the published page carried a field it must not have.
- By the original, in its log or on the page: icons and routes in the page builder documents that it does not know; media paths
  without the store's schema (404 through `/_ipx/`); links to content pages missing in the menus; FAQ answers with visible tags.
- By placing an order in the browser: a guest's home delivery answered 404. The checkout names no carrier for it, and the mock
  took the first service of any kind. The tests had always named one; there is now a test that does not.

#### Commands and results

Tools of the mock, last run after the last change of its code:

| Command | Result |
| --- | --- |
| `ruff check .`, `ruff format --check .` | clean, 45 files |
| `mypy --check-untyped-defs mock_django` | no issues in 39 files |
| `pytest tests` | 125 passed (one deprecation warning of Starlette's test client) |

The production build of the original on port 3100, the mock on 8900, Chromium through playwright-core. Unless another run is
named, these are the results of the last run, with the final code and data:

| Run | Result |
| --- | --- |
| 38 public pages by plain request: `localhost` in el and en, `webside`, `ekf` | 152 answers: 132 times 200; 301 to the right slug, 302 from `/checkout` to `/cart` with an empty cart, and 404 for the two addresses that do not exist, on each host and language |
| Browser, 38 public pages, el | same statuses, no broken picture, no failed request but the two 404 pages |
| Browser, 32 public pages, en | all 200 |
| Browser, 10 pages on `webside` and on `ekf` | all 200 |
| Browser, 29 account pages as `demo@example.com` | all 200; the two recovery code pages lead to `/account/security`, since this account has no second factor |
| Browser, a guest's order with cash on delivery | reaches `/checkout/success` |
| Browser, a guest's order with Viva | the mock's payment page, "Pay", then `/checkout/success` |
| Browser, sign-in with a second factor as `mfa@example.com`, 6 account pages (earlier run) | works; the recovery codes are shown |
| Browser, sign-up with email verification; the company account with wholesale prices; the editor at `/_builder?ticket=demo-staff` (first run) | work |
| Log of the original | no `validation:response`, that is, no answer whose shape it refused |
| Log of the mock | no request for an address it does not have |

The statuses are listed in `ENDPOINTS_SEEN.md`. The screenshots are in `shots/original/`; about 20 of them were looked at.
Every upstream path in the original's server code has a route in the mock, except `/swr-tenant-probe`, a probe of its own
tests. That comparison was of paths, not of methods.

Seen in the browser console and not caused by the mock: the original's content security policy refuses
`ws://localhost/ws/notifications/` (a store's socket is allowed over HTTPS only), and `/api/_evlog/ingest` answers 429 when many
pages are opened quickly.

#### Known gaps

- Not mocked: Stripe's embedded form, real passkeys and codes, email and push, the live notice socket, the shopping chat and the
  editor's assistant, map tiles, what only the admin calls. The README has the whole list.
- Not checked in a browser: an order to a pickup point or locker, payment with Stripe, saving and publishing in the editor
  (a test covers it), an account on the other two hosts, the last six public pages in en (the plain requests cover them).
- The migrated storefront was not run against the mock: its Angular server did not exist yet. The README's note on it was
  written from `backend/.env.example`.

### ui-display

Display components of `@nuxt/ui` v4 (`node_modules/@nuxt/ui/dist/runtime/components/*.vue`, behaviour of `reka-ui` 2.11.0) -> Angular signal components in `frontend/src/app/ui/<kebab>/`.

#### Ported
| Nuxt UI | Angular |
|---|---|
| Avatar, AvatarGroup, Chip, Badge, Kbd, User, Skeleton, Separator, Empty, Alert, Card | `avatar`, `avatar-group`, `chip`, `badge`, `kbd`, `user`, `skeleton`, `separator`, `empty`, `alert`, `card` |
| Container, Main, Footer, FooterColumns, PageGrid, PageColumns, PageList, PageLogos, PageHeader, PageSection, PageCard, PageFeature | same names in kebab case |
| Progress, ProgressGroup, Accordion, Tabs, Breadcrumb, Pagination, Stepper, Timeline, Tree, Table, Carousel, Marquee, ScrollArea | same names in kebab case |
| BlogPosts, BlogPost, PricingPlans, PricingPlan | same names in kebab case |
| ColorModeAvatar, ColorModeImage | `color-mode-avatar`, `color-mode-image` |

Shared helpers written for them: `core/primitive.ts` (`as`), `core/default-slot.ts`, `core/dynamic.ts`, `core/component-icons.ts`, `core/collapse.ts` (height animation, also used by Collapsible and ContentToc), `core/arrow-navigation.ts`, `core/roving-focus.ts` (Tabs, Tree), `link/localized-target.ts`, `link/cover-link.ts`, `link/link-item.ts`.

Changed files of others: `button/button.ts|html` (avatar, icons, `as`), `link/link.ts` (localized destination; `aria-current` only with `exact`, as ULink; `tabindex=-1` when disabled), `link/link-to.ts` (nullable `ariaCurrentValue`), `core/theme.ts` (`useThemeColors`), `core/attrs.ts` (`UiAttrs` touches only what differs; `onXCapture` listeners).

#### Decisions
- Props the app and the page builder (`elements.json`) do not reach are not ported; the list is under "Known gaps".
- Table does not use TanStack: the app only shows plain columns with cell, header, caption, empty and loading slots. Vue render functions in column definitions become `<id>-header` / `<id>-cell` slot templates.
- Embla's plugins are imported lazily, only the ones a carousel asks for. All slides are in the server's markup.
- Accordion, Tabs and Collapsible use `hidden="until-found"` / `hidden` as reka-ui does.
- PricingPlans learns its number of plans from the plans themselves (dependency injection), where Vue counted slot children.
- ContentToc: two agents wrote it in the same minute, because it was in two briefs. The version of `ui-rich` stands; this agent's `content-toc/scroll-spy.ts` and `core/scroll-shadow.ts` were removed. Its inputs `as` and `trailingIcon` and the per-link `class`/`ui` are not in the remaining one; the app does not use them.

#### Known gaps (reached by neither the app nor `elements.json`)
- Not ported at all: Header, PageHero, PageCTA, PageLinks.
- Table: sorting, filtering, pinning, sizing, selection, expansion, grouping, pagination, virtualize, sticky, footer, body-top/bottom slots, `loadingColor/Animation`, row events. The inert attributes `data-selected|selectable|expanded|pinned="false"` are not drawn.
- Tree: `multiple`, `propagateSelect`, `bubbleSelect`, `virtualize`, `selectionBehavior`, `defaultValue`, `as`, tree-level `onSelect/onToggle`.
- PageCard, PageFeature, BlogPost, User: `onClick`; PageCard `spotlight*`. BlogPost `image`, `badge` prop, `authors`. BlogPosts `posts`, PricingPlans `plans|compact|scale`, PageLogos `items`, ScrollArea `items|virtualize|shadow`: the default slot only.
- PricingPlan `discount`, `scale`, `button` prop; PageSection `links`, `features` and its lesser slots; Timeline `select` and `indicator` slot; Stepper `next`/`prev` events (the methods are there).
- Pagination buttons have no `value` attribute; an accordion trigger without content has no `aria-controls`.
- Kbd shows the macOS keys only once the client runs.
- Link: `exact*`, `prefetch*`, `viewTransition`, `trailingSlash`, `locale`.

#### Checks
Pages: `frontend/src/testing/gallery/ui-display-{basics,moving,page}.ts`.
1. Behaviour in Chromium (59 checks, all pass; one of them, the width of the tab indicator, failed once because it was read during its 200 ms transition: the check now waits): keyboard, pointer and ARIA of Tabs, Accordion, Carousel, Pagination, Stepper, Tree. Found on the way: Shift+Tab stopped on the tab list itself, because a signal is drawn after the browser moves the focus; `core/roving-focus.ts` now sets `tabindex` in the event.
2. Against the original: the same three pages written with the original Vue components (Nuxt UI in Vite, the app's own `app.config.ts`) and our stylesheet, compared element by element (tag, attributes, classes, inline styles, text) and by position and size, at 1280 px in light mode; `moving` also after ten clicks.
   - 224, 337 (368 after the clicks) and 431 elements and texts: same number on both sides. No box differs by more than 1 px except running animations and the test's own text.
   - Found and fixed: the stepper's indicator is a `<span>`. What still differs is under "Known gaps", plus `data-slot` on a button inside a Chip.
   - Not in this comparison: ContentToc (`ui-rich`), dark mode, narrow screens, Table states other than filled and loading.
3. Server rendering and hydration (the three pages in one application, rendered in Node, taken over in Chromium): nothing logged on the server or in the browser; slides, tree, open panels and steps are in the server's markup; 1092 elements before and after. Three differ after hydration, all as in the original: a picture that fails to load gives way to the initials, a panel open from the start gets `data-state` on mounting, the carousel's Next button is enabled once Embla has measured. Dots and the tab indicator are drawn only in the browser, also as in the original.
   - Found on the way: `head.append` in `ui/icon/icon-registry.ts` does not exist in the server's DOM (fixed by the coordinator).
4. Screenshots looked at: light, dark (`basics`) and 390 px (`page`).

Scripts of these checks (scratchpad, not in the project): `uid/test-moving.mjs`, `uid/vue-ref/`, `uid/ssr.sh`, `uid/ssr.mjs`.

### ui-forms

#### Stylesheet and gallery (done first)
- `app/assets/css/main.css` -> `frontend/src/styles/main.css`; `@nuxt/ui` css (`.nuxt/ui.css` + `runtime/index.css` + `keyframes.css`) -> `src/styles/ui-library.css`; `accessibility.css`, `tenants/ekfyseosfyteias.css` copied; `font-stacks.css` from the backend's export (stacks + fallback faces, no web font faces).
- The tenant css is NOT imported globally (its roles are written on `html`): the Fyteia components load it, as in the original. `accessibility.css` is imported globally (all its rules hang on `html.a11y-*`).
- Decision: component hosts (`data-host`, `display: contents`) are seen through by a PostCSS plugin, `frontend/postcss/see-through-hosts.mjs`, which rewrites the compiled `@layer utilities` selectors (child/sibling combinators, position pseudos, `:has(>`, `:empty`), instead of redefining utilities one by one: it also covers `*:`, arbitrary variants and theme classes. Specificity unchanged. The Angular builder accepts a local plugin in `.postcssrc.json`.
- `band-ruled`'s neighbour rules are written by hand in `src/styles/hosts.css`: they already use `:has()`, which cannot be nested.
- Size of the sheet (unminified, few pages migrated): 405 KB -> 574 KB, gzip 45.6 KB -> 51.6 KB.
- Checks: `tools/parity/check-see-through-hosts.mjs` compares each of the 346 structural selectors of the original css with its rewritten form on 200 random trees each in Chromium: equal for all but the 15 of `band-ruled` (hand-written instead). `tools/parity/compare-css.mjs` against the original entry css: no declaration differs apart from theme variables/`@property` lists that Tailwind only writes when a class uses them.

#### Components (`@nuxt/ui` v4 + reka-ui -> `frontend/src/app/ui`)

| Source | Target |
| --- | --- |
| `Form.vue`, app override `app/components/UForm.vue` | `form/form.ts`, `form/form-validation.ts` |
| `FormField.vue`, `useFormField` | `form-field/`, `core/form-field.ts` |
| `FieldGroup.vue`, `useFieldGroup` | `field-group/`, `core/field-group.ts` (also read by `button`, `badge`) |
| `Input.vue`, `Textarea.vue` | `input/`, `textarea/`, shared `core/text-control.ts`, `core/field-value.ts` |
| `InputNumber.vue` (reka NumberField) | `input-number/`, `press-and-hold.ts`, `core/numbers.ts` |
| `InputDate.vue` (reka DateField) | `input-date/`, `date-segments.ts` |
| `Calendar.vue` | `calendar/`, `calendar-views.ts` |
| `InputTags.vue`, `InputRating.vue`, `PinInput.vue` | `input-tags/`, `input-rating/`, `pin-input/` |
| `Checkbox.vue`, `CheckboxGroup.vue`, `RadioGroup.vue`, `Switch.vue`, `Slider.vue` | folders of the same name |
| `FileUpload.vue`, `ColorPicker.vue` | `file-upload/`, `color-picker/` |
| `AuthForm.vue`, app override `app/components/UAuthForm.vue` | `auth-form/` |
| `InputTime.vue` | not ported: the app uses it nowhere |

##### Decisions
- The two overrides of the app are built into the components: errors are told at the press of the submit button, not when a field is left by that press (the button would move away from under the pointer).
- An Angular output cannot be awaited, so an async submit handler is given as the input `handleSubmit`; the form is loading until its promise settles. `submitted` is for the rest.
- `FORM_FIELD`, `FORM_INPUT_ID` and `useAfterPress` are exported for the app's own controls (phone, street, autofill).
- Props the app never passes are left out instead of kept unused; they are listed under "Not ported".
- `@internationalized/number` is not installed: numbers are read and written by `core/numbers.ts` on top of `Intl.NumberFormat`.
- `InputProps`, `TextareaProps`, `RadioGroupProps` are derived from the component (`InputsOf<...>`), so they cannot drift from it.
- The gallery replaces `src/app/pages/page-table.ts` by an empty one (`fileReplacements` of the project `gallery` in `angular.json`); otherwise each gallery build would hold every page of the app.
- ngc reports no template errors while any TypeScript error is left in the project. A clean typecheck of one folder does not cover its templates; a gallery build does.
- Comments of the copied stylesheets no longer name files of the original project. Checked by comparing `main.css`, `accessibility.css` and `ui-library.css` with their comments taken out, before and after: equal.

##### Found by the browser tests, and fixed
- Changes that came before Angular drew again were lost (two quick arrow keys moved a slider once; pasting `a,b,c,d` as tags kept `d`). `core/control-value.ts` counts a change at once and still lets the caller refuse it. The number field also writes its text at once. All controls with a one-way bound value use it, except `pin-input`, `input` and `textarea`, which use `model()`.
- Angular keeps the white space around `{{ label }}`, Vue drops it: the star of a required field stood too far from its label. Fixed in the form field, checkbox, switch and both group legends.
- The gallery server answered `/api/icons` with its page. It now answers from the backend's icon files, and 404 for any other `/api/` address.

##### Checks and results
- `gallery.mjs build ui-forms-form` and `ui-forms-controls` (with type and template checks): both succeed. Whole-app `ngc`: 0 errors under `src/app/ui`, 1084 elsewhere in the app that was being converted at that time.
- Behaviour in Chromium, three scripts (form, controls, dates): all pass. First run: 12, 1 (stopped early) and 10 failures. Causes: the two faults above, the gallery's icon answer, checks that read the page before it was drawn, and wrong expectations in the tests (native e-mail validation needs `novalidate` on the test page; PageDown stops at the minimum, as in reka-ui).
- The same pages rendered in Node and hydrated in Chromium: values are there without scripts, no element or class differs before and after, no console errors.
- Looked at in light, dark and at 390 px (nothing wider than the screen).
- `compare-css.mjs`, with the converted app: 0 rules differ, 9 of 5460 missing: 4 `band-ruled` (hand-written), 3 of the cart drawer's footer (lost in its conversion, reported), 2 not traced to the end.
- Not checked: Firefox, Safari, touch, screen readers, right-to-left, and a pixel comparison with the original components side by side.

##### Not ported (the app uses none of it)
- InputTime as a whole.
- Form: validateOnInputDelay, transform, `clear()`, `submit()`, dirty/touched/blurred fields, schemas that do not follow Standard Schema, slot scope. FormField: eagerValidation, validateOnInputDelay, `as`, slot scope.
- Input, Textarea: `as`, avatar, highlight, defaultValue, autoresizeDelay.
- Checkbox, CheckboxGroup, RadioGroup, Switch: `changed`, variant card and indicator (checkbox), indeterminate, trueValue/falseValue, valueKey/labelKey/descriptionKey, loop, own icons, value (switch).
- Slider: tooltip, vertical, inverted, minStepsBetweenThumbs, name, defaultValue.
- InputNumber: vertical, own icons, invertWheelChange, readonly, focusOnChange, startingValue, autofocus, slots, defaultValue, modelModifiers. PinInput: mask, separator, autofocus, required, complete event.
- InputRating: vertical, item slot, defaultValue, `changed`. InputTags: other delimiters, addOnTab/addOnBlur, duplicate, convertValue/displayValue, own icons, slots, required, events for one tag, autofocus.
- FileUpload: preview and file list with their slots, variant button, layout, position, dropzone=false, icon=false, `changed`; dropped files are not put into the native input.
- InputDate: range, 12-hour clock, seconds, time zone, step, placeholder date, maxValue, isDateUnavailable, end icons, slots, autofocus; texts of empty parts only in Greek and English. Calendar: range, multiple, month/year type, min/max, disabled or unavailable dates, week numbers, several months, locale, slots, right-to-left.
- ColorPicker: formats other than hex, disabled, throttle, defaultValue. AuthForm: header, providers, separator, field types other than inputs, slots per field, validate, validateOn, disabled, loadingAuto.

##### Differs from the original
- Hidden native inputs are drawn whenever a control has a name (original: only inside a form). A radio group itself is no tab stop. Typing 24 as an hour gives 04 (original 23). The calendar keeps the day when paging. A date's group is named by its field's label. A rating item is a `div` (original `label`).

### ui-overlays: overlays, menus, selects, toasts, colour mode

Sources: `@nuxt/ui` v4 components and themes, `reka-ui` 2.11 (with the project's patch), `vaul-vue` 0.4.1, `@nuxtjs/color-mode`.

#### Ported
| Original | Here (frontend/src/app/ui) |
| --- | --- |
| `@nuxt/ui` `locale/{el,en}.js`, `useLocale` | `core/locale.ts`, `core/locale/{el,en}.ts` (generated by a script from the originals; only the components the shop draws) |
| reka `Presence` | `core/overlay/presence.ts` |
| Vue `Teleport` | `core/overlay/portal.ts` |
| reka `DismissableLayer`, `DismissableLayerBranch` | `core/overlay/layers.ts` |
| reka `FocusScope`, `useFocusGuards` | `core/overlay/focus-scope.ts` |
| reka `useBodyScrollLock` | `core/overlay/scroll-lock.ts` |
| `aria-hidden` (`useHideOthers`) | `core/overlay/hide-others.ts` |
| reka `Popper*`, `Arrow` | `core/overlay/popper.ts` (@floating-ui/dom) |
| reka `useGraceArea`, `useTypeahead` | `core/overlay/{grace-area,typeahead}.ts` |
| reka `as-child` triggers | `core/overlay/trigger.ts` |
| reka `useVModel` on `open` and values | `core/overlay/controlled.ts` |
| Modal, Slideover | `modal/`, `slideover/`, both on `core/overlay/{dialog,dialog-panel}.ts` |
| Popover, Tooltip, Collapsible | `popover/`, `tooltip/`, `collapsible/` |
| `useOverlay`, OverlayProvider | `core/overlay/use-overlay.ts`, `overlay-provider/` |
| Drawer (vaul-vue) | `drawer/` |
| DropdownMenu (+ DropdownMenuContent) | `dropdown-menu/` |
| Select, SelectMenu | `select/`, `select-menu/`, on `core/{item-list,select-items,select-control,option-content,filter-items}.ts` |
| CommandPalette | `command-palette/` |
| `useToast`, Toast, Toaster (reka `Toast*`) | `toast/{use-toast,close-timer,toast-swipe,toast}.ts`, `toaster/` |
| App | `app/app.ts` (`<ui-app [toaster]>`: toaster and overlay provider) |
| Banner | `banner/` |
| ColorModeSelect, ColorModeButton, LocaleSelect | `color-mode-select/`, `color-mode-button/`, `locale-select/` |
| NavigationMenu (reka `NavigationMenu*`) | `navigation-menu/` |

#### Decisions
- `open` is an input plus an `openChange` output, not a `model()`: a caller that passes `[open]` without answering `openChange` keeps it, as in Vue. `[(open)]` works the same.
- Portalled views are created in `ngOnInit` and take their nodes out themselves: Angular re-inserts the nodes of a template it is still inserting, and removes only the host of a component.
- Dialogs never write `pointer-events` on `<body>` (the patch). With that patch reka lets one press on the overlay of the upper dialog dismiss the lower one too; here only the upper one answers.
- Focus goes back to what had it when the dialog opened, also for a kept-mounted (premounted) panel without a trigger, where reka forgets it.
- Trigger attributes (`aria-expanded`, `data-state`...) are set in the browser, not in the server's HTML.
- Toasts appear at once: Nuxt UI puts them in a queue that is emptied on the next tick. `remove()` does not take away a toast that was added again under the same id while the old one was leaving. A toast updated to `duration: 0` stays (reka leaves the old timer running). The text for screen readers stands in one lasting live region.

- A key that moves or chooses (`ItemList.answerKey`) draws first what was typed just before it (`ApplicationRef.tick()`): Angular draws a frame later than Vue, and a quick Enter chose the row of the search before.
- `core/attrs.ts` (agreed with the coordinator): what a caller gives in `rootAttrs` wins over the host bindings of the element's other directives, also at the first drawing (`aria-current` of a link was lost); and a handler that answers `false` no longer prevents the event, which Angular's `Renderer2.listen` does by itself and Vue does not.
- Props with handlers for `[uiDynamic]` are made in a `computed`, not in the template: new functions with every drawing asked for the next one without end (NG0103, seen with the buttons of a toast).
- CommandPalette does not search: both palettes of the shop set `ignore-filter` and search on the server. Its result limit stays (`:fuse="{ resultLimit }"` is `[resultLimit]`).
- NavigationMenu has no hover handling of its own: every menu of the shop with panels switches reka's off (`disable-hover-trigger`, `disable-pointer-leave-close`) and sets the model from `useMenuPanels`.
- Texts of the library are read through `t` as they are drawn, so they follow a change of language.

#### Not ported (nothing in the shop uses it)
- Modal, Slideover: `scrollable`, `overlay: false`, `portal`, `closeIcon`, enter/leave events, `close` slot. Drawer: other directions than bottom, snap points, `nested`, `handleOnly`, `shouldScaleBackground`, `closeThreshold`, `inset`; vaul's `position: fixed` on `<body>` for Safari.
- Popover: hover mode, `modal`, `reference`, anchor slot, `portal`. Tooltip: `open`, `defaultOpen`, `reference`, content slot, `disableHoverableContent`, `ignoreNonKeyboardFocus`, `disableClosingTrigger`. Both: arrow options.
- DropdownMenu: filter, submenus, `loading` items, `kbds`, `labelKey`, `descriptionKey`, own icons, `disabled`, `portal`.
- Select, SelectMenu: `multiple`, avatar on the button, chips, `createItem`, item-aligned position, arrow, `open`/`defaultOpen`, change/blur/focus events. The virtual list needs rows of one height.
- CommandPalette: fuse search and marks in the text, `children` with history, `kbds`, chips, avatars, prefix/suffix, `virtualize`, `multiple`/`modelValue`, value and label keys.
- Toast(er): `orientation`, `onClick`, `promise()`, slots, `closeIcon`, progress object, `disableSwipe`, `swipeThreshold`, `portal`. App: everything but `toaster`.
- Banner: `as`, actions, `target`, `closeIcon`, leading/actions/close slots.
- NavigationMenu: nested vertical menus, `collapsed` (tooltip, popover), groups, `type: 'label'`, badges, trailing icons, leading/trailing slots, icons of children, arrow, `contentOrientation: vertical`, slide between panels (the original does not play it either while the page sets the model), a panel button that is a link.
- `useOverlay`: `defaultOpen`, `destroyOnClose`, `closeAll`, `isOpen`.

#### Checks
Real browser (Chromium through Playwright), a build of one gallery page per group (`frontend/src/testing/gallery/ui-overlays-*.ts`), test scripts in the scratchpad. The core of the application was still being written, so the builds took stand-ins for two of its missing `@shared` files and left the types to the separate typecheck. Last results:

| Page | What | Result |
| --- | --- | --- |
| dialogs | Modal, Slideover, useOverlay: Tab trap and its order, Escape in nested ones, outside press, focus return, exit animation, scroll lock without a jump, no `pointer-events` on `<body>` | 42 passed, 0 failed |
| drawer | drag, let go, close, handle, focus | 18 passed, 0 failed |
| popovers | Popover, Tooltip, Collapsible: places, flipping, delays, grace area | 38 passed, 0 failed |
| menus | DropdownMenu: arrows, typeahead, Home/End, checkbox items, links | 44 passed, 0 failed |
| selects | Select, SelectMenu: keys, typeahead, press and drag, in a form, search, virtual list, in a modal | 71 passed, 0 failed |
| palette | CommandPalette in a modal and in a page | 21 passed, 0 failed |
| toasts | Toaster, Toast, Banner, ColorModeButton, ColorModeSelect, LocaleSelect | 44 passed, 0 failed |
| navigation | NavigationMenu: press, keys, Tab through the panel, Escape, outside press, height, dock, column | 38 passed, 0 failed |
| server | All of them drawn in Node, then hydrated: same elements and classes before and after, nothing logged | 8 passed, 0 failed |

- Typecheck of the application: no error in these folders. The rest of the application had 696 at that time (code still being converted).
- Found by the runs and corrected: attributes lost to host bindings, `false` as an answer preventing typing in the palette, the endless drawing of toasts with buttons, the quick Enter.
- Looked at as pictures, light: menus, selects, palette, navigation, toasts, banner, drawer; dark: toasts and the colour mode controls.

#### Not checked
- A real touch screen, Safari (scroll lock on iOS), other browsers than Chromium.
- The `volt` design; dark mode for all but the toasts page.
- Side by side with the original's own rendering: classes come from the original theme files, the behaviour from reading reka-ui's code.
- In the pages of the shop: they did not compile yet.
- Arrow keys pressed faster than the page draws, in a virtual list: at a step every few milliseconds the highlight misses rows (30 a second is fine).

#### For the converted pages
Props the converted templates pass that these components do not have. None did anything in the original either, unless said so:
- `components/builder/library.html`: `[ignoreFilter]` goes away, `[fuse]="{ resultLimit: Infinity }"` is `[resultLimit]="Infinity"`.
- `components/search/modal.html`: `(keydown.capture)` is no Angular event; it is `[rootAttrs]="{ onKeydownCapture: ... }"`.
- `chrome/navbar.html`, `variants/webside/page/navbar.html`: `disableHoverTrigger`, `disablePointerLeaveClose` go away: the menu has no hover handling (see above).
- `collapsible`, `type` on flat vertical navigation menus go away.
- `rootAttrs` on `ui-modal`, `ui-slideover`, `ui-popover`, `ui-dropdown-menu` (what fell through, `popper: {...}`, `disabled`): these have no root element, and the original drops them as well.

### ui-rich

Port of the rich components of @nuxt/ui 4 (chat, dashboard, editor, chart, markdown, table of contents) and of the framework-free
wiring of third parties (images, scripts, web socket, device class).

#### Source -> target (under frontend/src/app)

| Source | Target |
|---|---|
| @nuxt/image runtime `image.js`, `utils`, provider `ipx`, `none`; `app/providers/mediaStream.ts` | `core/image/{image,providers,sizes}.ts`: `useImage()` |
| @nuxt/image `NuxtImg.vue` | `ui/image/image.ts`: `UiImage` |
| @nuxt/scripts `useScript`, `useScriptTriggerConsent`, registry of Google Analytics, Meta, TikTok, Clarity, Stripe | `core/scripts/{script,vendors}.ts`, over `unhead/scripts` |
| VueUse `useWebSocket` | `core/web-socket.ts` |
| `app/composables/useDevice.ts`, `app/plugins/ssr-width.ts` | `core/device.ts`: `useDevice()`, `Viewport` |
| ChatShimmer, ChatTool, ChatMessage, ChatMessages, ChatPalette, ChatPrompt, ChatPromptSubmit | `ui/chat-*` |
| DashboardGroup, DashboardPanel, DashboardSidebar (with DashboardResizeHandle inside), `useResizable` | `ui/dashboard-*` |
| Chart (on @tanstack/charts core) | `ui/chart/{curves,data-chart,chart}.ts` |
| Editor, its handlers | `ui/editor/{editor,handlers,reactive-editor}.ts` (on @tiptap/core, no framework binding) |
| EditorToolbar (fixed layout) | `ui/editor-toolbar` |
| `Markdown` of @comark/vue with the prose components of @nuxt/ui | `ui/markdown/*` on the framework-free `comark` package |
| ContentToc, `useScrollspy`, `useScrollShadow` | `ui/content-toc/*` |

Gallery pages for these: `frontend/src/testing/gallery/ui-rich-{chat,editor,markdown,panels,services}.ts`.

#### Decisions

- `useScript` keeps `unhead/scripts` underneath, as @nuxt/scripts does. The vendors' queue snippets were rewritten from the registry
  files; Google's queue pushes the `arguments` object, because the tag ignores arrays.
- `useDevice` answers as the server did until the page has been taken over, per component, then measures.
- Editor: `ReactiveEditor` makes TipTap's `state` readable by signals, so toolbar and slots follow it.
- Markdown: nodes of the parser become a tree with keys, drawn by one directive with `createComponent` on an element of the wanted
  tag. A block that is finished keeps its element while the text goes on.
- Chart: drawn by TanStack's own Angular binding, as the original uses its Vue binding.
- Editor and Markdown are drawn in the browser only: TipTap needs a page, and the Markdown parser answers a moment later.
- `UiEditor.editor` is a getter and not a signal: the application reads `editorRef()?.editor` as the editor itself.
- `UiImage` has `alt`, `loading`, `decoding`, `fetchpriority` as inputs, as NuxtImg has.
- `window.gtag`, `fbq`, `ttq`, `clarity`, `dataLayer`, `Stripe` are typed globally in `core/scripts/vendors.ts`, as the application reads them there.
- The coordinator put `onAppReady` into `core/app-context` and changed the import in `core/scripts/script.ts` to it.

#### Not ported, because the application does not reach it

- useImage: presets, alias, domains, getMeta. UiImage: placeholder, placeholderClass, custom, preset. NuxtPicture.
- Scripts: only the options the application passes; `bundle` is not accepted (a build option of @nuxt/scripts).
- useWebSocket: reconnecting by itself (`autoReconnect` can only be false, the application reconnects on its own terms), autoConnect,
  buffering of messages. The heartbeat takes VueUse's `scheduler`.
- ChatTool: its fold-out content, actions. ChatMessage: actions, header, files, body, part slots. ChatMessages: autoScroll,
  autoScrollIcon, shouldScrollToBottom, spacingOffset, viewport and footer slots, exposed methods. ChatPrompt: files, error,
  submitOnEnter, close event, body slot. ChatReasoning, ChatAttachment.
- DashboardGroup: unit, persistent, storage (sizes are in px and live as long as the page, which is what the application asks for).
  DashboardSidebar: toggle, toggleSide, collapsible, mode, menu, autoClose. DashboardNavbar, DashboardToolbar, DashboardSearch,
  DashboardSidebarToggle, DashboardSidebarCollapse.
- Chart: format, width, initialWidth, center slot, tooltip object, select and focusChange events, right-to-left.
- Editor: `starterKit=false`, option objects of markdown, image and mention, other TipTap options as props. Handlers textAlign, link,
  image, taskList, clearFormatting, duplicate, delete, moveUp, moveDown, suggestion, mention, emoji. Bubble, floating, drag handle and
  suggestion menus. EditorToolbar: bubble and floating layouts, color, variant, size, ui per item.
- Markdown: options, plugins, components, summary, effects, data. Components only MDC syntax gives (accordion, badge, card, code group,
  steps, tabs ...) are drawn as plain elements.
- ContentToc: as, trailingIcon, highlightVariant `circuit`, open, defaultOpen, slots, class and ui per link, move event.

#### Deviations that can be seen

- Markdown: a link without an address is an `<a>`, not a `<button>`; the header of a code block shows the file name without a file icon.
- ChatTool: the original keeps an empty hidden fold-out panel and `aria-expanded`, `aria-controls` on its button; left out, nothing folds out.

#### Checks

Browser checks ran on a snapshot of the project with my gallery pages, in Chromium; vendors' addresses were answered locally.

| Check | Result |
|---|---|
| Image addresses against the original's own runtime | 19,620 compared, 0 different, after one bug was fixed (below) |
| Contents list | 20 passed |
| Dashboard panels and charts | 14 passed |
| Editor and toolbar | 12 passed |
| Chat | 12 passed |
| Scripts, web socket, device class | 22 passed |
| Same inputs given to the original Vue components, DOM compared | sidebar, charts, editor, contents list the same but for generated ids and inline sizes; Markdown and chat but for the deviations above |
| Drawn in Node, then hydrated: chat, panels, Markdown, editor, services | no error on the server, elements kept; Markdown and the editor's toolbar appear in the browser |
| Names bound to my components in the application's templates | 33 uses, none unknown |
| Typecheck of the project | 1,083 errors at the time, none in my files |
| Template check of the project through the compiler's API (ngc puts it off while there are type errors) | 1,572 diagnostics at the time, none in ui/ or core/, none about an input, output or slot of mine |

Bugs these found: sizes such as `auto` or `200px` without `sizes` gave `h_NaN` in an image address; a search and replace had turned
`ttq.page()` into `ttq.window`. Two checks were wrong themselves and were corrected: one compared a value with itself, one typecheck
counted 0 errors because the compiler colours its output.

Not checked: the vendors' real scripts, right-to-left, the components inside the running application. There are no unit tests for these files.

#### Mistakes

- The files of `ui/content-toc` were written without looking whether the folder existed. Another agent was writing the same component there
  at that minute, so its files may have been overwritten. The coordinator was told and gave the component to this agent; the other
  agent removed what was left of its version.
