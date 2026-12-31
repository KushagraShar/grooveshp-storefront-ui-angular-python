import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { BandGround } from '@app/utils/band-ground';
import { PageSectionBandMagazine } from './band-magazine';
import { PageSectionHeadline } from './headline';

/**
 * `story_timeline` in its magazine look (`look: 'magazine'`), every design: the
 * heading and its line on the left, and on the right a row per entry between
 * dashed rules, the date in italic display type in the accent, then the title
 * and its text.
 */
@Component({
  selector: 'app-page-section-story-timeline-magazine',
  imports: [PageSectionBandMagazine, PageSectionHeadline, UiAttrs, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './story-timeline-magazine.html',
})
export class PageSectionStoryTimelineMagazine {
  readonly heading = input<string>();
  readonly subheading = input<string>();

  readonly items = input.required<
    Array<{
      title: string;
      date?: string;
      text?: string;
      icon?: string;
      nodeId?: string;
    }>
  >();

  readonly surface = input<BandGround>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
}
