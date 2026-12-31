import { Component, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import { provideFollowsBand } from '@app/composables/use-band-flow';

/**
 * One section of an open run (`WebsidePageBandRun`), telling it whether a band
 * of the run is right above it (`provideFollowsBand`). No element of its own.
 */
@Component({
  selector: 'app-webside-page-band-run-item',
  host: { 'data-host': '' },
  providers: [ContextNode],
  template: `
    @if (vm()) {
      <ng-content />
    }
  `,
})
export class WebsidePageBandRunItem {
  readonly followsBand = input.required<boolean>();

  protected readonly vm = setup(() => {
    provideFollowsBand(this.followsBand());
    return {};
  });
}
