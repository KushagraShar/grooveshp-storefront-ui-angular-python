import { Component, computed, input } from '@angular/core';
import { UiIcon } from '@ui/icon/icon';

@Component({
  selector: 'app-form-country-flag',
  imports: [UiIcon],
  host: { 'data-host': '' },
  templateUrl: './country-flag.html',
})
export class FormCountryFlag {
  /** ISO 3166-1 alpha-2 code, either case. */
  readonly alpha2 = input.required<string>();

  // `i-circle-flags:xx` is built from data, so no source scan can see it:
  // the flags reach the page by name, like every icon (`ui-icon`).
  protected readonly icon = computed(() => `i-circle-flags:${this.alpha2().toLowerCase()}`);
}
