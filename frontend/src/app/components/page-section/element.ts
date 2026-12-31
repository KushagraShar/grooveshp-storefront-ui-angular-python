import { booleanAttribute, Component, computed, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import { PageSectionElementEmptyNote } from '@app/components/page-section/element/empty-note';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useElementDraws } from '@app/composables/use-element-draws';
import { elementRegistry } from '@app/utils/component-registry';
import type { ElementLook } from '@app/utils/element-types';
import type { UiPart } from '@app/utils/ui-element';

/**
 * Draws one element node, whatever its type: the part a section or an open
 * slot holds (`sectionProps`, its settings and `nodeId`), by the platform's
 * own component for its type (`elementRegistry`) or as the UI library's component
 * its type names (`Element/Ui`), dressed by the look the caller gives for it.
 * A hidden part (none given) draws nothing, and so does one with nothing to
 * show yet (`useElementDraws`): on the editor's preview it can leave a note in
 * its place (`noted`), to be seen and picked.
 */
@Component({
  selector: 'app-page-section-element',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './element.html',
})
export class PageSectionElement {
  readonly type = input.required<string>();
  readonly part = input.required<UiPart | undefined>();

  /** What dresses it where the merchant chose nothing. */
  readonly look = input<ElementLook>();

  readonly noted = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly PageSectionElementEmptyNote = PageSectionElementEmptyNote;
  protected readonly elementRegistry = elementRegistry;

  protected readonly mark = useBuilderMark();
  private readonly draws = useElementDraws();
  private readonly onCanvas = useBuilderSurface() === 'canvas';
  protected readonly asNote = computed(
    () =>
      this.noted() &&
      this.onCanvas &&
      this.part() !== undefined &&
      !this.draws.stands({ type: this.type(), part: this.part()! }),
  );
  protected readonly own = computed(() => elementRegistry[this.type()]);
}
