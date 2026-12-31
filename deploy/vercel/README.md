# The online shop

The whole shop in one container for [Vercel's Container Runtime](https://vercel.com/docs/functions/runtimes/container)
(beta): the storefront's Python server, the Angular render server, and a small data service with a copy of the
platform's demo store. It needs no database and no other service. It runs at <https://storefront-angular-python.vercel.app>.

## Build and run it here

Needs Node 26, Python 3.12 and Docker.

```bash
cd frontend && npm ci && npm run build && cd ..
python deploy/vercel/assemble.py                         # writes deploy/vercel/site/
docker build -t storefront-online deploy/vercel/site
docker run --rm -p 80:80 storefront-online               # http://localhost
```

## Publish it

```bash
cd deploy/vercel/site
npx vercel login                                         # these three once
npx vercel link
openssl rand -hex 32 | npx vercel env add APP_SECRET production --sensitive

npx vercel deploy --prod --archive=tgz                   # again after every `assemble.py`
```

The last command prints the public address. The shop takes its own from `VERCEL_PROJECT_PRODUCTION_URL`; for a domain of
your own set `SITE_DOMAIN`. With `APP_SECRET` the copies of the shop trust each other's sessions.

Vercel runs as many copies of the container as it finds useful, which decides two things in `vercel.json`:

- Scripts, styles, maps and the photographs in every size that a page uses are plain files, which Vercel's network serves.
  A page asks for dozens at once, and each would otherwise start another copy.
- What visitors do is shared. `memory/`, a small function without a public address, keeps it in Vercel's runtime cache,
  and every copy reads it before a call that is about a visitor (`demo_store/memory.py`).

## What it holds

| | |
| --- | --- |
| `record.py` | Copies the demo store out of the platform that `docker/platform` runs: products, prices, offers, reviews, blog, pages, photographs, and what the two demo accounts see |
| `demo_store/` | Serves the copy as the platform's API does. It extends `tools/mock-django`, with the platform's own offers and prices |
| `serve.py` | Starts the three parts, and sends the photographs from the shop's own address |
| `memory/` | Keeps what visitors do, for all copies of the shop |
| `assemble.py`, `Dockerfile` | Make the folder that is uploaded, with its `vercel.json`, and the image |

Sign in with the accounts that the platform publishes: `demo@grooveshop.space` / `GrooveDemo-2026`, and for wholesale
prices `demo-wholesale@grooveshop.space` / `GrooveWholesale-2026`.

## What is different from the real platform

- **Nothing a visitor does is stored for good.** Carts, orders, new accounts and changes are kept for a week at most, and
  until the next deployment. On your own machine they are gone when the container stops.
- After about five minutes without visitors Vercel stops the containers. The next visit then takes a few seconds longer.
- Everyone shares the two demo accounts: enter no real names, addresses or phone numbers.
- No e-mail is sent, also where a page says so: there is no password reset and no sign-in by code. There is no sign-in with Google or a
  passkey, no payment by card (cash on delivery works), no chat, and no page editor.
- What a visitor writes (reviews, comments) is shown to nobody else.
- Search engines are asked not to list it.
