import { Component, input } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import { useDesignPart } from '@app/composables/use-design-part';
import { useRecentlyViewed } from '@app/composables/use-recently-viewed';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { MESSAGES } from './recently-viewed.i18n';

/**
 * The products this visitor was just looking at.
 *
 * The history lives in localStorage, so the band is client-only by
 * construction — and it must decide for ITSELF whether there is
 * anything to show, because a band that paints its ground and its
 * padding around an empty rail is a blank screenful on every
 * first-time visitor.
 *
 * How they are drawn is the design's (`recently_viewed`, `resolvePart`).
 *
 * Gated by the store's `recentlyViewed` preference
 * (`TenantConfig.preferences`), which every render already has.
 */
@Component({
  selector: 'app-page-section-recently-viewed',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './recently-viewed.html',
})
export class PageSectionRecentlyViewed {
  readonly heading = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/PageSection/RecentlyViewed', MESSAGES);
  protected readonly recentlyViewedEnabled = useStorePreference('recentlyViewed');
  protected readonly recentlyViewed = useRecentlyViewed();
  protected readonly band = useDesignPart('recently_viewed');
}
