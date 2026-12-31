import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, contentChildren, inject, input, output,
  signal, untracked, viewChild,
} from '@angular/core';
import { useAppConfig } from '@core/app-config';
import EmblaCarousel from 'embla-carousel';
import type { EmblaCarouselType, EmblaOptionsType, EmblaPluginType } from 'embla-carousel';
import { UiButton } from '../button/button';
import type { ButtonOptions } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { useLocale } from '../core/locale';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/carousel';
import { loadEmblaPlugins } from './embla-plugins';
import type { CarouselPlugins } from './embla-plugins';

/** Classes a slide may ask for itself. */
export interface CarouselItem {
  class?: ClassValue;
  ui?: { item?: ClassValue };
}

/**
 * Slides side by side, scrolled by a swipe, the arrow keys, arrows, dots or by itself. The slide is a template:
 *
 * ```html
 * <ui-carousel [items]="posts()" arrows>
 *   <ng-template uiSlot="default" let-item="item" let-index="index">…</ng-template>
 * </ui-carousel>
 * ```
 */
@Component({
  selector: 'ui-carousel',
  exportAs: 'uiCarousel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './carousel.html',
})
export class UiCarousel {
  private readonly icons = useAppConfig().ui.icons;
  protected readonly locale = useLocale();
  protected readonly Button = UiButton;

  readonly as = input<ElementTag>();
  readonly items = input<readonly unknown[]>();
  readonly arrows = input<boolean | undefined>(false);
  readonly dots = input<boolean | undefined>(false);
  /** Props of the button that goes back, and of the one that goes on. */
  readonly prev = input<ButtonOptions>();
  readonly next = input<ButtonOptions>();
  readonly prevIcon = input<string>();
  readonly nextIcon = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });

  readonly autoplay = input<CarouselPlugins['autoplay']>();
  readonly autoScroll = input<CarouselPlugins['autoScroll']>();
  readonly autoHeight = input<CarouselPlugins['autoHeight']>();
  readonly classNames = input<CarouselPlugins['classNames']>();
  readonly fade = input<CarouselPlugins['fade']>();
  readonly wheelGestures = input<CarouselPlugins['wheelGestures']>();

  // The options of Embla itself, which has a default for each.
  readonly align = input<EmblaOptionsType['align']>();
  readonly containScroll = input<EmblaOptionsType['containScroll']>();
  readonly slidesToScroll = input<EmblaOptionsType['slidesToScroll']>();
  readonly dragFree = input<boolean>();
  readonly dragThreshold = input<number>();
  readonly inViewThreshold = input<EmblaOptionsType['inViewThreshold']>();
  readonly loop = input<boolean>();
  readonly skipSnaps = input<boolean>();
  readonly duration = input<number>();
  readonly startIndex = input<number>();
  readonly watchDrag = input<EmblaOptionsType['watchDrag']>();
  readonly watchResize = input<EmblaOptionsType['watchResize']>();
  readonly watchSlides = input<EmblaOptionsType['watchSlides']>();
  readonly watchFocus = input<EmblaOptionsType['watchFocus']>();
  readonly active = input<boolean>();
  readonly breakpoints = input<EmblaOptionsType['breakpoints']>();

  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** The place of the slide it came to rest at, the first time as soon as it is ready. */
  readonly selected = output<number>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly api = signal<EmblaCarouselType | undefined>(undefined);
  /** The element that shows the slides, and the Embla carousel on it once the page is live. */
  readonly emblaRef = computed(() => this.viewport().nativeElement);
  readonly emblaApi = this.api.asReadonly();

  protected readonly canScrollPrev = signal(false);
  protected readonly canScrollNext = signal(false);
  protected readonly selectedIndex = signal(0);
  protected readonly scrollSnaps = signal<readonly number[]>([]);

  protected readonly styles = componentTheme('carousel', theme, () => ({ orientation: this.orientation() }));
  protected readonly attrs = computed(() => ({
    'role': 'region',
    'aria-roledescription': this.locale.t('carousel.roledescription'),
    'data-orientation': this.orientation(),
    'tabindex': 0,
    'data-slot': 'root',
    ...this.rootAttrs(),
  }));
  protected readonly previousArrow = computed(() => this.prevIcon() || this.icons[this.locale.dir() === 'rtl' ? 'arrowRight' : 'arrowLeft']);
  protected readonly nextArrow = computed(() => this.nextIcon() || this.icons[this.locale.dir() === 'rtl' ? 'arrowLeft' : 'arrowRight']);

  private readonly options = computed<EmblaOptionsType>(() => ({
    ...given({
      align: this.align(),
      containScroll: this.containScroll(),
      slidesToScroll: this.slidesToScroll(),
      dragFree: this.dragFree(),
      dragThreshold: this.dragThreshold(),
      inViewThreshold: this.inViewThreshold(),
      loop: this.loop(),
      skipSnaps: this.skipSnaps(),
      duration: this.duration(),
      startIndex: this.startIndex(),
      watchDrag: this.watchDrag(),
      watchResize: this.watchResize(),
      watchSlides: this.watchSlides(),
      watchFocus: this.watchFocus(),
      active: this.active(),
      breakpoints: this.breakpoints(),
    }),
    axis: this.orientation() === 'horizontal' ? 'x' : 'y',
    direction: this.locale.dir(),
  }));
  private readonly plugins = signal<EmblaPluginType[]>([]);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const embla = EmblaCarousel(this.emblaRef(), this.options(), this.plugins());
      embla.on('init', this.onReady).on('reInit', this.onReady).on('select', this.onSelect);
      this.api.set(embla);
      destroyRef.onDestroy(() => embla.destroy());
    });
    afterRenderEffect((onCleanup) => {
      const wanted: CarouselPlugins = {
        autoplay: this.autoplay(), autoScroll: this.autoScroll(), autoHeight: this.autoHeight(), classNames: this.classNames(), fade: this.fade(),
        wheelGestures: this.wheelGestures(),
      };
      let outdated = false;
      onCleanup(() => { outdated = true; });
      if (!Object.values(wanted).some(Boolean) && !untracked(this.plugins).length) return;
      void loadEmblaPlugins(wanted).then((plugins) => {
        if (!outdated) this.plugins.set(plugins);
      });
    });

    let started: { options: EmblaOptionsType; plugins: EmblaPluginType[] } | undefined;
    afterRenderEffect(() => {
      const now = { options: this.options(), plugins: this.plugins() };
      const embla = this.api();
      if (!embla) return;
      if (started && (started.options !== now.options || started.plugins !== now.plugins)) embla.reInit(now.options, now.plugins);
      started = now;
    });
  }

  private readonly onSelect = (embla: EmblaCarouselType): void => {
    this.canScrollNext.set(embla.canScrollNext());
    this.canScrollPrev.set(embla.canScrollPrev());
    this.selectedIndex.set(embla.selectedScrollSnap());
    this.selected.emit(embla.selectedScrollSnap());
  };

  private readonly onReady = (embla: EmblaCarouselType): void => {
    this.scrollSnaps.set(embla.scrollSnapList());
    this.onSelect(embla);
  };

  protected readonly scrollPrev = (): void => {
    this.api()?.scrollPrev();
    this.stopMoving();
  };

  protected readonly scrollNext = (): void => {
    this.api()?.scrollNext();
    this.stopMoving();
  };

  protected onKeyDown(event: KeyboardEvent): void {
    const [previous, next] = this.orientation() === 'vertical'
      ? ['ArrowUp', 'ArrowDown']
      : this.locale.dir() === 'ltr' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    if (event.key !== previous && event.key !== next) return;
    event.preventDefault();
    if (event.key === previous) this.scrollPrev();
    else this.scrollNext();
  }

  protected itemClass(item: unknown): ClassValue {
    if (typeof item !== 'object' || item === null) return undefined;
    const { ui, class: own } = item as CarouselItem;
    return [ui?.item, own];
  }

  /** A carousel that moves by itself stops for whoever takes over, unless told not to. */
  private stopMoving(): void {
    const plugins = this.api()?.plugins();
    if (stopsOnInteraction(this.autoplay())) plugins?.autoplay?.stop();
    if (stopsOnInteraction(this.autoScroll())) plugins?.autoScroll?.stop();
  }
}

const stopsOnInteraction = (options: boolean | { stopOnInteraction?: boolean } | undefined): boolean =>
  typeof options !== 'object' || (options.stopOnInteraction ?? true);

/** Without the options left out: Embla would take an `undefined` for a value. */
function given<T extends object>(options: T): Partial<T> {
  return Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) as Partial<T>;
}
