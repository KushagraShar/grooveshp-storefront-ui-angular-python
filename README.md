# GrooveShop storefront: Angular and Python

**Online: <https://storefront-angular-python.vercel.app>**, with a copy of the demo store ([how it runs there](deploy/vercel/README.md)). Everyone shares its demo
accounts, so enter no real personal details.

The customer-facing storefront of GrooveShop, a multi-tenant shop platform. One application serves every store on the store's own
domain, with its own colours, languages, features and design.

This is a migration of
[grooveshop-storefront-ui-node-nuxt](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt) from Nuxt and Node to
**Angular 22** (frontend) and **FastAPI on Python 3.12** (backend).

- [doc/Migration.md](doc/Migration.md): what became what, how it was checked, what differs
- [doc/architecture.md](doc/architecture.md): how the parts work together
- [doc/AI-development-log.md](doc/AI-development-log.md): the AI tools, prompts and steps it was made with

> **Licence.** The original is under the [PolyForm Strict License 1.0.0](LICENSE.md), and so is this work, which is based on it. That
> licence allows noncommercial use, but neither distribution nor new works based on the software. Ask the original's author for
> permission before you publish, share or sell this.

## Start it

You need Node.js 24 or later and Python 3.12. Redis is optional in development.

```bash
# Backend
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements-dev.txt     # Linux, macOS: .venv/bin/pip
cp .env.example .env                                  # for an API of your own; fill in APP_SECRET and SSR_SECRET

# Frontend
cd ../frontend
npm ci
npm run build
```

The storefront holds no products itself. Every store, with its products, prices, texts and pictures, comes from the platform's Django
API, so one of these must run:

**The real platform, with the data of the live demo store** (needs Docker). Its author publishes the API, the picture service and the
content of [demo.grooveshop.space](https://demo.grooveshop.space); `docker/platform` runs them on this machine:

```bash
node docker/platform/start.mjs                        # http://demo.localhost:3000
```

This starts the storefront too. The first time takes about 20 minutes, since the API creates its database and fills the store; after
that it is up in a minute. Carts, sign-in, orders, search and e-mails work. The e-mails go nowhere but to http://localhost:8025.
The store's published demo account is `demo@grooveshop.space` with the password `GrooveDemo-2026`.
Paying by card, couriers and sign-in with Google need accounts of their own and stay off.

**The final build**: one image with everything in it and a copy of that demo store, ready for Vercel or any other host of containers.
With Docker running, and after `npm run build` in `frontend/`:

```bash
python deploy/vercel/assemble.py
docker build -t storefront-online deploy/vercel/site
docker run --rm -p 80:80 storefront-online            # http://localhost
```

[deploy/vercel/README.md](deploy/vercel/README.md) says how to publish it and what it leaves out.

**The stand-in for tests**: [tools/mock-django](tools/mock-django/README.md) starts at once and needs no Docker. Its products are made up.

**Your own API**: put its addresses into `backend/.env`.

For the last two, start the storefront's two servers yourself, each in its own terminal:

```bash
cd backend  && .venv/Scripts/python -m app            # http://localhost:3000
cd frontend && SSR_SECRET=… npm run serve:ssr         # draws the pages; the same secret as in backend/.env
```

`npm start` in `frontend/` serves the app without its render server and reloads as you edit. It asks the backend on port 3000 for data.

## Commands

| Where | Command | What it does |
|---|---|---|
| `frontend` | `npm run build` | Production build |
| | `npm run openapi-ts` | Types and Zod schemas from the API description |
| | `npm run typecheck` | Types, templates included |
| | `npm run lint` | ESLint, with the project's own rules |
| | `npm test` | Unit tests |
| `backend` | `.venv/Scripts/python -m pytest` | Tests |
| | `.venv/Scripts/ruff check .`, `.venv/Scripts/mypy app` | Style and types |
| | `.venv/Scripts/python scripts/generate_schemas.py` | Models from the API description in `openapi/` |
| | `.venv/Scripts/python scripts/compress_assets.py ../frontend/dist/storefront/browser` | Packs the built files; the Docker build does it itself |
| root | `docker compose -f docker/compose.yaml up --build` | Everything with Redis |

## Folders

| Folder | What is in it |
|---|---|
| `backend/` | FastAPI: the public server, its API routes, the page cache, SEO documents |
| `frontend/` | Angular: pages, components, the component library, the page editor, the render server |
| `docker/` | Images and a compose file; `platform/` runs the real API with the demo store |
| `deploy/vercel/` | The final build: one image with a copy of the demo store |
| `tools/` | The converter from Vue to Angular, a mock of the Django API, comparisons with the original |
| `doc/` | Documentation |
