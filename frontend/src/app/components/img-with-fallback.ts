import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { hasProtocol, joinURL } from 'ufo';
import type { ImageModifiers, ImageProviderName } from '@core/image';
import { log } from '@core/log';
import { attrsOf } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { styleText } from '@ui/core/style-text';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { UiImage } from '@ui/image/image';
import type { PictureSource } from '@ui/image/image';
import { isSvgImage } from '@shared/utils/icon-type';
import { useMediaStreamBaseUrl } from '@app/composables/use-media-stream-image';
import { useTenantAssetSrc } from '@app/composables/use-tenant-asset-src';
import { isMediaStreamSrc } from '@app/utils/media-stream-src';

@Component({
  selector: 'app-img-with-fallback',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './img-with-fallback.html',
})
export class ImgWithFallback {
  readonly src = input<string>();
  readonly fallback = input<string, string | undefined>('/img/placeholder.png', {
    transform: orDefault<string>('/img/placeholder.png'),
  });
  readonly provider = input<ImageProviderName>();
  readonly width = input<string | number>();
  readonly height = input<string | number>();
  readonly sizes = input<string>();
  readonly densities = input<string>();
  readonly format = input<string>();
  readonly quality = input<string | number>();
  readonly fit = input<string>();
  readonly background = input<string>();
  readonly modifiers = input<Partial<ImageModifiers> & Record<string, unknown>>();
  readonly preload = input(false, { transform: booleanAttribute });
  /** Its other cuts, by the screen each is for (`<picture>`). */
  readonly sources = input<readonly PictureSource[]>();
  readonly pictureClass = input<string>();

  readonly errored = output<string | Event>();
  readonly loaded = output<Event>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly UiImage = UiImage;

  protected readonly hasError = signal(false);

  private readonly handleError = (error: string | Event) => {
    log.info('image', 'Image error');
    this.errored.emit(error);
    this.hasError.set(true);
  };

  private readonly handleLoad = (event: Event) => this.loaded.emit(event);

  // The raw (pre-provider-resolution) src, or the fallback without one.
  // Provider selection below reads THIS, not the
  // final (possibly tenant-absolutized) `imgSrc`, to avoid a circular
  // computed dependency. Same-origin absolute URLs are relativized FIRST
  // so they route through IPX (see useTenantAssetSrc) — including
  // `/media/...` paths, which then hit the mediaStream branch correctly.
  private readonly tenantAssetSrc = useTenantAssetSrc();

  private readonly rawSrc = computed(() => {
    const src = this.src();
    return src ? this.tenantAssetSrc.relativize(src) : this.fallback();
  });

  private readonly resolvedProvider = computed<ImageProviderName>(() => {
    if (!this.src()) {
      return 'ipx';
    }
    const provider = this.provider();
    if (provider) {
      return provider;
    }
    // Media/static-origin assets must resolve through the mediaStream provider,
    // which prepends the service origin — a bare ``none`` pass-through would
    // serve the relative path against the site origin and 404. This applies to
    // SVGs too, so it must come before the SVG bypass below. `media/{schema}/uploads/...`
    // is the tenant-scoped path produced by Django's ``image_to_media_path`` under
    // TenantFileSystemStorage.
    if (isMediaStreamSrc(this.rawSrc())) {
      return 'mediaStream';
    }
    // Local/public SVGs are served raw (never rasterized through IPX, which
    // destroys vector — or embedded-raster — quality).
    if (isSvgImage(this.rawSrc())) {
      return 'none';
    }
    return 'ipx';
  });

  // mediaStream-routed sources are absolutized against the tenant-aware base
  // URL (assetsDomain when the tenant has one, else the platform env
  // origin) BEFORE reaching `ui-image` — see useMediaStreamBaseUrl for why the
  // provider itself can't do this per-request.
  private readonly mediaStreamBaseUrl = useMediaStreamBaseUrl();

  private readonly imgSrc = computed(() => {
    if (this.resolvedProvider() === 'mediaStream' && !hasProtocol(this.rawSrc())) {
      return joinURL(this.mediaStreamBaseUrl(), this.rawSrc());
    }
    return this.rawSrc();
  });

  // Lock the intrinsic aspect ratio on the element when width & height props
  // are numeric so the layout reserves space before the image loads (avoids
  // CLS even if parent CSS overrides `width`/`height` to `auto`).
  private readonly aspectStyle = computed(() => {
    const w = Number(this.width());
    const h = Number(this.height());
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      return undefined;
    }
    return { aspectRatio: `${w} / ${h}` };
  });

  /** What the image and its replacement have in common: all that the caller gave. */
  private readonly sharedProps = computed(() => ({
    ...attrsOf(this.rootClass(), this.rootAttrs()),
    width: this.width(),
    height: this.height(),
    sizes: this.sizes(),
    densities: this.densities(),
    format: this.format(),
    quality: this.quality(),
    fit: this.fit(),
    background: this.background(),
    sources: this.sources(),
    pictureClass: this.pictureClass(),
    style: styleText([this.aspectStyle(), this.rootAttrs()?.['style']]),
  }));

  /**
   * A preloaded image is the page's LCP candidate — every caller preloads
   * exactly that — so the `<link rel="preload">` carries
   * `fetchpriority="high"` as well as the `<img>`. Without it Chrome
   * queues the hero's preload at Low priority.
   */
  protected readonly mainImageProps = computed(() => ({
    ...this.sharedProps(),
    modifiers: this.modifiers(),
    preload: this.preload() ? { fetchPriority: 'high' as const } : false,
    src: this.imgSrc(),
    provider: this.resolvedProvider(),
    onError: this.handleError,
    onLoad: this.handleLoad,
  }));

  protected readonly fallbackImageProps = computed(() => ({
    ...this.sharedProps(),
    modifiers: { fit: 'cover' },
    preload: this.preload(),
    src: this.fallback(),
    alt: this.rootAttrs()?.['alt'] || '',
    provider: 'ipx',
  }));
}
