import { Injectable } from '@angular/core';

/**
 * What still has to be done to a page on the server once it is complete. A component that changes an element drawn by
 * somebody else does so after a render in the browser; on the server nothing runs after a render, so it leaves a step here.
 * `app.config.server.ts` runs them before the page is written out.
 */
@Injectable({ providedIn: 'root' })
export class ServerFinish {
  private readonly steps: (() => void)[] = [];

  add(step: () => void): void {
    this.steps.push(step);
  }

  run(): void {
    for (const step of this.steps.splice(0)) step();
  }
}
