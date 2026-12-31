import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { cx } from '../core/tv';
import type { ClassValue } from '../core/tv';
import { IconRegistry } from './icon-registry';

/** An icon by name: `i-lucide-search`. Decorative, so hidden from assistive technology. */
@Component({
  selector: 'ui-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `<span aria-hidden="true" [class]="classes()" [style.font-size]="fontSize()" [uiAttrs]="rootAttrs()"></span>`,
})
export class UiIcon {
  private readonly registry = inject(IconRegistry);

  readonly name = input.required<string | undefined>();
  readonly size = input<string | number>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly classes = computed(() => cx(this.name() && this.registry.use(this.name()!), this.rootClass()));
  protected readonly fontSize = computed(() => {
    const size = this.size();
    return typeof size === 'number' || /^\d+$/.test(size ?? '') ? `${size}px` : size;
  });
}
