#!/bin/sh
# Runs in the platform's own image: brings the database up to date and, on the first start, creates and fills the demo store.
# Every step can be repeated, so a start that was interrupted goes on where it was.
set -e
python=.venv/bin/python
ready=mediafiles/.demo-store-ready

run() { echo "== $1"; $python manage.py "$@"; }
settings() { $python manage.py shell -c "$(cat /platform/demo_store.py)"; }
missing() { ! $python manage.py shell -c 'import sys; from tenant.models import Tenant; sys.exit(not Tenant.objects.filter(schema_name="demo").exists())'; }

run migrate --noinput
if [ -e "$ready" ]; then
  echo 'The demo store is there already.'
  exit 0
fi

run bootstrap_platform --domain platform.localhost
if missing; then
  run tenant_create --name 'GrooveShop Demo' --slug demo --schema demo --domain demo.localhost \
    --owner-email owner@example.com --plan enterprise
fi
settings
run seed_demo_store --schema demo
settings
run meilisearch_sync_all_indexes --tenant demo
touch "$ready"
echo 'The demo store is ready.'
