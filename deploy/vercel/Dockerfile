# The online shop, all of it in one image. `assemble.py` puts this file and what it copies into one folder, which is the
# build context.
ARG NODE_VERSION=26.15.1
ARG PYTHON_VERSION=3.12

# --- What the render server loads at run time: `jsdom`, which reads files of its own and is not bundled ---
FROM node:${NODE_VERSION}-trixie-slim AS node

WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --omit=dev

# --- The Python packages, and the build's files compressed once ---
FROM python:${PYTHON_VERSION}-slim-trixie AS prepare

WORKDIR /app
COPY backend/requirements.txt ./
RUN python -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir -r requirements.txt
COPY backend/scripts/compress_assets.py ./
COPY files ./browser
RUN /opt/venv/bin/python compress_assets.py browser

FROM python:${PYTHON_VERSION}-slim-trixie

ENV PATH="/opt/venv/bin:$PATH" PYTHONUNBUFFERED=1 PYTHONPATH=/app:/app/backend NODE_ENV=production \
    NODE_COMPILE_CACHE=/tmp/node-cache FRONTEND_DIST=/app/frontend \
    PICTURES=/app/frontend/browser/media_stream-image PORT=80
RUN apt-get update && apt-get install --yes --no-install-recommends libstdc++6 libatomic1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /app/node_modules ./frontend/node_modules
COPY --from=prepare /opt/venv /opt/venv
COPY --from=prepare /app/browser ./frontend/browser
COPY frontend/server ./frontend/server
COPY backend/app ./backend/app
COPY backend/openapi ./backend/openapi
COPY mock_django ./mock_django
COPY demo_store ./demo_store
COPY serve.py LICENSE.md ./
# Compiled here, not again at every start of a container.
RUN python -m compileall -q /app /opt/venv

EXPOSE 80
CMD ["python", "serve.py"]
