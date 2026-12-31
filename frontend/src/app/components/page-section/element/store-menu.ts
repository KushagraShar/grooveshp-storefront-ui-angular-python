import { Component, computed, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { NavLink } from '@shared/types/navigation';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useLinkTo } from '@app/composables/use-link-to';
import { useStoreMenuGroups } from '@app/composables/use-store-menu-groups';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementEmptyNote } from './empty-note';

/**
 * The `store_menu` element: a menu of the store (`useNavigation`, the one
 * request its header and footer make), in the page. A link to something that is
 * gone has left the menu already. A store that keeps no such menu of its own
 * has none here; the editor's preview says so.
 */
@Component({
  selector: 'app-page-section-element-store-menu',
  imports: [LinkTo, PageSectionElementEmptyNote, UiAttrs, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './store-menu.html',
})
export class PageSectionElementStoreMenu {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useI18n();
  protected readonly mark = useBuilderMark();
  private readonly linkTo = useLinkTo();
  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  private readonly groupsOf = useStoreMenuGroups();
  protected readonly footer = computed(() => this.part()?.menu === 'footer');
  protected readonly upright = computed(() => this.part()?.orientation === 'vertical');
  protected readonly groups = computed(() => (this.part() ? this.groupsOf(this.part()!) : []));
  protected readonly addressOf = ({ to, href }: NavLink) => href ?? (to ? this.linkTo(to) : undefined);
}
