import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useMediaQuery } from '@core/browser';
import { countTo } from '@core/collections';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import type { ResolvedImage } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useLinkTo } from '@app/composables/use-link-to';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { readyImage } from '@app/utils/builder-image';
import { PageSectionBand } from './band';
import { MESSAGES } from './trust-badges.i18n';

/** How often the moving row repeats its badges: enough that a wide screen never shows its end. */
const MARQUEE_COPIES = 4;

/**
 * The row of reassurances a shop puts near the top or the end of a
 * page: how you pay, who delivers, and — for a store that answers
 * agents — that it is agent-readable.
 *
 * A STRIP, not a grid: one row that the eye reads in a line. On a desk
 * it is one white bar with the reassurances spread across it; on a
 * phone each is a pill, and the row scrolls sideways under the thumb
 * (with the snap points a swipe expects) instead of wrapping into
 * three uneven rows, which is how five badges laid out at 390px on
 * the demo store — 1, 2 and 2. It sits close under the hero, so it
 * carries only a top margin.
 *
 * `kind: 'ai'` is gated on the tenant's agent-commerce flag rather than
 * on the operator's word, so a store cannot advertise a surface it does
 * not serve.
 */
@Component({
  selector: 'app-page-section-trust-badges',
  imports: [ImgWithFallback, NgTemplateOutlet, PageSectionBand, UiAttrs, UiIcon, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './trust-badges.html',
})
export class PageSectionTrustBadges {
  readonly heading = input<string>();

  readonly items = input<
    Array<{
      kind: 'payment' | 'shipping' | 'ai' | 'custom';
      label: string;
      image?: ResolvedImage;
      icon?: string;
      href?: string;
      nodeId?: string;
    }>
  >();

  readonly marquee = input(false, { transform: booleanAttribute });
  readonly surface = input<'default' | 'muted'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly countTo = countTo;
  protected readonly BAND_TEXTS = BAND_TEXTS;
  protected readonly cx = cx;
  protected readonly MARQUEE_COPIES = MARQUEE_COPIES;

  protected readonly i18n = useStoreI18n('components/PageSection/TrustBadges', MESSAGES);

  protected readonly mark = useBuilderMark();
  protected readonly linkTo = useLinkTo();
  private readonly tenantStore = useTenantStore();

  protected readonly visible = computed(() =>
    (this.items() ?? [])
      .filter((item) => item.kind !== 'ai' || this.tenantStore.agentCommerceEnabled())
      .map((item) => ({ ...item, picture: readyImage(item.image) })),
  );

  private readonly wide = useMediaQuery('(min-width: 64rem)');

  /**
   * Whether the row itself takes the keyboard, as WCAG's scrollable-region rule
   * asks: it scrolls (below `lg`; the server, which does not know the width,
   * draws it so) and no badge in it is a link.
   */
  protected readonly takesFocus = computed(() => !this.wide() && !this.visible().some((item) => Boolean(item.href)));
}
