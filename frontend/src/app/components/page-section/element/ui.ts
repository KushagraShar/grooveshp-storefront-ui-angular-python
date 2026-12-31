import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, signal, viewChild, viewChildren } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useMediaQuery } from '@core/browser';
import { ContextNode } from '@core/context';
import { useI18n } from '@core/i18n';
import { isClient } from '@core/platform';
import { watch } from '@core/reactivity';
import type { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import chatMessageTheme from '@ui/theme/chat-message';
import pageSectionTheme from '@ui/theme/page-section';
import { BUILDER_CANVAS_TEXT_ATTRIBUTE } from '@shared/constants/builder-editor';
import type { SettingsPointer } from '@shared/types/builder';
import type { ResolvedImage } from '@shared/types/builder-data';
import { PageSectionElement } from '@app/components/page-section/element';
import { PageSectionElements } from '@app/components/page-section/elements';
import { useBuilderCanvasSelection, useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useClosedElements } from '@app/composables/use-closed-elements';
import { isFromData } from '@app/composables/use-element-data';
import { useElementDraws } from '@app/composables/use-element-draws';
import { useElementHeading } from '@app/composables/use-element-heading';
import { hasItems } from '@app/composables/use-element-items';
import { useElementProps } from '@app/composables/use-element-props';
import { readyImage } from '@app/utils/builder-image';
import { swipesCarousel } from '@app/utils/carousel-swipe';
import { FREE_LOOKS } from '@app/utils/element-types';
import type { ElementLook } from '@app/utils/element-types';
import { UI_BINDINGS, UI_COMPONENTS } from '@app/utils/ui-components';
import type { UiBinding } from '@app/utils/ui-components';
import { ELEMENTS_FIT, elementsGap, hasContent, holdsNode, styleClasses } from '@app/utils/ui-element';
import type { ElementItem, UiPart } from '@app/utils/ui-element';
import { MARQUEE_COPIES } from '@app/utils/ui-element-props';
import { PageSectionElementCopy } from './copy';
import { PageSectionElementData } from './data';
import { PageSectionElementItems } from './items';
import { PageSectionElementLogos } from './logos';
import { PageSectionElementMoving } from './moving';
import { PageSectionElementOpener } from './opener';

/** One object each, since a new one starts the carousel again. A press in it stops it for good, by the button's own switch. */
const PLAYS = { stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true };

/** What stands in one slot of the component; `part` is the part of the element these stand in (a card's foot), to be picked on the editor's preview. */
interface Place {
  slot: string;
  elements: readonly ElementItem[];
  holds: UiBinding['holds'];
  gap: string | undefined;
  part?: UiPart;
}

/** The elements whose content is laid out by a template of its own below, and not as places. */
const OWN_LAYOUT: ReadonlySet<string> = new Set(['avatar_group', 'carousel', 'link', 'page_logos']);

/** The texts a component draws in a slot of their own, by the slot. A heading's is marked on its own tag (`mark.tag`). */
const SLOT_TEXTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  alert: { title: 'title', description: 'description' },
  card: { description: 'description' },
  chip: { content: 'text' },
  empty: { description: 'description' },
  page_feature: { description: 'description' },
  page_section: { headline: 'headline', description: 'description' },
  user: { name: 'name', description: 'description' },
};

/** The words of an element whose root holds nothing else to write: the mark is on the root itself. */
const ROOT_TEXTS: Readonly<Record<string, (part: UiPart) => SettingsPointer | undefined>> = {
  avatar: (part) =>
    readyImage(part.src as ResolvedImage | undefined) || part.icon || !hasContent(part.text) ? undefined : '/text',
  chat_shimmer: () => '/text',
  kbd: () => '/value',
};

/**
 * Draws any element of the UI library that a merchant places
 * (`shared/builder/nuxt-ui`): what they set as the component's props, over the
 * look its section gives it, and the elements it holds in the component's
 * slots, each by `PageSectionElement` in its turn. No element has a file of its
 * own: what differs between them is data (`UI_BINDINGS`, `uiElementProps`).
 * Those with a list of items, those drawn from data and those that open at a
 * press have a component for their kind.
 */
@Component({
  selector: 'app-page-section-element-ui',
  imports: [
    NgTemplateOutlet,
    PageSectionElement,
    PageSectionElementCopy,
    PageSectionElementData,
    PageSectionElementItems,
    PageSectionElementLogos,
    PageSectionElementMoving,
    PageSectionElementOpener,
    PageSectionElements,
    UiAttrs,
    UiDynamic,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './ui.html',
})
export class PageSectionElementUi {
  readonly type = input.required<string>();
  readonly part = input.required<UiPart | undefined>();

  /** What dresses it where the merchant chose nothing. */
  readonly look = input<ElementLook>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly ELEMENTS_FIT = ELEMENTS_FIT;
  protected readonly MESSAGE_TEXT = chatMessageTheme.slots.text;

  private readonly i18n = useI18n();
  protected readonly mark = useBuilderMark();
  private readonly draws = useElementDraws();
  private readonly closed = useClosedElements();
  private readonly onCanvas = useBuilderSurface() === 'canvas';
  private readonly element = useElementProps(this.type, this.look);

  private readonly binding = computed(() => UI_BINDINGS[this.type()]);
  protected readonly component = computed(() => UI_COMPONENTS[this.type()]);
  protected readonly styles = computed(() => styleClasses(this.part()?.style));

  /** Its title's level: one under the heading it stands below, and what it holds one under its own. */
  protected readonly level = useElementHeading(
    () => this.binding()?.heading === true && hasContent(this.part()?.title),
  );

  /** What moves by itself stands still once the visitor stops it, for who asked for less motion, and while it is edited. */
  protected readonly stopped = signal(this.onCanvas);
  private readonly calm = isClient ? useMediaQuery('(prefers-reduced-motion: reduce)') : signal(false);
  private readonly slides = computed(() => (this.type() === 'carousel' ? this.shownOf(this.part()?.elements) : []));
  private readonly moves = computed(() => {
    const { autoplay, autoScroll, marquee } = this.part() ?? {};
    return (
      this.type() === 'marquee' ||
      (this.type() === 'page_logos' && marquee === true) ||
      (this.slides().length > 1 && (autoplay === true || autoScroll === true))
    );
  });

  /** What draws it, and the box around it; nothing for one that has nothing to show. */
  protected readonly kind = computed(() => {
    const type = this.type();
    const part = this.part();
    if (!this.component() || !part || !this.draws.stands({ type, part })) return undefined;
    if (this.binding()!.opens) return 'opener';
    if (hasItems(type)) return 'items';
    if (isFromData(type)) return 'data';
    if (this.moves()) return 'moving';
    if (type === 'page_section' || type === 'carousel') return 'boxed';
    return this.isMarkedChip() ? 'marked' : 'bare';
  });
  private readonly isMarkedChip = computed(() => this.type() === 'chip' && this.onCanvas);

  private shownOf(elements: readonly ElementItem[] | undefined): readonly ElementItem[] {
    return (elements ?? []).filter((item) => this.onCanvas || this.draws(item));
  }

  protected readonly own = computed(() => this.shownOf(this.part()?.elements));
  protected readonly avatars = computed(() => (this.type() === 'avatar_group' ? this.own() : []));

  /** The component's slots that hold something: one with nothing in it is not given, so the component leaves its place out. */
  protected readonly places = computed((): Place[] => {
    const type = this.type();
    const part = this.part();
    const binding = this.binding();
    if (!part || !binding || OWN_LAYOUT.has(type)) return [];
    const { main, holds, slots = {} } = binding;
    const placeOf = (slot: string, from: UiPart | undefined, own: Pick<Place, 'holds' | 'part'>): Place[] => {
      const elements = this.shownOf(from?.elements);
      return elements.length > 0 ? [{ slot, elements, gap: elementsGap(type, slot, part.style), ...own }] : [];
    };
    return [
      ...(main ? placeOf(main, part, { holds }) : []),
      ...Object.entries(slots).flatMap(([name, slot]) => {
        const place = part[name] as UiPart | undefined;
        return placeOf(slot, place, { holds: undefined, part: place });
      }),
    ];
  });

  /** What dresses an element it holds bare: the look of a free section, but a group's members are of one size, the group's. */
  protected readonly lookOf = (type: string): ElementLook | undefined => {
    const look = FREE_LOOKS[type];
    const size = this.part()?.size as string | undefined;
    return this.type() === 'field_group' && look && size !== undefined ? { ...look, size } : look;
  };

  protected readonly logoList = computed(() => (this.part()?.items as readonly UiPart[] | undefined) ?? []);
  protected readonly logoClass = computed(() => this.styles()?.['logo']);

  /** The texts the component would draw in a slot of their own, which the editor's preview marks. */
  protected readonly texts = computed(() =>
    this.mark.onCanvas
      ? Object.entries(SLOT_TEXTS[this.type()] ?? {})
          .filter(([, setting]) => hasContent(this.part()?.[setting]))
          .map(([slot, setting]) => ({
            slot,
            pointer: `/${setting}` as SettingsPointer,
            words: this.part()?.[setting] as string,
          }))
      : [],
  );

  /** A press in a carousel that moves stops it. */
  private readonly stop = () => {
    if (this.moves()) this.stopped.set(true);
  };
  /** The arrow keys in a slide are for what stands there (tabs, a table that scrolls); on the carousel itself they move it. */
  protected readonly SLIDE_KEYS = {
    onKeydown: (event: KeyboardEvent) => {
      if (!event.key.startsWith('Arrow')) return;
      event.stopPropagation();
      this.stop();
    },
  };
  private readonly carouselProps = computed(() => {
    const playing = !this.stopped() && !this.calm() && PLAYS;
    return {
      items: this.slides(),
      // One slide has nowhere to go.
      ...(this.slides().length < 2 && { arrows: false, dots: false }),
      watchDrag: swipesCarousel,
      autoplay: this.part()?.autoplay === true && playing,
      autoScroll: this.part()?.autoScroll === true && playing,
      'aria-label': this.part()?.label || this.i18n.t('elements.carousel'),
      onPointerdown: this.stop,
      onKeydown: this.stop,
    };
  });

  /** Closed by the visitor: the component says so and leaves it to the page to take it away. On the editor's preview it stays, to be edited. */
  private readonly onClose = (open: boolean) => {
    if (!open && !this.onCanvas) this.closed.close(this.part()!);
  };

  protected readonly props = computed((): Record<string, unknown> => {
    const type = this.type();
    const part = this.part()!;
    // On the editor's preview the side of the words is there to be filled in before it has one.
    const unsaid =
      type === 'page_section' && this.onCanvas && ![part.title, part.headline, part.description].some(hasContent);
    const set = this.element.propsOf(
      unsaid ? { ...part, title: this.i18n.t('builder_canvas.unnamed') } : part,
      { filled: this.places().map(({ slot }) => slot), count: 0 },
    );
    const ui = set.ui as Record<string, unknown> | undefined;
    return {
      ...(!this.isMarkedChip() && this.mark(part)),
      [BUILDER_CANVAS_TEXT_ATTRIBUTE]: this.mark.text(ROOT_TEXTS[type]?.(part)),
      ...set,
      // The library dresses this line only where it writes the words itself.
      ...(type === 'page_section' &&
        this.texts().some(({ slot }) => slot === 'headline') && {
          ui: { ...ui, headline: [pageSectionTheme.variants.headline.true.headline, ui?.headline] },
        }),
      ...(type === 'carousel' && this.carouselProps()),
      ...(type === 'marquee' && { repeat: part.repeat ?? MARQUEE_COPIES }),
      ...(type === 'avatar_group' && { avatars: this.avatarTemplates() }),
      ...(part.close === true && { 'onUpdate:open': this.onClose }),
      ...(this.binding()!.heading && { as: { title: this.mark.tag(`h${this.level()}`, '/title') } }),
      ...(this.kind() === 'bare' && { class: [set.class as ClassValue, this.rootClass()], ...this.rootAttrs() }),
    };
  });

  private readonly placeTemplates = viewChildren<TemplateRef<unknown>>('placeTemplate');
  private readonly avatarTemplates = viewChildren<TemplateRef<unknown>>('avatarTemplate');
  private readonly textTemplates = viewChildren<TemplateRef<unknown>>('textTemplate');
  private readonly logosTemplate = viewChild<TemplateRef<unknown>>('logosTemplate');
  private readonly slideTemplate = viewChild<TemplateRef<unknown>>('slideTemplate');
  private readonly linkTemplate = viewChild<TemplateRef<unknown>>('linkTemplate');
  private readonly labelTemplate = viewChild<TemplateRef<unknown>>('labelTemplate');
  private readonly messageTemplate = viewChild<TemplateRef<unknown>>('messageTemplate');

  protected readonly slots = computed(
    (): SlotMap => ({
      ...Object.fromEntries(this.texts().map(({ slot }, at) => [slot, this.textTemplates()[at]])),
      ...this.markedTexts(),
      ...Object.fromEntries(this.places().map(({ slot }, at) => [slot, this.placeTemplates()[at]])),
      ...(OWN_LAYOUT.has(this.type()) && { default: this.ownLayout() }),
    }),
  );

  /** The texts of a component that has dressed them in a way of its own. */
  private markedTexts(): SlotMap {
    if (!this.mark.onCanvas) return {};
    switch (this.type()) {
      case 'badge':
      case 'separator':
        return hasContent(this.part()?.label) ? { default: this.labelTemplate() } : {};
      case 'chat_message':
        return { content: this.messageTemplate() };
      default:
        return {};
    }
  }

  private ownLayout(): TemplateRef<unknown> | undefined {
    switch (this.type()) {
      case 'carousel':
        return this.slideTemplate();
      case 'link':
        return this.linkTemplate();
      case 'page_logos':
        return this.logosTemplate();
      default:
        return undefined;
    }
  }

  private readonly drawnRef = viewChild<UiDynamic>('drawnRef');
  /** The carousel itself, once it is live. */
  private readonly emblaApi = computed(() =>
    this.type() === 'carousel' ? (this.drawnRef()?.instance() as UiCarousel | undefined)?.emblaApi() : undefined,
  );

  constructor() {
    if (!this.onCanvas) return;
    // On the editor's preview the slide that holds what is being edited comes into view.
    const selected = useBuilderCanvasSelection();
    watch([selected, this.emblaApi], ([pick, embla]) => {
      const at = pick ? this.slides().findIndex(({ part }) => holdsNode(part, pick.node)) : -1;
      if (embla && at >= 0)
        embla.scrollTo(
          embla.internalEngine().slideRegistry.findIndex((group) => group.includes(at)),
          true,
        );
    });
  }
}
