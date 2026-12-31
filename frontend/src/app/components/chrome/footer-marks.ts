import { booleanAttribute, Component, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { cx } from '@ui/core/tv';

/**
 * A labelled row of marks in the footer — the ways to pay, the carriers. The label
 * sits above the marks in the desk footer's column and beside them,
 * at a fixed width, in the phone footer's rows (`inline`).
 */
@Component({
  selector: 'app-chrome-footer-marks',
  imports: [UiBadge],
  host: { 'data-host': '' },
  template: `
    @if (marks().length) {
      <div class="flex flex-wrap items-center gap-1.5">
        <span
          [class]="cx('text-xs font-bold tracking-wider text-muted uppercase', inline() ? 'w-18' : 'mb-1 w-full')"
          >{{ label() }}</span
        >
        @for (mark of marks(); track mark) {
          <ui-badge [label]="mark" color="neutral" variant="outline" />
        }
      </div>
    }
  `,
})
export class ChromeFooterMarks {
  readonly label = input.required<string>();
  readonly marks = input.required<string[]>();
  readonly inline = input(false, { transform: booleanAttribute });

  protected readonly cx = cx;
}
