"""What the demo store has switched on, for `manage.py shell`. Run before and after `seed_demo_store`."""

from django_tenants.utils import schema_context
from extra_settings.models import Setting
from tenant.models import Tenant, TenantDomain
from tenant.provisioning import seed_tenant_defaults

HOST = "demo.localhost"
STOREFRONT = f"http://{HOST}:3000"

store = Tenant.objects.get(schema_name="demo")
store.is_demo = True
store.vertical = "electronics"
for feature in ("loyalty", "blog", "promotions", "gift_cards", "b2b", "recommendations"):
    setattr(store, f"{feature}_enabled", True)
# The seeding takes the store's own domain for an https address, which this machine has not.
for field in ("favicon_url", "logo_light_url", "logo_dark_url"):
    setattr(store, field, (getattr(store, field) or "").replace(f"https://{HOST}", STOREFRONT))
store.save()

# `localhost` so that http://localhost:3000 shows the store too, `django` for the picture service, which fetches its originals there.
# `save()` refuses a host of one part, since no real shop has one.
for host in ("localhost", "django"):
    if not TenantDomain.objects.filter(domain=host).exists():
        TenantDomain.objects.bulk_create([TenantDomain(domain=host, tenant=store, is_primary=False)])

# Browsers open the live notifications at the store's `api.` host, which the storefront reads from the first such row:
# here with the port. Django itself finds the store by the second, without one.
API_HOST = f"api.{HOST}"
if not TenantDomain.objects.filter(domain=f"{API_HOST}:8000").exists():
    TenantDomain.objects.filter(domain=API_HOST).delete()
    TenantDomain.objects.bulk_create(
        [TenantDomain(domain=name, tenant=store, is_primary=False) for name in (f"{API_HOST}:8000", API_HOST)]
    )

# What `tenant_create` left out, should the storefront not have answered then.
failed = seed_tenant_defaults(store)

# A feature has two switches: the plan's, above, and the store's own.
SWITCHES = {
    "LOYALTY_ENABLED": True,
    "PROMOTIONS_ENABLED": True,
    "GIFT_CARDS_ENABLED": True,
    "B2B_WHOLESALE_ENABLED": True,
    "PRODUCT_SUGGESTIONS_ENABLED": True,
    # Its service is not among those of `compose.yaml`.
    "CHAT_WIDGET_ENABLED": False,
}
with schema_context("demo"):
    for setting in Setting.objects.filter(name__in=SWITCHES):
        setting.value = SWITCHES[setting.name]
        setting.save()
print("The store's features are on. Defaults that failed:", failed or "none")
