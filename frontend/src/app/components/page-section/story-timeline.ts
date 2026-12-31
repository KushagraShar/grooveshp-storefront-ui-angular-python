import { Component, computed, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiTimeline } from '@ui/timeline/timeline';
import type { TimelineItem } from '@ui/timeline/timeline';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBand } from './band';
import { PageSectionStoryTimelineMagazine } from './story-timeline-magazine';

@Component({
  selector: 'app-page-section-story-timeline',
  imports: [PageSectionBand, PageSectionStoryTimelineMagazine, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './story-timeline.html',
})
export class PageSectionStoryTimeline {
  readonly heading = input<string>();
  readonly subheading = input<string>();

  readonly items = input<
    Array<{
      title: string;
      date?: string;
      text?: string;
      icon?: string;
      nodeId?: string;
    }>
  >();

  readonly surface = input<'default' | 'muted' | 'ink'>();
  readonly look = input<'magazine'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly UiTimeline = UiTimeline;
  protected readonly BAND_TEXTS = BAND_TEXTS;

  protected readonly mark = useBuilderMark();

  protected readonly timelineItems = computed<TimelineItem[]>(() =>
    (this.items() ?? []).map((item, index) => ({
      value: index,
      title: item.title,
      date: item.date,
      description: item.text,
      icon: item.icon ?? 'i-heroicons-sparkles',
    })),
  );

  protected readonly lastValue = computed(() => this.timelineItems().length - 1);
}
