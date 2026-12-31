import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { onDestroy } from '@core/lifecycle';
import { UiButton } from '../button/button';
import { useLocale } from '../core/locale';
import type { ClassValue } from '../core/tv';

/** How long the button says that it has copied. */
const COPIED_FOR = 1500;
const LABELS = { el: 'Αντιγραφή κώδικα στο πρόχειρο', en: 'Copy code to clipboard' };

/** The button on a block of code that copies it. */
@Component({
  selector: 'ui-prose-copy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton],
  host: { 'data-host': '' },
  template: `
    <ui-button
      color="neutral" variant="outline" size="sm" [icon]="icon()" [rootClass]="rootClass()" [rootAttrs]="{ 'aria-label': label() }"
      (click)="copy()"
    />
  `,
})
export class ProseCopy {
  private readonly icons = useAppConfig().ui.icons;
  private readonly locale = useLocale().code;
  protected readonly label = computed(() => LABELS[this.locale()]);

  readonly code = input.required<string>();
  readonly rootClass = input<ClassValue>();

  private readonly copied = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;
  protected readonly icon = computed(() => (this.copied() ? this.icons.copyCheck : this.icons.copy));

  constructor() {
    onDestroy(() => clearTimeout(this.timer));
  }

  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.code());
    this.copied.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copied.set(false), COPIED_FOR);
  }
}
