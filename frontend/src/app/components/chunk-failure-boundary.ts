import { Component } from '@angular/core';
import { ErrorCapture } from '@core/error-capture';
import { useChunkFailureBoundary } from '@app/composables/use-chunk-failure-boundary';

/**
 * Goes inside a `app-error-boundary` whose message is about something else, a
 * payment for example: a script the connection dropped is no failure of what it
 * holds, so the boundary never hears of it and the rest of it stays
 * (`useChunkFailureBoundary`).
 */
@Component({
  selector: 'app-chunk-failure-boundary',
  host: { 'data-host': '' },
  providers: [ErrorCapture],
  template: ` <ng-content /> `,
})
export class ChunkFailureBoundary {
  constructor() {
    useChunkFailureBoundary();
  }
}
