import { Component, computed, input, output } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiSelectMenu } from '@ui/select-menu/select-menu';
import { usePublicPromotions } from '@app/composables/use-public-promotions';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './offer-picker.i18n';

/**
 * One of the store's public offers that have a code
 * (`GET /api/promotions`, the same list the page reads), found by its name or
 * its code: a code that is not advertised cannot be put on a page.
 */
@Component({
  selector: 'app-builder-offer-picker',
  imports: [UiButton, UiIcon, UiSelectMenu, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './offer-picker.html',
})
export class BuilderOfferPicker {
  /** The id of the offer chosen, or none. */
  readonly value = input.required<number | undefined>();

  readonly disabled = input.required<boolean>();

  readonly update = output<number>();

  protected readonly i18n = useStoreI18n('components/Builder/OfferPicker', MESSAGES);
  protected readonly publicPromotions = usePublicPromotions();
  private readonly items = computed(() =>
    (this.publicPromotions.data() ?? []).flatMap(({ id, name, code }) =>
      code ? [{ label: name, description: code, value: id }] : [],
    ),
  );

  /** The chosen offer ended, is no longer listed or lost its code: a publish that still names it is refused. */
  protected readonly gone = computed(
    () =>
      this.publicPromotions.status() === 'success' &&
      this.value() !== undefined &&
      !this.items().some(({ value }) => value === this.value()),
  );

  /** An offer the list does not name (gone, or not read yet) is shown by its id, so it never reads as nothing chosen. */
  protected readonly shown = computed(() =>
    this.value() === undefined || this.items().some(({ value }) => value === this.value())
      ? this.items()
      : [
          { label: this.i18n.t('offer', { id: this.value()! }), description: '', value: this.value()! },
          ...this.items(),
        ],
  );
}
