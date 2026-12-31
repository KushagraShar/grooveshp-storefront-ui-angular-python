import acsCarrier from '@shared/shipping/providers/acs';
import boxnowCarrier from '@shared/shipping/providers/boxnow';
import type { ShippingCarrier } from './interfaces';

/**
 * Registry for {@link ShippingCarrier} adapters.
 *
 * **Mechanism**: explicit imports indexed by ``code``. To add a new
 * courier: create ``./providers/<code>.ts`` exporting a
 * ``ShippingCarrier`` default, then add two lines here (an import
 * and an array entry). Explicit imports need no bundler transform
 * such as ``import.meta.glob``.
 */

// One line per registered carrier. Adding ELTA / Speedex / Geniki:
// import their adapter above and append to this list.
const _ALL_CARRIERS: ShippingCarrier[] = [acsCarrier, boxnowCarrier];

const _registry: Map<string, ShippingCarrier> = new Map();
for (const carrier of _ALL_CARRIERS) {
  // A repeated code in this hand-written list is a programming error:
  // fail at load, where every test that imports the registry sees it,
  // rather than warn in production and silently keep the first.
  if (_registry.has(carrier.code)) {
    throw new Error(`Duplicate shipping carrier code '${carrier.code}'`);
  }
  _registry.set(carrier.code, carrier);
}

/** Look up a carrier by its ``ShippingProvider.code`` — returns
 *  ``null`` when no adapter is registered (e.g. a backend that
 *  exposes a provider this build doesn't know about yet). */
export function getCarrier(code: string | null | undefined): ShippingCarrier | null {
  if (!code) return null;
  return _registry.get(code) ?? null;
}

/** Every registered carrier, in the order ``_ALL_CARRIERS`` lists them. */
export function listCarriers(): ShippingCarrier[] {
  return [..._registry.values()];
}
