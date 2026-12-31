# mock-django

A small, in-memory stand-in for the store's Django API, which is not part of this repository. The original Nuxt storefront
and the migrated Angular + FastAPI storefront both run against it, so the two can be compared page by page. It is a tool for
development and tests. The online shop (`deploy/vercel`) builds its data service on it, with other data and other ids.

- **Deterministic.** The clock stands still at 15 December 2026, 10:00 (`mock_django/clock.py`), every id comes from the seed
  data or a counter, and pictures are drawn from their own path. Two runs that do the same get the same answers.
- **Stateful.** Carts, orders, sign-ins, comments and builder drafts are kept until the process ends or `POST /__reset`.
- **Held to the contract.** The tests check the answers against `backend/openapi/schema.json`.

## Run it

It shares the backend's virtual environment and installs nothing.

```bash
cd tools/mock-django
../../backend/.venv/Scripts/python.exe -m uvicorn mock_django.main:app --port 8900   # Windows
../../backend/.venv/bin/python -m uvicorn mock_django.main:app --port 8900           # Linux, macOS

curl -X POST http://127.0.0.1:8900/__reset      # back to the seed data
python -m pytest tests                          # with the same interpreter
```

`http://127.0.0.1:8900/docs` lists every route. A path that is not mocked answers 404 with `The mock has no GET /…` and is
logged as `not mocked`, which tells it from a record that does not exist.

## Point a storefront at it

| What | Address |
|---|---|
| API | `http://127.0.0.1:8900/api/v1` |
| allauth and Django's own addresses | `http://127.0.0.1:8900` |
| Media stream | `http://127.0.0.1:8900/media_stream-image` |
| Static files | `http://127.0.0.1:8900` |

The host of the storefront's address picks the store and its design. The port is free. `*.localhost` needs no entry in the
hosts file in Chrome, Edge and Firefox.

| Host | Schema | Design |
|---|---|---|
| `localhost` | `grooveshop` | Default. The platform's own store, so it shows the bundled logo and serves `llms.txt` |
| `webside.localhost` | `webside` | Webside |
| `ekf.localhost` | `ekfyseosfyteias` | Εκ Φύσεως |
| `consent.localhost` | `consent` | Default, with made-up ids of trackers: the one that asks for consent to cookies |

All have every feature on, except the two that need an outside service (web push and the staff's AI access), and both
languages (`el`, `en`). They share products, users and orders; each has its own page builder.

### Run notes: the original storefront next to the mock

With the original project installed and built (`pnpm install`, `pnpm build`) in a copy of its own:

1. In the copy's `.env`, before the build, since the image addresses are written into it:

   ```ini
   NUXT_API_BASE_URL="http://127.0.0.1:8900/api/v1"
   NUXT_DJANGO_URL="http://127.0.0.1:8900"
   NUXT_MEDIA_STREAM_PATH="http://127.0.0.1:8900/media_stream-image"
   NUXT_PUBLIC_DJANGO_URL="http://127.0.0.1:8900"
   NUXT_PUBLIC_DJANGO_HOST_NAME="127.0.0.1:8900"
   NUXT_PUBLIC_MEDIA_STREAM_ORIGIN="http://127.0.0.1:8900"
   NUXT_PUBLIC_MEDIA_STREAM_PATH="http://127.0.0.1:8900/media_stream-image"
   NUXT_PUBLIC_STATIC_ORIGIN="http://127.0.0.1:8900"
   NUXT_PUBLIC_BASE_URL="http://localhost:3100"
   NUXT_PUBLIC_I18N_BASE_URL="http://localhost:3100"
   NUXT_SITE_URL="http://localhost:3100"
   NUXT_CACHE_BASE="memory"
   NUXT_PUBLIC_MAPS_TILE_JSON_URL=""
   ```

2. Start the mock first, then the storefront from the copy's folder:

   ```bash
   PORT=3100 node --env-file=.env .output/server/index.mjs
   ```

   The original is made for Node 26. On **Node 24** every call to Django fails there with a 503 page, because the undici it
   brings along does not fit the `fetch` of Node 24. `node24-fetch.mjs` puts that right without a change to the original:

   ```bash
   PORT=3100 node --env-file=.env --import "file:///<path to this folder>/node24-fetch.mjs" .output/server/index.mjs
   ```

3. Open `http://localhost:3100`, `http://webside.localhost:3100` or `http://ekf.localhost:3100`.

The storefront keeps what it reads in a cache of its own (a store's details for five minutes), so after `/__reset` restart it
as well.

What to expect in the console of a signed-in page: one refusal of `ws://localhost/ws/notifications/`, because the original's
content security policy allows a store's socket over HTTPS only. When pages are opened quickly one after the other,
`/api/_evlog/ingest`, the original's own log of client events, also answers 429.

### Run notes: the migrated storefront next to the mock

The backend reads the original's variables under the same names, with or without `NUXT_`, so the block above works in
`backend/.env` too. Beside it:

- `APP_SECRET` (32 characters or more) and `SSR_SECRET`, as `backend/.env.example` describes them.
- `CACHE_BASE="memory"`, unless Redis is running.
- The three `http://localhost:3100` addresses become the port this storefront is opened on. The backend listens on 3000, so
  both storefronts and the mock can run at the same time.

Start the mock, then the backend from `backend/` (`python -m app`), then the Angular server or `ng serve` from `frontend/`.
The hosts are the same: `http://localhost:3000`, `http://webside.localhost:3000`, `http://ekf.localhost:3000`.

### Comparing two storefronts

- The mock's clock stands still and the storefront's does not: "18 days ago" and "open now" follow the real date. Take both
  pictures on the same day, or fix the browser's clock as well.
- Reset the mock before each run, and do the same steps in the same order: ids of carts and orders are counted up.

## Demo accounts and codes

The password of every account is `demo12345`.

| Email | Who |
|---|---|
| `demo@example.com` | A customer with orders 1001 to 1005, addresses, favourites, reviews, points, a gift card and notifications |
| `mfa@example.com` | Has a security key, an authenticator app and recovery codes. After the password the storefront asks for the key: choose the app instead, and type the code |
| `b2b@example.com` | A company with an approved profile, wholesale prices and order 1006 |
| `new@example.com` | Owns nothing (empty states), and is asked for the password again before a sensitive change |

| What | Value |
|---|---|
| Any code (email, sign-in, authenticator app) | `123456` |
| Recovery codes of `mfa@example.com` | `12345670` to `12345679` |
| Password reset link | `/account/password/reset/key/demo-key` |
| Coupons | `WELCOME10`, `FREESHIP` (from 25 €) |
| Gift cards | `GIFT-DEMO-0050` (32,50 € left), `GIFT-DEMO-0025`, `GIFT-DEMO-0000` (spent) |
| Links in emails | `/newsletter/confirm/demo-newsletter`, `/alerts/confirm/demo-alert`, `/email/unsubscribe/demo-unsubscribe` |
| Page builder | `/_builder?ticket=demo-staff` (may publish), `/_builder?ticket=demo-viewer` (may only look) |
| One of every section and element | `/all-sections`, `/all-elements`, as the editor adds them |

## What is mocked

- **Stores**: details, settings, legal identity, content pages, contact, feedback and form answers.
- **Catalogue**: 12 categories on two levels, 24 products in both languages (sold out, low stock, reduced, variants, price per
  unit), brands, attributes, pictures, reviews, price history, alerts and favourites. Filters, order, search and pages work.
- **Search and recommendations**, trending searches, four offers.
- **Blog**: categories, tags, authors, 8 posts, a series, a quiz, comments with replies, likes.
- **Cart and orders**: guest and user carts, claiming a guest's cart, coupons, the quote, delivery by courier, pickup points and
  lockers, five ways to pay, orders with tracking, cancelling, reordering, documents, withdrawal.
- **Payment**: a card payment opens a page of the mock's own with "Pay" and "Cancel", which returns as Stripe or Viva would.
- **Account**: details, addresses, notifications, subscriptions, email choices, data export, points, gift cards, company.
- **allauth** (`/_allauth/app/v1`): sign-in by password, code, passkey, second factor and social account; sign-up, email
  verification, password reset, reauthentication, sessions, email addresses, providers and authenticators.
- **Page builder**: published pages in both languages, drafts, versions, publishing, schedules, previews, share links, the media
  library, link search and the brand guide.
- **Media**: every `/media_stream-image/…`, `/media/…` and `/static/…` address answers a drawing in the size and format asked for.

## What is not

| Not there | What happens instead |
|---|---|
| Stripe's embedded form, for a gift card | It needs Stripe's script and a key. A purchase opens the mock's payment page |
| Real passkeys, authenticator codes, social sign-in | Any passkey is accepted, the code is `123456`, and Google is always the demo user |
| Email, SMS, web push, live notices over a websocket | Nothing is sent, and the socket's ticket opens nothing |
| The shopping chat and the builder's assistant | They need the agent gateway. The builder says that it has no assistant |
| Map tiles | `NUXT_PUBLIC_MAPS_TILE_JSON_URL` is empty and no map is drawn |
| Uploaded pictures | Name and size are kept; the picture shown is a drawing |
| Scheduled releases | Kept in the list and never carried out, since the clock stands still |
| View counts, stock reservations, account deletion | Accepted, with no effect |
| What only the admin or an agent calls (`/agent/…`, `/builder/releases`, `/builder/rollback`, …) | 404, `The mock has no …` |

## Where things are

```
mock_django/
  main.py       the app and /__reset
  state.py      everything it remembers, built anew by a reset
  context.py    who asks: store, language, user, cart, staff
  http.py       the API's conventions: camelCase, pages, errors
  media.py      the drawings
  data/         the seed data, as JSON
  domain/       what the store knows and does
  routers/      one module per area of the API
tests/          the contract and the behaviour
node24-fetch.mjs  lets the original run on Node 24
```
