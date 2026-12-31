import { booleanAttribute, Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { WebsidePageHeader } from '@app/components/variants/webside/page/header';
import { WebsidePageNavbar } from '@app/components/variants/webside/page/navbar';
import { WebsideChromeAnnouncementBar } from './announcement-bar';

/** webside's header, with what a store may leave out of it or choose for it (`header_menu`). */
@Component({
  selector: 'app-webside-chrome-navbar',
  imports: [WebsideChromeAnnouncementBar, WebsidePageHeader, WebsidePageNavbar],
  host: { 'data-host': '' },
  template: `
    <!-- The operator's strip sits above the header and scrolls away; the
     header below is the sticky one. -->
    <app-webside-chrome-announcement-bar />
    <app-webside-page-header [scrollsAway]="scrollsAway()">
      <app-webside-page-navbar [hideFavourites]="hideFavourites()" />
    </app-webside-page-header>
  `,
})
export class WebsideChromeNavbar {
  readonly hideFavourites = input(false, { transform: booleanAttribute });
  readonly scrollsAway = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
