import { useAppConfig } from '@core/app-config';
import { definePlugin } from '@core/app-context';
import { useHead } from '@core/head';
import { useRequestURL } from '@core/request';
import { resolveDesign } from '@shared/theme/design';
import type { StorefrontDesign } from '@shared/theme/design';
import { isBuilderEditorPath } from '@shared/utils/builder-editor';
import { useTenant } from '@app/composables/use-tenant';
import { withUiTheme } from '@app/utils/design-theme';
import type { UiTheme } from '@app/utils/design-theme';
import { VOLT_UI } from '@app/utils/volt-theme';

/**
 * Draws the storefront in its design system — UNIVERSAL: the server run and
 * the client run set the same values, so there is no flash and no mismatch.
 *
 * The design is resolved per tenant (`resolveDesign`): every store gets
 * Groove Volt except the webside design, which must keep rendering
 * with the base stylesheet and app config it was captured against. So
 * Volt is applied per request rather than written into `ui.config.ts`
 * or the `:root` tokens:
 *
 * - `data-design` on `<html>` switches on the Volt tokens in `main.css`;
 * - the Volt component theme is laid over this request's `AppConfig`,
 *   which the next request does not see, so it never reaches another
 *   tenant's render; in the browser it is applied from the same tenant
 *   before the first drawing, so both draw the same.
 *
 * Nothing is applied without a resolved tenant — the "store not found"
 * page, and test harnesses that mount components with no tenant at
 * boot — nor on the page
 * editor (`isBuilderEditorPath`), which is drawn in the platform's look;
 * the store's design is what its preview frame shows.
 */
const DESIGN_UI: Record<StorefrontDesign, UiTheme> = {
  volt: VOLT_UI,
};

export default definePlugin({
  name: 'design',
  enforce: 'pre',
  dependsOn: ['tenant'],
  setup() {
    const design = resolveDesign(useTenant()()?.schemaName);
    if (!design || isBuilderEditorPath(useRequestURL().pathname)) return;

    useHead({ htmlAttrs: { 'data-design': design } });
    const look = useAppConfig();
    look.ui = withUiTheme(look.ui, DESIGN_UI[design]);
  },
});
