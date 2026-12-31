import { booleanAttribute, Component, computed, input, output, viewChild, ViewEncapsulation } from '@angular/core';
import type { ElementRef } from '@angular/core';
import type { GeoJSONSource, Map as MapLibreMap, Marker, Popup } from 'maplibre-gl';
import { useResizeObserver } from '@core/browser';
import { useI18n } from '@core/i18n';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { Locker } from '@shared/shipping/interfaces';
import { useMapLibre } from '@app/composables/use-map-libre';
import { boundsOf } from '@app/utils/basemap';
import type { LngLatBox } from '@app/utils/basemap';
import type { GeoPoint } from '@app/utils/locker-search';

const LOCKER_SOURCE = 'lockers';

// A source draws nothing and loads no data without a layer reading it;
// this one is invisible: the markers are HTML.
const LOCKER_ANCHOR_LAYER = 'lockers-anchor';

const CLUSTER_MAX_ZOOM = 14;

const CLUSTER_RADIUS = 60;

// A focus on a few lockers in one street must not zoom to the doorstep.
const FOCUS_MAX_ZOOM = 15;

const FIT_PADDING = 48;

type PlacedLocker = Locker & { lat: number; lng: number };

const PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>';

const MARKER_CLASS =
  'flex items-center justify-center rounded-full bg-primary text-(--ui-on-primary) ring-2 ring-(--ui-bg) shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

const HERE_CLASS = 'block size-4 rounded-full bg-secondary ring-4 ring-(--ui-secondary)/25 shadow-md';

/**
 * The locker picker's map: every locker of the carrier's catalogue on
 * the platform basemap (`useMapLibre`), clustered.
 *
 * The picker steers the camera: `focus` is the box to show (the
 * search's matches, or the shopper's area), and `null` the whole
 * catalogue. `here` is the point the picker measures from (the
 * shopper's position or a searched address), drawn as a dot. A focus that changes before the map can take it (its style still
 * loading, or hidden on the list tab with no size to fit) is applied as
 * soon as it can.
 *
 * Clusters and lockers are HTML `<button>` markers over a clustered
 * GeoJSON source (MapLibre's HTML-cluster pattern), so each one is in
 * the tab order with an accessible name. Enter on a cluster zooms into
 * it; Enter on a locker opens its popup with focus on "Choose", which
 * emits the locker by `key` (the lockers of one ACS area share an `id`).
 *
 * Drawn in the browser alone, and lazy: MapLibre needs a browser, and
 * the picker mounts this only on its map tab, so checkout pays for the
 * library only when a shopper opens the map.
 */
@Component({
  selector: 'app-checkout-smartpoint-map',
  imports: [UiButton, UiIcon, UiSkeleton],
  host: { 'data-host': '' },
  encapsulation: ViewEncapsulation.None,
  styleUrl: './smartpoint-map.css',
  templateUrl: './smartpoint-map.html',
})
export class CheckoutSmartpointMap {
  /** Bulk locker catalogue from ``carrier.fetchAll(country)``. */
  readonly lockers = input.required<Locker[]>();

  /** ``true`` while the parent is fetching the catalogue. */
  readonly loading = input(false, { transform: booleanAttribute });

  /** The box the camera shows; `null` frames the whole catalogue. */
  readonly focus = input<LngLatBox | null>();

  /** The point the lockers are nearest to (the shopper's position, or
   *  an address they searched for), drawn as a dot named `label`. */
  readonly here = input<(GeoPoint & { label: string }) | null>();

  readonly selected = output<Locker>();

  /** The shopper asked for the list instead of the map. */
  readonly showList = output<void>();

  private readonly containerRef = viewChild<ElementRef<HTMLElement>>('containerRef');
  private readonly container = computed(() => this.containerRef()?.nativeElement);
  protected readonly i18n = useI18n();

  protected readonly lockersWithCoords = computed(() =>
    this.lockers().filter((l): l is PlacedLocker => typeof l.lat === 'number' && typeof l.lng === 'number'),
  );

  private readonly lockersByKey = computed(() => new Map(this.lockersWithCoords().map((l) => [l.key, l])));
  private readonly bounds = computed(() => boundsOf(this.lockersWithCoords()));
  private readonly camera = computed(() => this.focus() ?? this.bounds());

  protected readonly mapLibre = useMapLibre(this.container, {
    mapOptions: () => ({
      bounds: this.camera() ?? undefined,
      fitBoundsOptions: { padding: FIT_PADDING, maxZoom: FOCUS_MAX_ZOOM },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    }),
    carry: [LOCKER_SOURCE],
    onLoad: (instance, maplibre) => {
      instance.touchZoomRotate.disableRotation();
      instance.addControl(new maplibre.NavigationControl({ showCompass: false }));
      instance.addSource(LOCKER_SOURCE, {
        type: 'geojson',
        data: this.lockerFeatures(),
        cluster: true,
        clusterRadius: CLUSTER_RADIUS,
        clusterMaxZoom: CLUSTER_MAX_ZOOM,
      });
      instance.addLayer({
        id: LOCKER_ANCHOR_LAYER,
        type: 'circle',
        source: LOCKER_SOURCE,
        paint: { 'circle-radius': 0, 'circle-opacity': 0 },
      });
      this.popup = new maplibre.Popup({
        className: 'locker-popup',
        offset: 20,
        maxWidth: '18rem',
        focusAfterOpen: true,
      });
      this.makeMarker = (element) => new maplibre.Marker({ element });
      this.drawHere();
      if (this.fitPending) this.fitCamera();
      instance.on('render', () => {
        if (instance.isSourceLoaded(LOCKER_SOURCE)) this.syncMarkers(instance);
      });
    },
  });

  /** Markers on screen, by `c<cluster id>` or `l<locker key>`. */
  private readonly markers = new Map<string, Marker>();
  private popup: Popup | null = null;
  private makeMarker: ((element: HTMLElement) => Marker) | null = null;
  private hereMarker: Marker | null = null;
  private fitPending = false;

  constructor() {
    watch(this.camera, () => this.fitCamera());
    watch(this.here, () => this.drawHere());
    useResizeObserver(this.container, ([entry]) => {
      if (!this.fitPending || !entry || entry.contentRect.width === 0 || entry.contentRect.height === 0) return;
      this.mapLibre.map()?.resize();
      this.fitCamera();
    });
    // A new catalogue (another country, a refresh) replaces the data, and
    // the markers rebuild from the new clusters; `camera` follows it.
    watch(this.lockersWithCoords, () => {
      const instance = this.mapLibre.map();
      if (!instance || this.mapLibre.state() !== 'ready') return;
      this.popup?.remove();
      this.clearMarkers();
      instance.getSource<GeoJSONSource>(LOCKER_SOURCE)?.setData(this.lockerFeatures());
    });
  }

  private lockerFeatures() {
    return {
      type: 'FeatureCollection' as const,
      features: this.lockersWithCoords().map((locker) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [locker.lng, locker.lat] },
        properties: { key: locker.key },
      })),
    };
  }

  private clusterButton(
    instance: MapLibreMap,
    clusterId: number,
    count: number,
    lngLat: [number, number],
  ): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `${MARKER_CLASS} size-10 text-sm font-semibold`;
    button.textContent = String(count);
    button.setAttribute('aria-label', this.i18n.t('shipping.locker_picker.cluster_aria_label', { count }));
    button.addEventListener('click', (event) => {
      // The map would read this click as a click on the map itself.
      event.stopPropagation();
      const source = instance.getSource<GeoJSONSource>(LOCKER_SOURCE);
      source
        ?.getClusterExpansionZoom(clusterId)
        .then((zoom) => {
          instance.easeTo({ center: lngLat, zoom });
          // The cluster's button is gone once the map zooms in; the canvas
          // keeps keyboard focus, where arrows pan and Tab reaches the
          // lockers it split into.
          instance.once('moveend', () => instance.getCanvas().focus());
        })
        .catch((error: unknown) => {
          log.warn({ tag: 'maps', message: 'cluster expansion failed', error });
        });
    });
    return button;
  }

  private lockerButton(instance: MapLibreMap, locker: PlacedLocker): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `${MARKER_CLASS} size-8`;
    button.innerHTML = PIN_SVG;
    button.setAttribute('aria-label', `${locker.name}, ${locker.addressLine1}, ${locker.postalCode} ${locker.city}`);
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.openPopup(instance, locker);
    });
    return button;
  }

  private openPopup(instance: MapLibreMap, locker: PlacedLocker): void {
    if (!this.popup) return;
    const content = document.createElement('div');
    content.className = 'flex flex-col gap-0.5 text-sm';
    const line = (text: string, className: string) => {
      const element = document.createElement('span');
      element.className = className;
      element.textContent = text;
      content.append(element);
    };
    line(locker.name, 'font-semibold text-highlighted');
    line(locker.addressLine1, 'text-toned');
    line(`${locker.postalCode} ${locker.city}`, 'text-xs text-toned');
    if (locker.workingHours) line(locker.workingHours, 'mt-1 text-xs text-muted');
    if (locker.limitedAvailability)
      line(this.i18n.t('shipping.locker_picker.limited_availability'), 'mt-1 text-xs font-medium text-warning');
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.className =
      'mt-2 w-full cursor-pointer rounded-md bg-primary px-3 py-2 text-sm font-semibold text-(--ui-on-primary) hover:bg-(--ui-primary-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
    choose.textContent = this.i18n.t('shipping.locker_picker.choose', { carrier: '' }).trim();
    // By key: the lockers of one ACS area share their `id`.
    choose.addEventListener('click', () => {
      const picked = this.lockersByKey().get(locker.key);
      if (picked) this.selected.emit(picked);
    });
    content.append(choose);
    this.popup.setLngLat([locker.lng, locker.lat]).setDOMContent(content).addTo(instance);
  }

  private syncMarkers(instance: MapLibreMap): void {
    if (!this.makeMarker) return;
    const seen = new Set<string>();
    for (const feature of instance.querySourceFeatures(LOCKER_SOURCE)) {
      if (feature.geometry.type !== 'Point') continue;
      const [lng, lat] = feature.geometry.coordinates;
      if (typeof lng !== 'number' || typeof lat !== 'number') continue;
      const properties = feature.properties;
      let id: string;
      let build: () => HTMLElement;
      if (properties.cluster) {
        const clusterId = Number(properties.cluster_id);
        const count = Number(properties.point_count);
        id = `c${clusterId}`;
        build = () => this.clusterButton(instance, clusterId, count, [lng, lat]);
      } else {
        const locker = this.lockersByKey().get(String(properties.key));
        if (!locker) continue;
        id = `l${locker.key}`;
        build = () => this.lockerButton(instance, locker);
      }
      // A feature can sit in two tiles at once; one marker each.
      if (seen.has(id)) continue;
      seen.add(id);
      if (this.markers.has(id)) continue;
      this.markers.set(id, this.makeMarker(build()).setLngLat([lng, lat]).addTo(instance));
    }
    for (const [id, marker] of this.markers) {
      if (seen.has(id)) continue;
      marker.remove();
      this.markers.delete(id);
    }
  }

  // The shopper's dot: no button, nothing to choose, so out of the tab
  // order, but named for a screen reader that reads the map's markers.
  private drawHere(): void {
    const instance = this.mapLibre.map();
    this.hereMarker?.remove();
    this.hereMarker = null;
    if (!instance || !this.makeMarker || !this.here()) return;
    const dot = document.createElement('span');
    dot.className = HERE_CLASS;
    dot.setAttribute('role', 'img');
    dot.setAttribute('aria-label', this.here()!.label);
    this.hereMarker = this.makeMarker(dot).setLngLat([this.here()!.lng, this.here()!.lat]).addTo(instance);
  }

  // A camera the map cannot take yet (its style still loading, or hidden
  // on the list tab with no size to fit) is taken when it can.
  private fitCamera(): void {
    const instance = this.mapLibre.map();
    if (!this.camera()) return;
    if (!instance || this.mapLibre.state() !== 'ready') {
      this.fitPending = true;
      return;
    }
    const canvas = instance.getContainer();
    if (canvas.clientWidth === 0 || canvas.clientHeight === 0) {
      this.fitPending = true;
      return;
    }
    this.fitPending = false;
    instance.fitBounds(this.camera()!, { padding: FIT_PADDING, maxZoom: FOCUS_MAX_ZOOM });
  }

  private clearMarkers(): void {
    for (const marker of this.markers.values()) marker.remove();
    this.markers.clear();
  }
}
