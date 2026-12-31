import { Component, computed, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementScroll } from './scroll';

/** The numbers of a chart as a table, for who cannot see it or wants them exact. On the editor's preview it is open, and its names pick what they stand for. */
@Component({
  selector: 'app-page-section-element-numbers',
  imports: [PageSectionElementScroll, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './numbers.html',
})
export class PageSectionElementNumbers {
  readonly series = input.required<readonly UiPart[]>();
  readonly points = input.required<readonly UiPart[]>();
  readonly label = input.required<string>();

  /** The chart itself: what the table is called is the chart's title, when it has one. */
  readonly chart = input.required<UiPart>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useI18n();
  protected readonly mark = useBuilderMark();
  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  private readonly written = computed(() => new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 20 }));

  protected readonly numberOf = (point: UiPart, { place }: UiPart) => {
    const value = (point.values as Record<string, number | undefined> | undefined)?.[`v${(place as number) + 1}`];
    return value === undefined ? '–' : this.written().format(value);
  };
}
