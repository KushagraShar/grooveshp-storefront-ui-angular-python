import { booleanAttribute, Component, computed, Directive, input, model, output, signal, viewChild } from '@angular/core';
import { useId } from '@core/id';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { FORM_INPUT_ID } from '@ui/core/form-field';
import type { SelectItem as SelectMenuItem } from '@ui/core/select-items';
import { UiSlot } from '@ui/core/slot';
import { styleText } from '@ui/core/style-text';
import { orDefault } from '@ui/core/theme';
import { UiFieldGroup } from '@ui/field-group/field-group';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiSelectMenu } from '@ui/select-menu/select-menu';
import type { Country } from '@shared/openapi/types.gen';
import { usePhoneCountries } from '@app/composables/use-phone-countries';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { detectPhoneCountry, dialCodeLabel, normalizePhone, resolvePhoneCountry } from '@app/utils/phone';
import { extractTranslated } from '@app/utils/translate';
import { FormCountryFlag } from './country-flag';
import { MESSAGES } from './phone-input.i18n';

type PhoneCountryItem = {
  label: string;
  value: string;
  dialCode: string;
  /** What the picker's search matches besides the name. */
  searchTerms: string;
};

// The pinned group ends with a divider drawn by the last pinned row itself,
// not a `{ type: 'separator' }` item: the menu is virtualized, and every row
// is placed at an estimated fixed height, so a separator item (~9px) was
// given a full row's slot and left a row-sized gap under the pinned
// countries. A pseudo-element has no layout height. Only while the search is
// empty — a filtered list has no pinned group to divide.
const PINNED_DIVIDER = 'after:absolute after:inset-x-1 after:bottom-0 after:h-px after:bg-border';

/**
 * Draws the picker without letting it take the field's id: a control given an
 * `id` inside a `UiFormField` makes it the field's, the number then drew the
 * same one, and the label pointed at the picker (at nothing, in the server's
 * markup). The picker sets an id of its own here, and the field's stays the
 * number's; the rest of the field (its error, its events) reaches it as before.
 */
@Directive({ selector: 'ng-container[appBesideTheNumber]', providers: [{ provide: FORM_INPUT_ID, useValue: null }] })
export class BesideTheNumber {}

@Component({
  selector: 'app-form-phone-input',
  imports: [BesideTheNumber, FormCountryFlag, UiFieldGroup, UiFormField, UiIcon, UiInput, UiSelectMenu, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './phone-input.html',
})
export class FormPhoneInput {
  readonly label = input.required<string>();
  readonly name = input.required<string>();
  readonly required = input(false, { transform: booleanAttribute });

  /**
   * The form's own (delivery) country, alpha-2. The picker FOLLOWS it
   * until the shopper picks a phone country of their own — a Greek
   * mobile can receive a parcel in Cyprus, so the two are separate.
   */
  readonly followCountry = input<string | null, string | null | undefined>(null, {
    transform: orDefault<string | null>(null),
  });

  /** alpha-2 codes listed first, divided from the rest (the store's shippable countries). */
  readonly pinnedCountries = input<readonly string[], readonly string[] | undefined>([], {
    transform: orDefault<readonly string[]>([]),
  });

  readonly size = input<'xs' | 'sm' | 'md' | 'lg' | 'xl', 'xs' | 'sm' | 'md' | 'lg' | 'xl' | undefined>('md', {
    transform: orDefault<'xs' | 'sm' | 'md' | 'lg' | 'xl'>('md'),
  });

  /** The number as submitted: E.164 (``+35796123456``), or ``''`` while empty. */
  readonly modelValue = input<string, string | undefined>('', { transform: orDefault('') });
  readonly modelValueChange = output<string>();

  /**
   * The phone country the shopper chose (alpha-2); empty while the picker
   * follows ``followCountry``. Sticky once set. Also what validation reads.
   */
  readonly country = model<string>('');

  protected readonly String = String;
  protected readonly styleText = styleText;

  private readonly numberInput = viewChild<UiInput>('numberInputRef');

  protected readonly vm = setup(() => {
    // The pick as of now. The model still reads the old one until the parent has
    // rendered the new: a number written in between would take the old country's code.
    const pickedCountry = signal(this.country());
    watch(this.country, (alpha2) => {
      pickedCountry.set(alpha2);
    });
    const setPick = (alpha2: string) => {
      pickedCountry.set(alpha2);
      this.country.set(alpha2);
    };
    const { t, locale } = useStoreI18n('components/Form/PhoneInput', MESSAGES);
    const { data } = usePhoneCountries();
    const pickerId = useId();
    // The national digits as typed. Starts as the model itself: a saved number is
    // parsed once the country list is here.
    const national = signal(this.modelValue());
    const named = computed(() =>
      (data()?.results ?? [])
        .filter((country) => country.phoneCode != null)
        .map((country) => ({
          country,
          label: extractTranslated(country, 'name', locale()) ?? country.alpha2,
        })),
    );
    // The store's shippable countries first (in the order given), then the
    // rest A–Z by localized name. Shared dial codes resolve to the first here.
    // Keyed by a string: a caller passing a fresh array on every render (an
    // inline `.map()`) must not re-order ~250 rows, rebuild the items, or wake
    // anything that watches them.
    const pinnedKey = computed(() => this.pinnedCountries()!.join(','));
    const ordered = computed(() => {
      const pinnedCodes = pinnedKey() ? pinnedKey().split(',') : [];
      const pinned = pinnedCodes
        .map((alpha2) => named().find((entry) => entry.country.alpha2 === alpha2))
        .filter((entry) => entry !== undefined);
      const rest = named()
        .filter((entry) => !pinnedCodes.includes(entry.country.alpha2))
        .sort((a, b) => a.label.localeCompare(b.label, locale()));
      return { pinned, rest };
    });
    const countries = computed(() => [...ordered().pinned, ...ordered().rest].map((entry) => entry.country));
    const country = computed(
      () => resolvePhoneCountry(countries(), pickedCountry() || this.followCountry()) ?? ordered().pinned[0]?.country,
    );
    const countryName = computed(
      () => named().find((entry) => entry.country.alpha2 === country()?.alpha2)?.label ?? '',
    );
    const dialCode = computed(() => dialCodeLabel(country()));
    const e164 = computed(() => normalizePhone(national(), country()));
    // The last E.164 this component wrote. The model changing to that is our own
    // output coming back, not news: reading it as an external write re-parsed the
    // OLD number against the NEW follow country and made the picker sticky
    // (and, re-rendering the parent, looped).
    let lastEmitted = this.modelValue();
    /**
     * The ONE place the E.164 value is written. Always written, never compared
     * with `modelValue` first: that still reads the value of the last render, so a
     * number cleared and filled again in one task would look unchanged.
     */
    const write = (value: string) => {
      lastEmitted = value;
      this.modelValueChange.emit(value);
    };
    const searchTerm = signal('');
    const items = computed<SelectMenuItem[]>(() => {
      const toItem = ({ country, label }: { country: Country; label: string }): PhoneCountryItem => {
        const code = dialCodeLabel(country);
        return { label, value: country.alpha2, dialCode: code, searchTerms: `${code} ${country.alpha2}` };
      };
      const { pinned, rest } = ordered();
      const divide = pinned.length > 0 && rest.length > 0 && !searchTerm();
      return [
        ...pinned.map((entry, index) => ({
          ...toItem(entry),
          ...(divide && index === pinned.length - 1 ? { class: PINNED_DIVIDER } : {}),
        })),
        ...rest.map(toItem),
      ];
    });
    // Typing, pasting or browser autofill of ``+<code>…`` / ``00<code>…``: the
    // code names the country, so it becomes the (sticky) pick and only the
    // national digits stay in the input.
    //
    // The number is written before this returns: a form filler dispatches `input`
    // and `change` in one task and the form validates on `change`.
    const onInput = (raw: string) => {
      // The input's echo of what is put in it below.
      if (raw === national()) return;
      const detected = detectPhoneCountry(raw, countries(), country()?.alpha2);
      if (detected) setPick(detected.country.alpha2);
      // A space typed after the code ("+357 9612…") must not become the first
      // character of the number: the dial code is shown next to the input.
      national.set((detected?.national ?? raw).trimStart());
      // A stripped ``+code`` can leave the digits as they were, which no binding
      // sees: the input would keep the code.
      this.numberInput()?.modelValue.set(national());
      write(e164());
    };
    // Changing the picker keeps the digits: only the dial code in front changes,
    // and before this returns, since the picker's own `change` validates too.
    function pick(alpha2: string) {
      setPick(alpha2);
      write(e164());
    }
    // Inbound: a number written from OUTSIDE (a saved address, a reset, what was
    // typed before the page was live). Its country is a choice only when it differs
    // from the one being followed.
    const hydrate = (value: string) => {
      const detected = detectPhoneCountry(value, countries(), country()?.alpha2);
      if (!detected) {
        national.set(value);
        return;
      }
      if (detected.country.alpha2 !== this.followCountry() || pickedCountry()) {
        setPick(detected.country.alpha2);
      }
      national.set(detected.national);
    };
    watch(this.modelValue, (value) => {
      if (value === lastEmitted) return;
      hydrate(value);
      // The model holds E.164 whatever was written. The `e164` watcher alone would
      // leave "691 2345678" there when that is the number the field already had.
      // Without the list there is no code to write yet: its arrival does.
      if (country()) write(e164());
    });
    // The list arriving (once) is what lets a saved number, or a ``+code`` typed
    // before it, name its country. It reads what the field holds, not the model: a
    // national number typed without a list was written with no dial code
    // (``+69…``), which names Micronesia. Its identity is not watched: only its size.
    watch(
      () => countries().length,
      (size, previous) => {
        if (size && !previous) hydrate(national());
      },
      { immediate: true },
    );
    // What changes the number without the shopper touching the field: the followed
    // country, the list arriving, a value written from outside.
    watch(e164, write);
    return { t, pickerId, national, country, countryName, dialCode, searchTerm, items, onInput, pick };
  });
}
