import { Component, computed, input, signal } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { useRuntimeConfig } from '@core/runtime-config';
import { trustedUrl } from '@core/trusted-html';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreLocation } from '@app/composables/use-store-location';
import { useTenantStore } from '@app/stores/tenant';
import { mapLinks } from '@app/utils/map-links';
import { PageSectionBand } from './band';
import { PageSectionLocationCanvas } from './location-canvas';
import { MESSAGES } from './location-map.i18n';

/**
 * Where the shop is.
 *
 * Two ways to draw it, in order of preference for the operator:
 *
 * - the store's own location (`STORE_GEO_LAT`/`STORE_GEO_LNG`,
 *   `useStoreLocation`), on the platform basemap (`LocationCanvas`).
 *   Nothing to configure per store: the maps host is in every tenant's
 *   `connect-src`. Coordinates of the band's own would drift from the
 *   location the store's structured data reports.
 * - `embed_url`, for a store that wants a specific provider's map.
 *   Only https embeds survive the props schema, and the tenant must
 *   also carry the embed origin (e.g. `https://www.google.com`) in
 *   `allowed_csp_sources` or the browser blocks the frame — the backend's
 *   CSP middleware (`middleware/csp.py`) extends `frame-src` from that field.
 *
 * With neither, the band is one line of address, so it does not render
 * at all unless the operator asked for the address on its own. The
 * canvas also needs the platform maps host
 * (`runtimeConfig.public.mapsTileJsonUrl`); without one the canvas is
 * treated the same as a store with no location: falls through to the
 * address line, or renders nothing.
 *
 * The canvas loads when the visitor asks for it, not on arrival: the map
 * library is the heaviest thing the band could download, and a canvas
 * gives a contrast checker nothing to read the text above it against.
 *
 * Beside the address, the place opens in Google Maps or Apple Maps
 * (`mapLinks`): the visitor's own app is where the directions are.
 */
@Component({
  selector: 'app-page-section-location-map',
  imports: [PageSectionBand, PageSectionLocationCanvas, UiButton, UiIcon, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './location-map.html',
})
export class PageSectionLocationMap {
  /** The operator's section title, from the section row itself. */
  readonly title = input<string>();

  readonly embedUrl = input<string>();
  readonly address = input<string>();
  readonly surface = input<'default' | 'muted'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedUrl = trustedUrl;

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/PageSection/LocationMap', MESSAGES);
  protected readonly mark = useBuilderMark();
  private readonly runtimeConfig = useRuntimeConfig();
  private readonly tenantStore = useTenantStore();
  protected readonly location = useStoreLocation();
  protected readonly mapRequested = signal(false);

  protected readonly links = computed(() =>
    mapLinks({
      lat: this.location()?.lat,
      lng: this.location()?.lng,
      address: this.address(),
      name: this.tenantStore.storeName() || undefined,
    }),
  );

  protected readonly showEmbed = computed(() => Boolean(this.embedUrl()));

  protected readonly showCanvas = computed(
    () => !this.showEmbed() && this.location() !== undefined && Boolean(this.runtimeConfig.public.mapsTileJsonUrl),
  );
}
