import { log } from '@core/log';
import { isClient } from '@core/platform';
import { useRequestEvent } from '@core/request';
import type { BuilderSection } from '@shared/types/builder';
import { markDegradedRender } from '@shared/utils/degraded-render';

/**
 * What a section that fails while the server draws a page leaves behind: one
 * error line, which names the store and the page, and a page
 * no cache keeps, as one whose sections could not be read. In the browser the
 * boundary hands the error to `vue:error`, which is reported already
 * (`plugins/error-reporting.ts`).
 */
export function useSectionFailure(
  section: () => Pick<BuilderSection, 'id' | 'componentType'>,
): (error: unknown) => void {
  if (isClient) return () => undefined;
  const event = useRequestEvent()!;
  return (error) => {
    log.error({
      action: 'builder:section_failed',
      store: event.context.tenant?.schemaName,
      path: event.path,
      section: section().id,
      type: section().componentType,
      error,
    });
    markDegradedRender(event);
  };
}
