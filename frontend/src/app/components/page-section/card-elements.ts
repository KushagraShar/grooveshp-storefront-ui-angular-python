import { booleanAttribute, Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { TINTED_CARD_LOOKS } from '@app/utils/element-types';
import type { ElementItem } from '@app/utils/ui-element';
import { PageSectionElementGroup } from './element-group';

/**
 * The elements a merchant put in a card, as an open slot draws its own
 * (`PageSection/ElementGroup`). A linked card is one link laid over all of it
 * (`PageSection/CardTitle`): what can be pressed stands above that link, and a
 * press on the rest follows it. On the editor's preview every element stands
 * above it, to be picked.
 */
@Component({
  selector: 'app-page-section-card-elements',
  imports: [PageSectionElementGroup],
  host: { 'data-host': '' },
  template: `
    <app-page-section-element-group
      [group]="{ elements: elements() }"
      [looks]="tinted() ? TINTED_CARD_LOOKS : undefined"
      [rootClass]="
        cx(onCanvas ? '*:relative *:z-2' : '[&_a]:relative [&_a]:z-2 [&_button]:relative [&_button]:z-2', rootClass())
      "
    />
  `,
})
export class PageSectionCardElements {
  readonly elements = input<ElementItem[]>();

  /** The card is a tint of the store's primary colour. */
  readonly tinted = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();

  protected readonly TINTED_CARD_LOOKS = TINTED_CARD_LOOKS;
  protected readonly cx = cx;

  protected readonly onCanvas = useBuilderSurface() === 'canvas';
}
