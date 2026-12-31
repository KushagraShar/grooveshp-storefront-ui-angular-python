import { Component, computed, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { PageSectionButton } from '@app/components/page-section/button';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementLook, ButtonElementProps } from '@app/composables/use-button-element';

/**
 * The `button` element: a `ui-button` with the settings its part has over the
 * look it is given; with no label or no link it draws nothing.
 */
@Component({
  selector: 'app-page-section-element-button',
  imports: [PageSectionButton],
  host: { 'data-host': '' },
  template: `
    @if (button()) {
      <app-page-section-button [button]="button()!" [rootClass]="rootClass()" [rootAttrs]="rootAttrs()" />
    }
  `,
})
export class PageSectionElementButton {
  readonly part = input.required<ButtonElementProps | undefined>();
  readonly look = input.required<ButtonElementLook>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly read = useButtonElement();
  protected readonly button = computed(() => this.read(this.part(), this.look()));
}
