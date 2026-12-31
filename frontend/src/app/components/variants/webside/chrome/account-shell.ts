import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { useUserSession } from '@core/session';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { StorefrontAccountPage } from '@app/components/storefront/account-page';
import { WebsideUserAccountInfo } from '@app/components/variants/webside/user/account/info';
import { WebsideUserSidebar } from '@app/components/variants/webside/user/sidebar';

/**
 * The signed-in account area's frame: the account banner across the top
 * and, from `lg` up, the account sidebar beside the page. The default
 * layout mounts it on account routes for a signed-in shopper, around the
 * page.
 */
@Component({
  selector: 'app-webside-chrome-account-shell',
  imports: [NgTemplateOutlet, StorefrontAccountPage, UiAttrs, WebsideUserAccountInfo, WebsideUserSidebar],
  host: { 'data-host': '' },
  templateUrl: './account-shell.html',
})
export class WebsideChromeAccountShell {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly userSession = useUserSession();
}
