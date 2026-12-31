import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { defaultSlot } from '@ui/core/default-slot';
import { UiDynamic } from '@ui/core/dynamic';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { UiMain } from '@ui/main/main';
import { ChromeSkipLink } from '@app/components/chrome/skip-link';
import { useTenantStore } from '@app/stores/tenant';
import { resolveChrome } from '@app/utils/variant-registry';

@Component({
  selector: 'app-checkout-layout',
  imports: [ChromeSkipLink, NgTemplateOutlet, UiDynamic, UiMain],
  host: { 'data-host': '' },
  templateUrl: './checkout.html',
})
export class CheckoutLayout {
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);
  private readonly tenantStore = useTenantStore();

  // The checkout header resolves like every other piece of chrome: the
  // platform's unless the tenant ships its own (utils/variant-registry.ts).
  protected readonly checkoutHeader = computed(() => resolveChrome('checkout_header', this.tenantStore.schemaName()));

  // So does what stands around the page: its measure, the store's sections below it and its last line.
  protected readonly checkoutFrame = computed(() => resolveChrome('checkout_frame', this.tenantStore.schemaName()));
}
