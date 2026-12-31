import { definePlugin, onAppReady } from '@core/app-context';
import { resolveDesign } from '@shared/theme/design';
import {
  useBuilderCanvasPreview,
  useBuilderCanvasSelection,
  useBuilderSurface,
} from '@app/composables/use-builder-canvas';
import { useTenant } from '@app/composables/use-tenant';

/**
 * Starts the editor's preview on a store page drawn as its canvas
 * (`useBuilderSurface`), framed by the editor: `app/builder/canvas/bridge.ts`.
 *
 * Only once the page has hydrated (`onAppReady`): the preview replaces what
 * the server rendered, and changing it during hydration would be a mismatch.
 * The bridge is loaded only here, so no shopper's page carries it.
 */
export default definePlugin({
  name: 'builder-canvas',
  setup(nuxtApp) {
    if (useBuilderSurface() !== 'canvas' || window.parent === window) return;
    const preview = useBuilderCanvasPreview();
    const selection = useBuilderCanvasSelection();
    const design = resolveDesign(useTenant()()?.schemaName);
    onAppReady(async () => {
      const { startBuilderCanvas } = await import('@app/builder/canvas/bridge');
      startBuilderCanvas(nuxtApp, preview, selection, design);
    });
  },
});
