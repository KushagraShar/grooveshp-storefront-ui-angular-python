import { Directive, output } from '@angular/core';
import { onMounted } from './lifecycle';

/**
 * `(hydrated)` on a component inside `@defer (…; hydrate on …)`: the part is live. It also answers for a part first
 * drawn in the browser. Never on the server.
 */
@Directive({ selector: '[hydrated]' })
export class Hydrated {
  readonly hydrated = output<void>();

  constructor() {
    onMounted(() => this.hydrated.emit());
  }
}
