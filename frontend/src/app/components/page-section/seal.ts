import { Component, computed, input } from '@angular/core';
import type { FeatureMarker } from '@shared/types/builder';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandGroundClass } from '@app/utils/band-ground';
import { MESSAGES } from './seal.i18n';

/** How many numerals the texts hold: as many items as a features grid takes. */
const NUMERALS = 12;

/**
 * A round seal in place of an icon: a disc in the store's primary tint with a
 * dashed ring, holding the first letter of a title or its number, a Greek
 * numeral (α΄ β΄ γ΄ …) on a Greek page. Decoration: the title says the word and
 * the list says the order, so assistive technology is told neither twice.
 */
@Component({
  selector: 'app-page-section-seal',
  host: { 'data-host': '' },
  templateUrl: './seal.html',
})
export class PageSectionSeal {
  readonly marker = input.required<FeatureMarker>();
  readonly title = input.required<string>();

  /** The item's place in its list, from 0. */
  readonly index = input.required<number>();

  protected readonly bandGroundClass = bandGroundClass;

  private readonly i18n = useStoreI18n('components/PageSection/Seal', MESSAGES);

  protected readonly text = computed(() => {
    // By the Greek rules, which drop the accent, on every page: a Greek title may stand untranslated on another one, and other letters capitalise alike.
    if (this.marker() === 'letter') return Array.from(this.title().trim())[0]?.toLocaleUpperCase('el') ?? '';
    const place = this.index() + 1;
    return place <= NUMERALS ? this.i18n.t(`numerals.${place}`) : String(place);
  });
}
