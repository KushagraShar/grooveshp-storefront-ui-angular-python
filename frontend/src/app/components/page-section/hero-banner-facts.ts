import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElement } from '@app/composables/use-button-element';
import { PageSectionButton } from './button';

/**
 * What stands under the copy of a hero in one of its layouts
 * (`PageSection/HeroBannerLayout`): the row of figures under a dashed rule, the
 * label over its figure, then the buttons, the first with an arrow while the
 * merchant chooses neither its colour nor its style.
 */
@Component({
  selector: 'app-page-section-hero-banner-facts',
  imports: [PageSectionButton, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './hero-banner-facts.html',
})
export class PageSectionHeroBannerFacts {
  readonly stats = input<Array<{ value: string; label: string; nodeId?: string }>>();
  readonly primary = input<ButtonElement>();
  readonly secondary = input<ButtonElement>();

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
}
