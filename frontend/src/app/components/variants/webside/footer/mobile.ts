import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAccordion } from '@ui/accordion/accordion';
import type { AccordionItem } from '@ui/accordion/accordion';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { WebsideMerchantIdentity } from '@app/components/variants/webside/merchant-identity';
import { WithdrawalLink } from '@app/components/withdrawal-link';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useFooterLinks } from '@app/composables/use-footer-links';
import { pathLocation } from '@app/utils/route';
import { WebsideFooterHoursBadge } from './hours-badge';
import { WebsideFooterLegal } from './legal';

@Component({
  selector: 'app-webside-footer-mobile',
  imports: [
    UiAccordion,
    UiAttrs,
    UiButton,
    UiSlot,
    WebsideFooterHoursBadge,
    WebsideFooterLegal,
    WebsideMerchantIdentity,
    WithdrawalLink,
  ],
  host: { 'data-host': '' },
  templateUrl: './mobile.html',
})
export class WebsideFooterMobile {
  readonly hideHours = input(false, { transform: booleanAttribute });
  readonly hidePayments = input(false, { transform: booleanAttribute });
  readonly rootAttrs = input<RootAttrs>();

  protected readonly pathLocation = pathLocation;

  protected readonly localePath = useLocalePath();
  protected readonly footerLinks = useFooterLinks();
  protected readonly mark = useBuilderMark();

  // A click on a column's bar picks the column on the editor's preview and opens
  // nothing, so there every panel starts open and its links can be picked too.
  protected readonly onCanvas = useBuilderSurface() === 'canvas';

  // The label alone, as the board draws the bars: no leading icon.
  protected readonly items = computed<AccordionItem[]>(() =>
    this.footerLinks.columns().map((column) => ({ label: column.label })),
  );

  protected readonly openOnCanvas = computed(() =>
    this.onCanvas ? this.items().map((_, index) => String(index)) : undefined,
  );
}
