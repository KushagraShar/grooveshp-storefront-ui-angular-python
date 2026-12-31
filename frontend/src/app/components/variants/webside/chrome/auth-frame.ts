import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { authPanelTagline } from '@shared/utils/auth-panel';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { StorefrontAuthPage } from '@app/components/storefront/auth-page';
import { useStoreSettings } from '@app/composables/use-store-settings';

/**
 * Webside's frame for the sign-in, sign-up and re-authentication pages: the
 * store's `AUTH_PANEL` photo, with its line over the foot, beside the page
 * from `lg` up. Below `lg` the page stands alone.
 *
 * It shows what the store configured and nothing else: no photo, no panel
 * (the page keeps the whole row); no line, a photo alone. The photo is
 * decorative, so the page's own heading stays the page's one `<h1>`.
 */
@Component({
  selector: 'app-webside-chrome-auth-frame',
  imports: [ImgWithFallback, NgTemplateOutlet, StorefrontAuthPage, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './auth-frame.html',
})
export class WebsideChromeAuthFrame {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly cx = cx;

  private readonly storeSettings = useStoreSettings();
  private readonly i18n = useI18n();
  protected readonly photo = computed(() => this.storeSettings.authPanel()?.imageUrl || '');

  protected readonly tagline = computed(() =>
    this.storeSettings.authPanel() ? authPanelTagline(this.storeSettings.authPanel()!, this.i18n.locale()) : '',
  );
}
