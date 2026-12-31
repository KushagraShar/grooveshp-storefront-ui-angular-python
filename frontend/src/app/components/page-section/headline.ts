import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';

const LONG = 60;

/**
 * The heading of a section in its magazine look: an h2 in large display type.
 * One past `LONG` characters (an official name, say) takes a smaller scale,
 * which would otherwise be set in seven lines.
 */
@Component({
  selector: 'app-page-section-headline',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `
    <h2
      class="max-w-full font-display text-balance wrap-break-word text-highlighted"
      [class]="
        long()
          ? 'text-[clamp(28px,2.6vw,36px)] leading-[1.1] font-bold'
          : 'text-[clamp(38px,4.2vw,62px)] leading-[1.02] font-extrabold tracking-[-0.015em]'
      "
      [uiAttrs]="rootAttrs()"
    >
      {{ text() }}
    </h2>
  `,
})
export class PageSectionHeadline {
  readonly text = input.required<string>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly long = computed(() => this.text().length > LONG);
}
