import { Component, computed, input, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useI18n } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { UiIcon } from '@ui/icon/icon';
import { useMapLibre } from '@app/composables/use-map-libre';

/**
 * The store's own pin on the platform basemap (`useMapLibre`).
 *
 * The `location_map` band draws it from the store's own location
 * (`STORE_GEO_LAT`/`STORE_GEO_LNG`, `useStoreLocation`), the one its
 * structured data reports too, so there is nothing to configure per
 * store: the tiles come from the platform maps host and the glyphs from
 * the store's own host.
 *
 * Client-only: MapLibre needs a browser, and the band
 * mounts this only once the visitor asks for the map, so a page with the
 * band pays for the library only then. Cooperative gestures: a map in a
 * scrolling page must not swallow the wheel or a one-finger swipe — the
 * visitor is scrolling past it, not exploring it.
 */
@Component({
  selector: 'app-page-section-location-canvas',
  imports: [UiIcon],
  host: { 'data-host': '' },
  templateUrl: './location-canvas.html',
})
export class PageSectionLocationCanvas {
  readonly lat = input.required<number>();
  readonly lng = input.required<number>();

  /** Shown beside the pin, when the section has one. */
  readonly address = input<string>();

  private readonly containerRef = viewChild<ElementRef<HTMLElement>>('containerRef');
  private readonly container = computed(() => this.containerRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const { t } = useI18n();
    const { state } = useMapLibre(this.container, {
      mapOptions: () => ({
        center: [this.lng(), this.lat()],
        zoom: 15,
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      }),
      onLoad: (instance, maplibre) => {
        instance.touchZoomRotate.disableRotation();
        instance.addControl(new maplibre.NavigationControl({ showCompass: false }));
        const pin = document.createElement('div');
        pin.className = 'flex flex-col items-center gap-1';
        if (this.address()) {
          const label = document.createElement('span');
          label.className =
            'max-w-56 rounded-md bg-default px-2 py-1 text-center text-xs font-medium text-highlighted shadow-md';
          label.textContent = this.address()!;
          pin.append(label);
        }
        const dot = document.createElement('span');
        dot.className = 'size-5 rounded-full bg-secondary ring-3 ring-(--ui-bg) shadow-md';
        dot.setAttribute('aria-hidden', 'true');
        pin.append(dot);
        new maplibre.Marker({ element: pin, anchor: 'bottom' }).setLngLat([this.lng(), this.lat()]).addTo(instance);
      },
    });
    return { t, state };
  });
}
