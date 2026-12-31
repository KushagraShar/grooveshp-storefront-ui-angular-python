import { useApp } from '@core/app-context';
import { isServer } from '@core/platform';
import { defineGuard } from '@core/routing/navigation';
import { navigationTargetOf } from '@app/utils/client-errors';

/**
 * Record the page a navigation is heading for before the app's other route
 * middleware runs (it is first in `guard-table.ts`), so a browser error raised
 * by a middleware or by the new page's setup names that page
 * (`app/plugins/error-reporting.ts`).
 */
export default defineGuard((to) => {
  if (isServer) return;
  navigationTargetOf(useApp()).start(to);
});
