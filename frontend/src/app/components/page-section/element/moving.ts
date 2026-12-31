import { Component, input, model } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

/** Something that moves by itself, with a button that stops it and starts it again (WCAG 2.2.2). A visitor who asked for less motion sees nothing move, so there is nothing to stop. */
@Component({
  selector: 'app-page-section-element-moving',
  imports: [UiAttrs, UiButton],
  host: { 'data-host': '' },
  templateUrl: './moving.html',
})
export class PageSectionElementMoving {
  /** Something that moves by itself, with a button that stops it and starts it again (WCAG 2.2.2). A visitor who asked for less motion sees nothing move, so there is nothing to stop. */
  readonly paused = model.required<boolean>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useI18n();

  /** The row of a moving row, for something in it; none for what a carousel holds, which follows the focus itself. */
  private readonly rowOf = (node: EventTarget | null) =>
    (node as Element).closest('[data-slot="content"]')?.closest<HTMLElement>('.overflow-hidden');

  /** What the keyboard reaches in a moving row is brought into sight, and the row goes back once it leaves. */
  protected show({ target }: FocusEvent): void {
    if (this.rowOf(target) && (target as Element).matches(':focus-visible'))
      (target as Element).scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  protected goBack({ target, relatedTarget }: FocusEvent): void {
    const row = this.rowOf(target);
    if (row && !row.contains(relatedTarget as Node | null)) row.scrollTo({ left: 0, top: 0 });
  }
}
