import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { setup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { UiDynamic } from '@ui/core/dynamic';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useProductFavouriteToggle } from '@app/composables/use-product-favourite-toggle';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { useUserStore } from '@app/stores/user';
import type { ProductButtonAction } from '@app/utils/button-action';
import { extractTranslated } from '@app/utils/translate';
import { resolvePart } from '@app/utils/variant-registry';
import { MESSAGES } from './add-to-favourites.i18n';

/**
 * A section's button that saves a product to the shopper's favourites, or
 * takes it off them: the heart's own behaviour (`useProductFavouriteToggle`),
 * a guest's sign-in in the store's design included. It draws nothing itself
 * (`PageSection/Button`) but that sign-in.
 */
@Component({
  selector: 'app-page-section-action-add-to-favourites',
  imports: [NgTemplateOutlet, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './add-to-favourites.html',
})
export class PageSectionActionAddToFavourites {
  readonly action = input.required<ProductButtonAction>();

  /** The merchant's words, or none. */
  readonly label = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/PageSection/Action/AddToFavourites', MESSAGES);
    const { user } = useUserSession();
    const { getFavouriteIdByProductId } = useUserStore();
    const signIn = resolvePart('sign_in', useTenantStore().schemaName());
    const { isLoading, drawnFavouriteId, toggle, signInOpen } = useProductFavouriteToggle({
      productId: () => this.action().product.id,
      userId: () => user()?.id,
      favouriteId: () => getFavouriteIdByProductId(this.action().product.id),
      t,
      onDeleted: () => undefined,
    });
    const text = computed(() => this.label() || t('label'));
    const name = computed(() => extractTranslated(this.action().product, 'name', locale()));
    const pressed = computed(() => Boolean(drawnFavouriteId()));
    return { signIn, isLoading, toggle, signInOpen, text, name, pressed };
  });
}
