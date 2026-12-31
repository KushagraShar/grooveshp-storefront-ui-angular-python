# Two images of one build, so the pages, the scripts they name and the server that caches them always belong together:
#
#   docker build -f docker/Dockerfile --target backend  -t storefront-backend .
#   docker build -f docker/Dockerfile --target frontend -t storefront-frontend .
#
# The build context is the project's root.
ARG NODE_VERSION=26.15.1
ARG PYTHON_VERSION=3.12

# --- The Angular build ---
FROM node:${NODE_VERSION}-alpine AS build

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
ENV NODE_ENV=production NODE_OPTIONS="--max-old-space-size=8192"
RUN npm run build

# --- What the Angular server loads at run time: `jsdom` (it cleans the stores' HTML) reads files of its own and is not bundled ---
FROM node:${NODE_VERSION}-alpine AS frontend-modules

WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --omit=dev

# --- The Python packages, and the build's files compressed once ---
FROM python:${PYTHON_VERSION}-slim AS prepare

WORKDIR /app
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/scripts/compress_assets.py ./
COPY --from=build /app/frontend/dist/storefront/browser ./browser
RUN python compress_assets.py browser

# --- The gateway: every request comes here first ---
FROM python:${PYTHON_VERSION}-slim AS backend

ENV PATH="/opt/venv/bin:$PATH" PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    FRONTEND_DIST=/app/frontend/dist/storefront
WORKDIR /app/backend
RUN useradd --system --no-create-home storefront
COPY --from=prepare /opt/venv /opt/venv
COPY backend/app ./app
COPY backend/openapi ./openapi
COPY --from=prepare /app/browser /app/frontend/dist/storefront/browser

USER storefront
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:3000/_health', timeout=4)"]
CMD ["python", "-m", "app"]

# --- The Angular server: only the gateway talks to it ---
FROM node:${NODE_VERSION}-alpine AS frontend

# By default it listens to its own machine alone, which in a container is nobody.
ENV NODE_ENV=production SSR_HOST=0.0.0.0 SSR_PORT=4000
WORKDIR /app
COPY --from=frontend-modules --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/frontend/dist/storefront ./

USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
    CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:4000/_health"]
CMD ["node", "server/server.mjs"]
