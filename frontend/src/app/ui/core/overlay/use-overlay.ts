import { Injectable, signal } from '@angular/core';
import type { Type, WritableSignal } from '@angular/core';
import { injectApp } from '@core/injector';

type Props = Readonly<Record<string, unknown>>;
type LazyComponent = () => Promise<Type<unknown>>;

/** An overlay that is, or was, opened from code. `UiOverlayProvider` draws the ones that are in the page. */
export interface DrawnOverlay {
  readonly component: WritableSignal<Type<unknown> | undefined>;
  readonly props: WritableSignal<Props>;
  readonly isOpen: WritableSignal<boolean>;
  close: (value?: unknown) => void;
}

export interface OverlayController {
  /** Opens it with these props over those it was created with. The promise has what it is closed with. */
  open: (props?: Props) => Promise<unknown>;
  close: (value?: unknown) => void;
  /** Changes props while it is open. */
  patch: (props: Props) => void;
}

const isLazy = (component: Type<unknown> | LazyComponent): component is LazyComponent => !('ɵcmp' in component);

@Injectable({ providedIn: 'root' })
export class OverlayService {
  readonly mounted = signal<readonly DrawnOverlay[]>([]);

  /**
   * Prepares an overlay to be opened from code: a component whose template is a modal, a slideover or a drawer without a
   * trigger. It may be given as a function that loads it, which is called at the first opening.
   */
  create(component: Type<unknown> | LazyComponent, { props: initial = {} }: { props?: Props } = {}): OverlayController {
    let waiting: ((value: unknown) => void)[] = [];
    const overlay: DrawnOverlay = {
      component: signal(undefined),
      props: signal(initial),
      isOpen: signal(false),
      close: (value) => {
        overlay.isOpen.set(false);
        waiting.forEach(resolve => resolve(value));
        waiting = [];
      },
    };
    return {
      open: async (props) => {
        overlay.props.set({ ...initial, ...props });
        if (!overlay.component()) overlay.component.set(isLazy(component) ? await component() : component);
        overlay.isOpen.set(true);
        this.mounted.update(mounted => (mounted.includes(overlay) ? mounted : [...mounted, overlay]));
        return new Promise((resolve) => { waiting.push(resolve); });
      },
      close: overlay.close,
      patch: props => overlay.props.update(before => ({ ...before, ...props })),
    };
  }

  unmount(overlay: DrawnOverlay): void {
    this.mounted.update(mounted => mounted.filter(other => other !== overlay));
  }
}

/** Overlays opened from code instead of a template. */
export function useOverlay(): OverlayService {
  return injectApp(OverlayService);
}
