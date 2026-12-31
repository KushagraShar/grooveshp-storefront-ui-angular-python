import { Component } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { BuilderShell } from '@app/components/builder/shell';

// The page editor's shell: staff only, rendered in the browser, and never
@Component({
  selector: 'app-builder-page',
  imports: [BuilderShell],
  host: { 'data-host': '' },
  template: `
    @if (mounted()) {
      <app-builder-shell />
    }
  `,
})
export class BuilderPage {
  protected readonly mounted = useMounted();
}
