import { booleanAttribute, Component, input, viewChild } from '@angular/core';
import { UiSlot } from '@ui/core/slot';
import type { FramedPageType } from '@shared/utils/static-layout-routes';
import { PageSectionAnchorMark } from '@app/components/page-section/anchor-mark';
import { StorefrontFrameSections } from './frame-sections';

/**
 * A page inside the frame its design has for pages of its kind (the checkout's,
 * the account's, the sign-in's), or on its own (the order confirmation), and
 * below it the store's sections of `template`. The page is drawn as it is and
 * knows nothing of them. They stay as the visitor goes from one page of a
 * template to the next.
 */
@Component({
  selector: 'app-storefront-framed-page',
  imports: [PageSectionAnchorMark, StorefrontFrameSections, UiSlot],
  host: { 'data-host': '' },
  template: `
    <app-page-section-anchor-mark [section]="below()?.anchor()">
      <ng-template uiSlot="default">
        <ng-content />
      </ng-template>
    </app-page-section-anchor-mark>
    @for (key of [template()]; track key) {
      <app-storefront-frame-sections #belowRef [pageType]="template()" [bands]="bands()" [awaited]="awaited()" />
    }
  `,
})
export class StorefrontFramedPage {
  readonly template = input.required<FramedPageType>();

  /** The page has the window's width and no column of its own: so have its sections (`Storefront/SectionBands`). */
  readonly bands = input(false, { transform: booleanAttribute });

  /** The page is not there yet: its sections wait for it, in the place kept for them. */
  readonly awaited = input(false, { transform: booleanAttribute });

  /** The page stands for the anchor, which the editor's canvas marks. */
  protected readonly below = viewChild<StorefrontFrameSections>('belowRef');
}
