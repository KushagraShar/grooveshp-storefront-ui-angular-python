import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UiIcon } from '../icon/icon';
import type { UiOverrides } from './theme';
import type { SlotClass } from './tv';

/** The class functions of the parts at the ends of a control. */
export type ControlEndStyles = Readonly<Record<'leading' | 'leadingIcon' | 'trailing' | 'trailingIcon', SlotClass>>;

/** What stands inside a control that is typed in, before or after its text: the caller's own content, or an icon. */
@Component({
  selector: 'ui-control-end',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiIcon],
  host: { 'data-host': '' },
  template: `
    @let end = this.end();
    @if (content() || icon()) {
      <span [attr.data-slot]="end" [class]="styles()[end]({ class: ui()?.[end] })">
        @if (content(); as own) {
          <ng-container [ngTemplateOutlet]="own" [ngTemplateOutletContext]="{ ui: styles() }" />
        } @else if (icon(); as name) {
          @let part = end === 'leading' ? 'leadingIcon' : 'trailingIcon';
          <ui-icon [name]="name" [rootClass]="styles()[part]({ class: ui()?.[part] })" [rootAttrs]="{ 'data-slot': part }" />
        }
      </span>
    }
  `,
})
export class UiControlEnd {
  readonly end = input.required<'leading' | 'trailing'>();
  readonly styles = input.required<ControlEndStyles>();
  readonly ui = input<UiOverrides>();
  /** The slot of the control for this end. */
  readonly content = input<TemplateRef<unknown>>();
  readonly icon = input<string>();
}
