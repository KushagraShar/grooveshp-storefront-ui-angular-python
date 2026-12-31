import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SlotMap } from '../slot';
import { UiVisuallyHidden } from '../visually-hidden';
import type { Dialog } from './dialog';

/**
 * The title and the description of a dialog that shows them nowhere: it is named and described by them all the same. What
 * is missing is there but empty, so that the ids lead somewhere.
 */
@Component({
  selector: 'ui-dialog-names',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiVisuallyHidden],
  host: { 'data-host': '' },
  template: `
    @if (hidesTitle() || hidesDescription()) {
      <span uiVisuallyHidden>
        @if (hidesTitle()) {
          <h2 [id]="dialog().ids.title"><ng-container [ngTemplateOutlet]="slots()['title'] ?? null" />{{ slots()['title'] ? '' : title() }}</h2>
        }
        @if (hidesDescription()) {
          <p [id]="dialog().ids.description"><ng-container [ngTemplateOutlet]="slots()['description'] ?? null" />{{ slots()['description'] ? '' : description() }}</p>
        }
      </span>
    }
  `,
})
export class UiDialogNames {
  readonly dialog = input.required<Dialog>();
  readonly slots = input.required<SlotMap>();
  readonly title = input<string>();
  readonly description = input<string>();

  protected readonly hidesTitle = computed(() => !!this.slots()['content'] || !(this.title() || this.slots()['title']));
  protected readonly hidesDescription = computed(() => !!this.slots()['content'] || !(this.description() || this.slots()['description']));
}
