import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useElementDraws } from '@app/composables/use-element-draws';
import { FREE_LOOKS } from '@app/utils/element-types';
import { UI_BINDINGS } from '@app/utils/ui-components';
import { ELEMENTS_FIT } from '@app/utils/ui-element';
import type { ElementItem } from '@app/utils/ui-element';
import { PageSectionElement } from './element';

const ALIGNED = { center: 'justify-center text-center', end: 'justify-end text-end' } as const;

/**
 * The elements a merchant put in one place (a free section, a card), in their
 * order. Small ones (a button, a badge, an icon) stand side by side and wrap,
 * each as wide as what it says; one that needs the width (a card, a text, a
 * grid) takes a row of its own (`UiBinding.wide`). So two buttons make a row,
 * and no button is ever stretched.
 *
 * One that draws nothing yet is left out of the page, and on the editor's
 * preview stands as a note.
 */
@Component({
  selector: 'app-page-section-elements',
  imports: [PageSectionElement, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './elements.html',
})
export class PageSectionElements {
  readonly elements = input.required<readonly ElementItem[] | undefined>();

  /** Where each row stands: left out, at the edge the text is read from. */
  readonly align = input<'center' | 'end'>();

  /** The class of the space between them, where the merchant chose one (`elementsGap`). */
  readonly gap = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly ELEMENTS_FIT = ELEMENTS_FIT;
  protected readonly cx = cx;
  protected readonly FREE_LOOKS = FREE_LOOKS;
  protected readonly UI_BINDINGS = UI_BINDINGS;
  protected readonly ALIGNED = ALIGNED;

  private readonly onCanvas = useBuilderSurface() === 'canvas';
  private readonly draws = useElementDraws();
  protected readonly shown = computed(() =>
    (this.elements() ?? []).filter((item) => this.onCanvas || this.draws(item)),
  );
}
