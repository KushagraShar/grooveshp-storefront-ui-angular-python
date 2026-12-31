import { computed, signal } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import { useElementSize } from '@core/browser';
import type { ElementTarget } from '@core/browser';
import { writableComputed } from '@core/reactivity';
import { BUILDER_CANVAS_CLOSE_ATTRIBUTE } from '@shared/constants/builder-editor';
import type { NavLink } from '@shared/types/navigation';
import { useBuilderCanvasPreview, useBuilderCanvasSelection, useBuilderSurface } from './use-builder-canvas';
import { useBuilderMark } from './use-builder-mark';

/**
 * Whether a design's phone menu is open. The visitor opens it with its button.
 * On the editor's preview a press picks and opens nothing, so there it is open
 * for as long as the menu itself or one of the entries it lists (`links`) is
 * picked, as a window is while something in it is (`Element/Opener`), and only
 * at a width that shows its button: a menu that follows the header lists the
 * nodes of the header's own bar.
 */
export function usePhoneMenuOpen(
  button: ElementTarget,
  links: Signal<NavLink[] | null>,
): WritableSignal<boolean> {
  if (useBuilderSurface() !== 'canvas') return signal(false);
  const picked = useBuilderCanvasSelection();
  const preview = useBuilderCanvasPreview();
  const { width } = useElementSize(button, undefined, { box: 'border-box' });
  return writableComputed({
    get: () => {
      const node = picked()?.node;
      return (
        node !== undefined &&
        width() > 0 &&
        (node === preview()?.navigation.nodes?.mobile || !!links()?.some(({ nodeId }) => nodeId === node))
      );
    },
    // The pick alone decides: what closes it for a visitor does not here.
    set: () => {},
  });
}

/**
 * The panel of a phone menu that lies over the page (`ui-slideover`), as the
 * editor's preview needs it: it leaves the page behind it to be pressed and
 * takes no focus. While it is open, a press in it picks the store's phone menu,
 * or the header it follows, and its closing button the header, which closes it.
 * `node` is the store's phone menu, for a panel that is part of the header.
 */
export function usePhoneMenuPanel(open: Signal<boolean>) {
  const mark = useBuilderMark();
  const preview = useBuilderCanvasPreview();
  const onCanvas = useBuilderSurface() === 'canvas';
  const nodes = computed(() => (onCanvas && open() && preview()?.navigation.nodes) || {});
  const keepFocus = (event: Event) => {
    event.preventDefault();
  };
  return {
    node: computed(() => nodes().mobile),
    panel: computed(() =>
      onCanvas
        ? {
            modal: false,
            transition: false,
            content: {
              ...mark({ nodeId: nodes().mobile ?? nodes().header }),
              onOpenAutoFocus: keepFocus,
              onCloseAutoFocus: keepFocus,
            },
          }
        : {},
    ),
    close: computed(() =>
      onCanvas && open() ? { ...mark({ nodeId: nodes().header }), [BUILDER_CANVAS_CLOSE_ATTRIBUTE]: '' } : {},
    ),
  };
}
