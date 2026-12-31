import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { inputsOf, setup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { isTrailAlone } from '@shared/page-sections';
import { PageSectionElementEmptyNote } from '@app/components/page-section/element/empty-note';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useElementDraws } from '@app/composables/use-element-draws';
import { provideElementHeading } from '@app/composables/use-element-heading';
import type { BandGround } from '@app/utils/band-ground';
import { BAND_TEXTS } from '@app/utils/band-texts';
import type { ElementItem } from '@app/utils/ui-element';
import { PageSectionBand } from './band';
import { PageSectionElements } from './elements';

const WIDTHS = { narrow: 'max-w-2xl', medium: 'max-w-4xl' } as const;

/** A narrow column stands where its elements do. */
const PLACED = { center: 'mx-auto', end: 'ms-auto' } as const;

/**
 * A band of elements a merchant composed (`free_section`), under the heading
 * row every band has (`PageSection/Band`). With nothing to draw, neither a
 * heading nor an element, it is no band; on the editor's preview it says so in
 * its place. The page's trail alone is no band either: it takes a trail's room.
 */
@Component({
  selector: 'app-page-section-free-section',
  imports: [PageSectionBand, PageSectionElementEmptyNote, PageSectionElements, UiContainer, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './free-section.html',
})
export class PageSectionFreeSection {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly subheading = input<string>();
  readonly align = input<'center' | 'end'>();
  readonly width = input<'narrow' | 'medium'>();
  readonly surface = input<Extract<BandGround, 'muted' | 'ink'>>();
  readonly elements = input<ElementItem[]>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly isTrailAlone = isTrailAlone;
  protected readonly inputsOf = inputsOf;
  protected readonly BAND_TEXTS = BAND_TEXTS;
  protected readonly WIDTHS = WIDTHS;
  protected readonly PLACED = PLACED;

  protected readonly vm = setup(() => {
    const onCanvas = useBuilderSurface() === 'canvas';
    const draws = useElementDraws();
    const holds = computed(() => (this.elements() ?? []).some((item) => draws(item)));
    const shown = computed(() => holds() || !!(this.eyebrow() || this.heading() || this.subheading()) || onCanvas);
    provideElementHeading(() => (this.heading() ? 3 : 2));
    return { onCanvas, shown };
  });
}
