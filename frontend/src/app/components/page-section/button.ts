import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { asyncComponent } from '@core/lazy-component';
import { UiButton } from '@ui/button/button';
import { attrsOf } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { UiDynamic } from '@ui/core/dynamic';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { UiOverrides } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { BUILDER_CANVAS_TEXT_ATTRIBUTE } from '@shared/constants/builder-editor';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElement } from '@app/composables/use-button-element';
import { useLinkTo } from '@app/composables/use-link-to';
import { settingProps } from '@app/utils/ui-element';

const NO_SLOTS: ReadonlySet<string> = new Set();

/** What every button has, by its part: it keeps to its place, and its words take the lines they need. */
const FITS: Readonly<Record<string, string>> = {
  base: 'max-w-full wrap-anywhere',
  label: 'overflow-visible text-center whitespace-normal',
};

@Component({
  selector: 'app-page-section-button',
  imports: [NgTemplateOutlet, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './button.html',
})
export class PageSectionButton {
  readonly button = input.required<ButtonElement>();
  /** An arrow after the label, where the section draws one. */
  readonly trailingIcon = input<string>();
  /** The section's own dress, by the part of the button. */
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly UiButton = UiButton;

  protected readonly ACTIONS = {
    addToCart: asyncComponent(() =>
      import('@app/components/page-section/action/add-to-cart').then((m) => m.PageSectionActionAddToCart),
    ),
    addToFavourites: asyncComponent(() =>
      import('@app/components/page-section/action/add-to-favourites').then((m) => m.PageSectionActionAddToFavourites),
    ),
    copyCode: asyncComponent(() =>
      import('@app/components/page-section/action/copy-code').then((m) => m.PageSectionActionCopyCode),
    ),
    openWindow: asyncComponent(() =>
      import('@app/components/page-section/action/open-window').then((m) => m.PageSectionActionOpenWindow),
    ),
  };

  private readonly linkTo = useLinkTo();
  protected readonly mark = useBuilderMark();
  private readonly avatarPicture = { img: ImgWithFallback };

  /** The section's own, then what else the merchant set: a style joins the section's part by part, over what every button has, and the merchant's step is the one that shows. */
  protected readonly dressed = computed(() => {
    const { ui, ...more } = settingProps('button', this.button().more ?? {}, {
      linkTo: this.linkTo,
      avatarPicture: this.avatarPicture,
      slots: NO_SLOTS,
      avatarText: () => ({ [BUILDER_CANVAS_TEXT_ATTRIBUTE]: this.mark.text('/avatar/text') }),
    });
    const layers = [FITS, this.ui(), ui] as readonly (UiOverrides | undefined)[];
    const parts = new Set(layers.flatMap((layer) => Object.keys(layer ?? {})));
    const dress: UiOverrides = Object.fromEntries(
      [...parts].map((part) => [part, layers.map((layer) => layer?.[part])]),
    );
    return {
      trailingIcon: this.trailingIcon(),
      ...attrsOf(this.rootClass(), this.rootAttrs()),
      ...more,
      ui: dress,
    };
  });

  /** Off by the merchant's word, whatever its action would allow. */
  protected readonly off = computed(() => this.button().more?.disabled === true && { disabled: true });

  /** What the section and the merchant dress the label with, for one drawn here and not by `ui-button`. */
  protected readonly labelClass = computed(() => this.dressed().ui['label']);

  /** The words of a button that leads somewhere: on the canvas they are drawn here, to be marked. */
  protected readonly words = computed(() => {
    const { label }: Record<string, unknown> = this.dressed();
    return typeof label === 'string' ? label : this.button().label;
  });

  protected readonly drawn = computed(() => {
    const { mark, to, label, color, variant, size, icon } = this.button();
    return { ...mark, to, label, color, variant, size, icon };
  });
}
