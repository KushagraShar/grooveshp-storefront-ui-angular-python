import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, linkedSignal, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { ContextNode } from '@core/context';
import { useI18n } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { SlotMap } from '@ui/core/slot';
import type { UiOverrides } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { staticChildId } from '@shared/builder/static-parts';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { PageSectionButton } from '@app/components/page-section/button';
import { PageSectionElements } from '@app/components/page-section/elements';
import { PageSectionWindow } from '@app/components/page-section/window';
import { useBuilderCanvasSelection, useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElement, ButtonElementLook, ButtonElementProps } from '@app/composables/use-button-element';
import { useFoundBeforeHydration } from '@app/composables/use-found-before-hydration';
import { useLinkTo } from '@app/composables/use-link-to';
import { useLinksWithinPage } from '@app/composables/use-links-within-page';
import { usePageWindows } from '@app/composables/use-page-windows';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { FREE_LOOKS } from '@app/utils/element-types';
import { PLACED } from '@app/utils/opened-props';
import { UI_BINDINGS, UI_COMPONENTS, UI_LOADERS } from '@app/utils/ui-components';
import { elementsGap, hasContent, holdsNode, settingProps } from '@app/utils/ui-element';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementEmptyNote } from './empty-note';
import { MESSAGES } from './opener.i18n';
import { PageSectionElementScroll } from './scroll';

/** Over the page it is a step of the section, as its other buttons are; what opens where it stands is quieter. */
const LOOKS = {
  window: FREE_LOOKS.button,
  place: { color: 'neutral', variant: 'outline', size: 'lg' },
} as const satisfies Record<string, ButtonElementLook>;

/** How a button that opens something where it stands is dressed: by an arrow at its end that says which way. */
interface Arrow {
  trailingIcon: string;
  class?: string;
  ui?: UiOverrides;
}

const keepFocus = (event: Event) => {
  event.preventDefault();
};
/** The box itself takes the focus, so a screen reader reads it from its start; Tab goes on to what is in it. */
const focusBox = (event: Event) => {
  event.preventDefault();
  (event.target as HTMLElement).querySelector<HTMLElement>('[data-held]')?.focus({ preventScroll: true });
};

/**
 * An element that opens at a press of its own button (its part `trigger`):
 * over the page (`UiBinding.opens` is `window`: the button's action does it,
 * as any other button's can), or where it stands (a box beside the button, a
 * menu, more under it).
 *
 * What a window, a box and a menu hold is in the page only once they open. A
 * search engine or the browser's own search could not open them, and the page
 * would pay for the pictures in them. What a `collapsible` hides is in the
 * page, where both can read it and the browser can open it.
 *
 * On the editor's preview it is open for as long as it, or something in it, is
 * picked; a press on its button picks it. While the button itself is picked, it
 * is closed.
 */
@Component({
  selector: 'app-page-section-element-opener',
  imports: [
    NgTemplateOutlet,
    PageSectionButton,
    PageSectionElementEmptyNote,
    PageSectionElements,
    PageSectionElementScroll,
    PageSectionWindow,
    UiAttrs,
    UiDynamic,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './opener.html',
})
export class PageSectionElementOpener {
  readonly type = input.required<string>();
  readonly part = input.required<UiPart>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly component = computed(() => UI_COMPONENTS[this.type()]);
  private readonly opensAtFirst = computed(() => this.part().defaultOpen === true);

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/PageSection/Element/Opener', MESSAGES);
    const { t: shared } = useI18n();
    const mark = useBuilderMark();
    const read = useButtonElement();
    const linkTo = useLinkTo();
    const { draws, isOpened } = usePageWindows();
    const { icons } = useAppConfig().ui;
    const route = useRoute();
    const onCanvas = useBuilderSurface() === 'canvas';

    const binding = computed(() => UI_BINDINGS[this.type()]!);
    const over = computed(() => binding().opens === 'window');
    const trigger = computed(() => this.part().trigger as ButtonElementProps | undefined);

    const picked = onCanvas ? useBuilderCanvasSelection() : undefined;
    const filled = computed(() => {
      const node = picked?.()?.node;
      return (
        node !== undefined && node !== staticChildId(this.part().nodeId!, 'trigger') && holdsNode(this.part(), node)
      );
    });

    const opened = linkedSignal(this.opensAtFirst);
    // A link in a box beside its button may lead to another place of the same page.
    if (this.type() !== 'collapsible') {
      watch(
        () => route.fullPath,
        () => {
          opened.set(false);
        },
      );
    } else useFoundBeforeHydration(UI_LOADERS[this.type()]);

    /** On the editor's preview it opens by being picked, so a press on it picks what it opens, which has the mark while it is open, and it says so while a visitor sees nothing of it yet. */
    const calledOnPreview = (own: ButtonElementProps): ButtonElement | undefined => {
      const name = own.label || (this.part().title as string | undefined) || shared('builder_canvas.unnamed');
      const label = draws({ type: this.type(), part: this.part() }) ? name : `${name}: ${t('unfinished')}`;
      const drawn = read({ ...own, label }, LOOKS[binding().opens!], { opens: true });
      return drawn && { ...drawn, mark: filled() ? {} : mark(this.part()) };
    };
    const button = computed(() => {
      const own = trigger() && { ...trigger()!, to: undefined, action: undefined };
      if (onCanvas) return own && calledOnPreview(own);
      return over()
        ? read(own && { ...own, action: { kind: 'openWindow', window: this.part().nodeId } }, LOOKS.window)
        : read(own, LOOKS.place, { opens: true });
    });
    const ARROWS: Readonly<Record<string, Arrow>> = {
      dropdown_menu: { trailingIcon: icons.chevronDown },
      collapsible: {
        trailingIcon: icons.chevronDown,
        class: 'group',
        ui: { trailingIcon: 'transition-transform group-data-[state=open]:rotate-180' },
      },
    };

    const { follow, giveBack } = useLinksWithinPage(() => {
      opened.set(false);
    });
    /** A box and a menu are named by their button. */
    const toButton = (event: Event) => {
      const box = event.target as Element;
      const name = (box.closest('[aria-labelledby]') ?? box.querySelector('[aria-labelledby]'))?.getAttribute(
        'aria-labelledby',
      );
      giveBack(event, name ? document.getElementById(name) : undefined);
    };
    const FOCUS = onCanvas
      ? { onOpenAutoFocus: keepFocus, onCloseAutoFocus: keepFocus }
      : { onCloseAutoFocus: toButton };

    /** A menu's links, and on the editor's preview the ones with something missing. */
    const links = computed(() => {
      const list = binding().lists?.[0];
      if (!list) return [];
      return ((this.part()[list.prop] as UiPart[] | undefined) ?? [])
        .filter((item) => onCanvas || draws.item(list, item))
        .map((item) => ({
          ...settingProps(this.type(), item, {
            linkTo,
            avatarPicture: { img: ImgWithFallback },
            slots: new Set(),
            avatarText: (part) => mark.textOf(part, '/avatar/text'),
          }),
          source: item,
          label: hasContent(item.label) ? (item.label as string) : shared('builder_canvas.unnamed'),
        }));
    });

    const onOpen = (next: boolean) => {
      opened.set(next);
    };
    /** What the browser's own search found is in it: it opens, and so does each place around it, whichever of them the browser asked (`useElementItems`). */
    const openFound = (event: Event) => {
      opened.set(true);
      if ((event.target as Element).parentElement === event.currentTarget) event.stopPropagation();
    };
    /** What the component of one that opens where it stands is given. */
    const placed = computed((): Record<string, unknown> => {
      const type = this.type();
      const { side, align, arrow, size, style } = this.part();
      const state = {
        class: this.rootClass(),
        open: filled() || opened(),
        ui: PLACED[type]!(style),
        ...(!onCanvas && { 'onUpdate:open': onOpen }),
      };
      const place = {
        arrow: arrow === true,
        content: {
          ...(type === 'popover' && { onOpenAutoFocus: focusBox }),
          ...(side !== undefined && { side }),
          ...(align !== undefined && { align }),
          ...FOCUS,
        },
      };
      switch (type) {
        case 'dropdown_menu':
          return { ...state, ...place, size, items: links(), modal: false };
        case 'popover':
          return { ...state, ...place };
        default:
          return {
            ...state,
            ...mark(this.part()),
            ...this.rootAttrs(),
            unmountOnHide: false,
            onBeforematchCapture: openFound,
          };
      }
    });

    return {
      onCanvas,
      mark,
      over,
      trigger,
      filled,
      button,
      arrow: computed(() => ARROWS[this.type()]),
      gap: computed(() => elementsGap(this.type(), 'content', this.part().style)),
      follow,
      placed,
      /** On the editor's preview, of a window without a button of its own. */
      note: computed(() =>
        t(isOpened(this.part().nodeId!) ? 'opened_elsewhere' : 'unopened', {
          name: (this.part().title as string | undefined) || shared('builder_canvas.unnamed'),
        }),
      ),
    };
  });

  private readonly buttonTemplate = viewChild<TemplateRef<unknown>>('buttonTemplate');
  private readonly boxTemplate = viewChild<TemplateRef<unknown>>('boxTemplate');
  private readonly underTemplate = viewChild<TemplateRef<unknown>>('underTemplate');
  private readonly menuMarkTemplate = viewChild<TemplateRef<unknown>>('menuMarkTemplate');
  private readonly linkLabelTemplate = viewChild<TemplateRef<unknown>>('linkLabelTemplate');
  private readonly linkDescriptionTemplate = viewChild<TemplateRef<unknown>>('linkDescriptionTemplate');

  protected readonly slots = computed((): SlotMap => {
    const button = { default: this.buttonTemplate() };
    switch (this.type()) {
      case 'dropdown_menu':
        return {
          ...button,
          ...(this.vm().onCanvas && {
            'content-top': this.menuMarkTemplate(),
            'item-label': this.linkLabelTemplate(),
            'item-description': this.linkDescriptionTemplate(),
          }),
        };
      case 'popover':
        return { ...button, content: this.boxTemplate() };
      default:
        return { ...button, content: this.underTemplate() };
    }
  });
}
