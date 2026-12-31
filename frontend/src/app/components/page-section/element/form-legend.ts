import { booleanAttribute, Component, input } from '@angular/core';
import { useBuilderMark } from '@app/composables/use-builder-mark';

/** A question of a store's form whose answers are all in sight: its words, whether it must be answered, and the line under them. */
@Component({
  selector: 'app-page-section-element-form-legend',
  host: { 'data-host': '' },
  template: `
    <span [attr.data-builder-text]="mark.text('/label')" class="wrap-anywhere">{{ label() }}</span>
    @if (required()) {
      <span [attr.aria-hidden]="spoken() ? undefined : 'true'" class="font-normal text-toned">
        ({{ required()! }})</span
      >
    }
    @if (description()) {
      <span
        [attr.data-builder-text]="mark.text('/description')"
        class="block font-normal whitespace-pre-line text-toned"
        >{{ description()! }}</span
      >
    }
  `,
})
export class PageSectionElementFormLegend {
  readonly label = input.required<string>();
  readonly description = input<string>();

  /** The word for it, where it must be answered. */
  readonly required = input<string>();

  /** Its control tells a screen reader nothing of that, so the word is read too. */
  readonly spoken = input(false, { transform: booleanAttribute });

  protected readonly mark = useBuilderMark();
}
