import { Component, computed } from '@angular/core';
import { useEventListener } from '@core/browser';
import { asyncSetup } from '@core/lifecycle';
import { isClient, isServer } from '@core/platform';
import { setResponseStatus, useRequestEvent } from '@core/request';
import { useRoute } from '@core/routing/router';
import { UiAlert } from '@ui/alert/alert';
import { UiDynamic } from '@ui/core/dynamic';
import { UiEmpty } from '@ui/empty/empty';
import { UiIcon } from '@ui/icon/icon';
import { previewReadFailed } from '@shared/utils/builder-editor';
import { layoutRecordKind } from '@shared/utils/static-layout-routes';
import { useBuilderSharePreview } from '@app/composables/use-builder-canvas';
import { useBuilderPreviewRecord } from '@app/composables/use-builder-preview-record';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { builderShareBody } from '@app/utils/builder-share';
import { resolvePage } from '@app/utils/variant-registry';
import { MESSAGES } from './token.i18n';

// The share route's two refusals mean this link shows nothing: 404 (Django's
// `preview_link_expired` or `page_not_published`) and 400 (a token or page with
// a shape no link has). Both get the expired state, with a 404. Anything else,
// a 422 for a Django answer that broke the contract included, is a failure of
// ours or Django's: "unavailable, try again", with a 503.
const LINK_REFUSALS: ReadonlySet<number> = new Set([400, 404]);

@Component({
  selector: 'app-builder-preview-token-page',
  imports: [UiAlert, UiDynamic, UiEmpty, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './token.html',
})
export class BuilderPreviewTokenPage {
  protected readonly state = asyncSetup(async (scope) => {
    const { t, locale } = useStoreI18n('pages/_builder-preview/[token]', MESSAGES);
    const route = useRoute();
    const tenantStore = useTenantStore();
    const token = String(route.params.token);
    const page = String(route.params.page);
    // Chrome gives a page that was left back as it stood: the link is asked for again, since it may be revoked by now.
    if (isClient) {
      useEventListener(window, 'pageshow', ({ persisted }) => {
        if (persisted) window.location.reload();
      });
    }
    // A template the page of every record draws (a product, a blog post) is drawn
    // on the store's newest, by the store's own body for it, which asks for the
    // record it draws.
    const recordKind = layoutRecordKind(page);
    const { record, status: recordStatus, refresh: refreshRecord, loaded } = useBuilderPreviewRecord(recordKind);
    const { data: preview, error } = useBuilderSharePreview(token, page, locale());
    /** What a section shows could not be read: an empty place there is not what was shared. */
    const readFailed = computed(() => !!preview() && previewReadFailed(preview()!));
    const gone = computed(() => error() !== undefined && error()! !== null);
    const refused = computed(() => LINK_REFUSALS.has(error()?.status ?? 0));
    const body = computed(() => builderShareBody(page, record()));
    const component = computed(() => resolvePage(body().key, tenantStore.schemaName()));
    await loaded;
    // The record such a template is shown on is still being read (a retry), could
    // not be read, or the store has none: a failure says so and offers another
    // try, and only a list read in full says there is none.
    const findingRecord = computed(
      () => recordKind !== undefined && (recordStatus() === 'pending' || recordStatus() === 'idle'),
    );
    const recordFailed = computed(() => recordKind !== undefined && recordStatus() === 'error');
    const noRecord = computed(() => recordKind !== undefined && recordStatus() === 'success' && !record());
    if (isServer && (gone() || recordFailed())) {
      scope(() => setResponseStatus(useRequestEvent()!, refused() ? 404 : 503));
    }
    return {
      t,
      recordKind,
      refreshRecord,
      readFailed,
      gone,
      refused,
      body,
      component,
      findingRecord,
      recordFailed,
      noRecord,
    };
  });
}
