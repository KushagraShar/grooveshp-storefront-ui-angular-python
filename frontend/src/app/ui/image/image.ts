import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, runInInjectionContext, viewChild,
} from '@angular/core';
import { useHead } from '@core/head';
import { parseSize, useImage } from '@core/image';
import type { ImageModifiers, ImageProviderName } from '@core/image';
import { isServer } from '@core/platform';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { cx } from '../core/tv';
import type { ClassValue } from '../core/tv';

/** On a picture that came with the server's HTML, until the page is live. */
const FROM_SERVER = 'data-server-rendered';

/** Another cut of a picture, for the screens that `media` names. */
export interface PictureSource {
  readonly media: string;
  readonly srcset: string;
  readonly sizes?: string;
  readonly width?: number;
  readonly height?: number;
}

/** An `<img>` whose file is asked for as large as it is drawn, for each width of the screen and kind of display. */
@Component({
  selector: 'ui-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  // `src` comes last: a browser given it before the rest fetches a file it will not use.
  // The `<picture>` is drawn here since a browser reads the sources beside its `<img>`, with no element between.
  template: `
    @if (sources(); as sources) {
      <picture [class]="pictureClass()">
        @for (source of sources; track source.media) {
          <source
            [attr.media]="source.media"
            [attr.srcset]="source.srcset"
            [attr.sizes]="source.sizes"
            [attr.width]="source.width"
            [attr.height]="source.height"
          />
        }
        <ng-container [ngTemplateOutlet]="picture" />
      </picture>
    }
    @else {
      <ng-container [ngTemplateOutlet]="picture" />
    }
    <ng-template #picture>
      <img
        #image
        data-nuxt-img=""
        [attr.alt]="alt()"
        [attr.loading]="loading()"
        [attr.decoding]="decoding()"
        [attr.fetchpriority]="fetchpriority()"
        [attr.width]="attrs().width"
        [attr.height]="attrs().height"
        [attr.crossorigin]="attrs().crossorigin"
        [attr.nonce]="nonce()"
        [attr.sizes]="set().sizes"
        [attr.srcset]="set().srcset"
        [class]="classes()"
        [uiAttrs]="rest()"
        [attr.src]="address()"
      />
    </ng-template>
  `,
})
export class UiImage {
  private readonly images = useImage();

  readonly src = input<string>();
  readonly alt = input<string>();
  readonly loading = input<'lazy' | 'eager'>();
  readonly decoding = input<'sync' | 'async' | 'auto'>();
  readonly fetchpriority = input<'high' | 'low' | 'auto'>();
  readonly provider = input<ImageProviderName>();
  readonly width = input<string | number>();
  readonly height = input<string | number>();
  /** How wide it is drawn on each screen: `"100vw md:50vw lg:400px"`. */
  readonly sizes = input<string | Readonly<Record<string, string | number>>>();
  /** The kinds of display it is made for: `"x1 x2"`. */
  readonly densities = input<string>();
  readonly format = input<string>();
  readonly quality = input<string | number>();
  readonly fit = input<string>();
  readonly background = input<string>();
  readonly modifiers = input<ImageModifiers>();
  /** Has the browser fetch it as the page's head arrives. For the picture a page is judged by. */
  readonly preload = input<boolean | { fetchPriority?: 'auto' | 'high' | 'low' }>();
  readonly crossorigin = input<string | boolean>();
  readonly nonce = input<string>();
  /** Its other cuts: with them, even none of them, the `<img>` stands in a `<picture>`. */
  readonly sources = input<readonly PictureSource[]>();
  readonly pictureClass = input<ClassValue>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly loaded = output<Event>();
  readonly errored = output<Event>();

  private readonly image = viewChild.required<ElementRef<HTMLImageElement>>('image');
  /** The `<img>` itself. */
  readonly element = computed(() => this.image().nativeElement);

  private readonly asked = computed((): ImageModifiers => ({
    ...this.modifiers(),
    width: this.width(),
    height: this.height(),
    format: this.format(),
    quality: this.quality() || undefined,
    background: this.background(),
    fit: this.fit(),
  }));
  protected readonly set = computed(() => this.images.getSizes(this.src() ?? '', {
    provider: this.provider(), sizes: this.sizes(), densities: this.densities(), modifiers: this.asked(),
  }));
  protected readonly address = computed(() =>
    (this.sizes() ? this.set().src : this.images(this.src() ?? '', this.asked(), { provider: this.provider() })) || undefined);

  protected readonly attrs = computed(() => {
    const crossorigin = this.crossorigin();
    return {
      width: parseSize(this.width()),
      height: parseSize(this.height()),
      crossorigin: crossorigin === true ? 'anonymous' : crossorigin || undefined,
    };
  });
  protected readonly classes = computed(() => cx(this.rootClass()));
  protected readonly rest = computed(() => (isServer ? { [FROM_SERVER]: '', ...this.rootAttrs() } : this.rootAttrs()));

  constructor() {
    if (isServer) this.preloadFromHead();
    // A picture taken off the page may still arrive.
    const life = new AbortController();
    inject(DestroyRef).onDestroy(() => life.abort());
    // Not in the template: Angular replays an event of a part that is not live yet, and makes it live for that.
    afterNextRender(() => {
      const image = this.element();
      image.addEventListener('load', event => this.loaded.emit(event), { signal: life.signal });
      image.addEventListener('error', event => this.errored.emit(event), { signal: life.signal });
      // A picture of the server's HTML arrives, or fails, before anything listens.
      if (!image.hasAttribute(FROM_SERVER)) return;
      image.removeAttribute(FROM_SERVER);
      if (!image.complete || !image.getAttribute('src')) return;
      if (image.naturalWidth === 0) this.errored.emit(new Event('error'));
      else this.loaded.emit(new Event('load'));
    });
  }

  private preloadFromHead(): void {
    const injector = inject(Injector);
    effect(() => {
      const preload = this.preload();
      if (!preload) return;
      const { sizes, srcset, src } = this.set();
      const isResponsive = srcset.includes('x, ') || !!sizes;
      const fetchpriority = typeof preload === 'object' ? preload.fetchPriority : undefined;
      runInInjectionContext(injector, () => useHead({
        link: [{
          rel: 'preload',
          as: 'image',
          nonce: this.nonce(),
          crossorigin: this.attrs().crossorigin as 'anonymous' | undefined,
          href: isResponsive ? src : this.address(),
          ...(sizes && { imagesizes: sizes }),
          ...(isResponsive && { imagesrcset: srcset }),
          ...(fetchpriority && { fetchpriority }),
        }],
      }));
    });
  }
}
