import { Component, computed, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import { resolveDesign } from '@shared/theme/design';
import type { BuilderSection } from '@shared/types/builder';
import type { AnchoredGroup } from '@shared/utils/section-groups';
import { PageSectionRenderer } from '@app/components/page-section/renderer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useTenantStore } from '@app/stores/tenant';
import { footerDockClearance } from '@app/utils/footer-dock-clearance';
import { MESSAGES } from './group-sections.i18n';

/**
 * The store's own sections over or under its header or its footer, on every
 * page: a region of their own, since they are neither the page's content nor
 * the header or footer, named for their place. Those under the footer end the
 * page, so they keep clear of the bars along the bottom of the screen where the
 * design's footer does (`footerDockClearance`).
 */
@Component({
  selector: 'app-chrome-group-sections',
  imports: [PageSectionRenderer],
  host: { 'data-host': '' },
  templateUrl: './group-sections.html',
})
export class ChromeGroupSections {
  readonly sections = input.required<readonly BuilderSection[]>();
  readonly place = input.required<`${AnchoredGroup}_${'above' | 'below'}`>();

  protected readonly footerDockClearance = footerDockClearance;
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Chrome/GroupSections', MESSAGES);
  private readonly tenantStore = useTenantStore();
  protected readonly mobileBottomNavEnabled = useStorePreference('mobileBottomNav');
  protected readonly ownsClearance = computed(() => resolveDesign(this.tenantStore.schemaName()) !== null);
}
