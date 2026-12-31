import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, inject } from '@angular/core';
import { OVERLAY_HANDLE } from '../core/overlay/overlay-handle';
import type { OverlayHandle } from '../core/overlay/overlay-handle';
import { useOverlay } from '../core/overlay/use-overlay';
import type { DrawnOverlay } from '../core/overlay/use-overlay';

/** Draws the overlays opened by `useOverlay()`. `UiApp` has one. */
@Component({
  selector: 'ui-overlay-provider',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgComponentOutlet],
  host: { 'data-host': '' },
  template: `
    @for (overlay of overlays.mounted(); track overlay) {
      <ng-container [ngComponentOutlet]="overlay.component() ?? null" [ngComponentOutletInputs]="overlay.props()" [ngComponentOutletInjector]="injectorOf(overlay)" />
    }
  `,
})
export class UiOverlayProvider {
  protected readonly overlays = useOverlay();
  private readonly injector = inject(Injector);
  private readonly injectors = new WeakMap<DrawnOverlay, Injector>();

  protected injectorOf(overlay: DrawnOverlay): Injector {
    let injector = this.injectors.get(overlay);
    if (!injector) {
      const isOpen = Object.assign(overlay.isOpen.asReadonly(), {
        set: (open: boolean) => { if (!open) overlay.close(); },
      });
      const handle: OverlayHandle = {
        isOpen,
        isTaken: false,
        left: () => {
          this.injectors.delete(overlay);
          this.overlays.unmount(overlay);
        },
      };
      injector = Injector.create({ parent: this.injector, providers: [{ provide: OVERLAY_HANDLE, useValue: handle }] });
      this.injectors.set(overlay, injector);
    }
    return injector;
  }
}
