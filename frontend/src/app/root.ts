import { Component, inject } from '@angular/core';
import { announceStart } from '@core/app-context';
import { AppFailure } from '@core/error';
import { App } from './app';
import { ErrorPage } from './error';

/** The storefront, or the failure that took its place. */
@Component({
  selector: 'storefront-root',
  imports: [App, ErrorPage],
  host: { id: 'storefront', class: 'isolate block' },
  template: `
    @if (failure(); as error) {
      <app-error-page [error]="error" />
    } @else {
      <app-root />
    }
  `,
})
export class Root {
  protected readonly failure = inject(AppFailure).error;

  constructor() {
    announceStart();
  }
}
