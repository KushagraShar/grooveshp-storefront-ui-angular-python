import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { parseDate } from '@internationalized/date';
import type { CalendarDate } from '@internationalized/date';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { useI18n } from '@core/i18n';
import { reactiveState, watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { useToast } from '@ui/toast/use-toast';
import { defaultSelectOptionChoose } from '@shared/constants/index';
import { SHOP_TIME_ZONE } from '@shared/constants/shop-time';
import type { Country } from '@shared/openapi/types.gen';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@app/i18n/locales';
import { $api } from '@app/utils/api';
import { isPlausiblePhone, resolvePhoneCountry } from '@app/utils/phone';
import { extractTranslated } from '@app/utils/translate';
import { useApiFormErrors } from './use-api-form-errors';
import type { ApiErrorForm } from './use-api-form-errors';
import { useChangeUsername } from './use-change-username';
import { useCountryRegions } from './use-country-regions';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import { usePhoneCountries } from './use-phone-countries';
import { useRegionFromPostcode } from './use-region-from-postcode';
import { useUserLanguage } from './use-user-language';

/**
 * What the API accepts as a handle (`UsernameUpdateRequest`, Django's
 * `UsernameValidator`: `^[\w.@+#-]+\Z`). Python's `\w` is Unicode, so a
 * Greek handle is valid; JavaScript's `\w` is ASCII only, hence the
 * letter and number classes.
 */
const USERNAME_PATTERN = /^[\p{L}\p{N}_.@+#-]+$/u;

/**
 * The account's settings form, apart from its drawing
 * (`Account/SettingsForm` and the tenants' own): the profile (name,
 * email, phone, address, birth day, language), the username, and the
 * country with the regions it has.
 *
 * The username is its own request, made before the profile is saved and
 * only when it changed (Django rejects a taken one; its reason, a 409
 * "Username already taken.", is toasted as it is). An empty one keeps the
 * current handle. A drawing that has no username field leaves it as it
 * was, so nothing is sent.
 *
 * The phone is optional (`UserAccount.phone` is blank) but, when present,
 * passes the same plausibility check checkout applies, against the country
 * picked in the phone field (it follows this form's own country until
 * then). Saved, the session is read again, and a changed language switches
 * the interface (`useUserLanguage`).
 *
 * `t` is the drawing's, for its own labels; `form` is its `ui-form`, for the
 * errors Django names. Call it where `await` is allowed: the countries and
 * the user's regions are read before it returns.
 */
export async function useSettingsForm(options: {
  form: Signal<ApiErrorForm | null | undefined>;
  t: ReturnType<typeof useI18n>['t'];
}) {
  const { t } = options;
  const { locale } = useApp().$i18n;
  const { user, fetch } = useUserSession();
  const { changeUsername } = useChangeUsername();
  const { setLanguage } = useUserLanguage();
  const toast = useToast();
  const { reportFailure } = useApiFormErrors(options.form, { fields: () => Object.keys(schema.shape) });

  const userId = user()?.id;

  const selectPlaceholder = computed(() => t('form.select_placeholder'));

  const schema = z.object({
    email: z.email({
      error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.email.valid')),
    }),
    firstName: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .max(255, {
        error: t('validation.max', { max: 255 }),
      }),
    lastName: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .max(255, {
        error: t('validation.max', { max: 255 }),
      }),
    // Empty keeps the current handle; a new one goes through the
    // dedicated change-username request, which rejects a taken one.
    username: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .max(30, {
        error: t('validation.max', { max: 30 }),
      })
      .refine((value) => !value || USERNAME_PATTERN.test(value), {
        error: t('form.username_invalid'),
      }),
    // Optional in Django (UserAccount.phone is blank=True) but when
    // present it must pass the same plausibility check the checkout
    // applies, against the country picked in the phone field (it follows
    // this form's own country until then — see ``formCountry``).
    phone: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .refine(
        (value) =>
          !value || isPlausiblePhone(value, resolvePhoneCountry(countries()?.results, phonePick()) ?? formCountry()),
        { error: t('validation.phone.invalid') },
      ),
    city: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .max(255, {
        error: t('validation.max', { max: 255 }),
      }),
    zipcode: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .max(255, {
        error: t('validation.max', { max: 255 }),
      }),
    address: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .max(255, {
        error: t('validation.max', { max: 255 }),
      }),
    place: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .max(255, {
        error: t('validation.max', { max: 255 }),
      })
      .optional(),
    birthDate: z.preprocess(
      (input) => {
        if (typeof input === 'string' || input instanceof Date) {
          const date = new Date(input);
          return isNaN(date.getTime()) ? undefined : date;
        }
        return undefined;
      },
      z
        .date({
          error: (issue) =>
            issue.input === undefined ? t('validation.date.required_error') : t('validation.date.invalid_type_error'),
        })
        .optional(),
    ),
    country: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .default(defaultSelectOptionChoose)
      .optional(),
    region: z
      .string({
        error: (issue) => (issue.input === undefined ? t('validation.required') : t('validation.string.invalid')),
      })
      .default(defaultSelectOptionChoose)
      .optional(),
    languageCode: z
      .enum(SUPPORTED_LOCALES, {
        error: () => t('validation.string.invalid'),
      })
      .default(DEFAULT_LOCALE),
  });

  type Schema = z.output<typeof schema>;

  /** The language field's value for the account's saved language. */
  const savedLanguage = () =>
    (SUPPORTED_LOCALES as readonly string[]).includes(user()?.languageCode ?? '')
      ? (user()!.languageCode as (typeof SUPPORTED_LOCALES)[number])
      : DEFAULT_LOCALE;

  // The country picked in the phone field; empty while it follows the form's.
  const phonePick = signal('');

  const state = reactiveState<Partial<Schema>>({
    email: user()?.email || '',
    firstName: user()?.firstName || '',
    lastName: user()?.lastName || '',
    username: user()?.username || '',
    // Stored as E.164 (e.g. "+306912345678"); the phone field parses it back
    // into its country picker and the national digits.
    phone: user()?.phone || '',
    city: user()?.city || '',
    zipcode: user()?.zipcode || '',
    address: user()?.address || '',
    place: user()?.place || '',
    // Mirrors `calendarDate` (the watch at the end), which holds the saved day.
    birthDate: undefined,
    country: user()?.country || defaultSelectOptionChoose,
    region: user()?.region || defaultSelectOptionChoose,
    languageCode: savedLanguage(),
  });
  useKeepTypedBeforeHydration(state);

  // The header's switch saves a language while the form is open: the field
  // follows it, unless the shopper picked another one here.
  watch(savedLanguage, (saved, previous) => {
    if (state.languageCode === previous) state.languageCode = saved;
  });

  // Every country with a dial code, unpaginated (the shared phone source):
  // the account's country is not a delivery address, so it is not limited to
  // what the store ships to. (The default page holds 12 rows.)
  const countriesRequest = usePhoneCountries();
  const { data: countries } = countriesRequest;

  // The form's own (live) country field, falling back to the first listed
  // country while it's still the unselected placeholder: what the phone field
  // follows, and what validates the phone until a country is picked in it.
  // Referenced by the ``phone`` refine above; the closure resolves it lazily
  // at validation time, by when this is already initialised.
  //
  // A plain ref updated via watch() — not a computed reading
  // state.country directly — because a computed's initializer touching
  // state (typed Partial<Schema>) closes a cycle back through the
  // schema's own phone refine (schema -> formCountry -> state ->
  // Schema -> schema, TS2456). Explicitly typing this ref breaks it: the
  // watch callback below still reads state.country, but that's a
  // separate statement, not part of formCountry's own type.
  const formCountry = signal<Country | undefined | undefined>(undefined);
  watch(
    () => state.country,
    (newCountry) => {
      formCountry.set(
        resolvePhoneCountry(countries()?.results, newCountry !== defaultSelectOptionChoose ? newCountry : undefined, {
          fallbackToFirst: true,
        }),
      );
    },
  );

  const languageOptions = computed(() => {
    const names = new Intl.DisplayNames([locale()], { type: 'language' });
    return SUPPORTED_LOCALES.map((code) => ({
      label: names.of(code) ?? code,
      value: code,
    }));
  });

  const isSubmitting = signal(false);

  // Django's birth date is a plain 'YYYY-MM-DD' day. Parse it as one:
  // `new Date('YYYY-MM-DD')` is UTC midnight, the day before west of UTC.
  const calendarDate = signal<CalendarDate | null | undefined>(user()?.birthDate ? parseDate(user()!.birthDate!) : null);

  const countryOptions = computed(() => {
    const options =
      countries()?.results?.map((country) => {
        const countryName = extractTranslated(country, 'name', locale());
        return {
          label: countryName,
          value: country.alpha2,
        };
      }) || [];

    return [
      {
        label: selectPlaceholder(),
        value: defaultSelectOptionChoose,
        disabled: true,
      },
      ...options,
    ];
  });

  const { regions, regionsRequest, retryRegions } = useCountryRegions(() =>
    state.country === defaultSelectOptionChoose ? undefined : state.country,
  );

  useRegionFromPostcode(
    state,
    () => formCountry(),
    () => regions()?.results,
  );

  const regionOptions = computed(() => {
    const options =
      regions()?.results?.map((region) => {
        const regionName = extractTranslated(region, 'name', locale());
        return {
          label: regionName,
          value: region.alpha,
        };
      }) || [];

    return [
      {
        label: selectPlaceholder(),
        value: defaultSelectOptionChoose,
        disabled: true,
      },
      ...options,
    ];
  });

  const onCountryChange = (payload: string | undefined) => {
    if (!payload) return;
    state.country = String(payload);
    // Back to the saved country is back to its region too: the list that would
    // offer it again may be down, and saving without it would clear it.
    state.region = (payload === user()?.country && user()!.region) || defaultSelectOptionChoose;
  };

  const onSubmit = async (event: FormSubmitEvent<Schema>) => {
    isSubmitting.set(true);

    const values = { ...event.data };

    // A country counts without its region (none picked, or the list could
    // not be read); the saved region is another country's then, so it goes.
    const country = values.country === defaultSelectOptionChoose ? undefined : values.country;
    const region = values.region === defaultSelectOptionChoose ? null : values.region;

    if (!userId) {
      isSubmitting.set(false);
      return;
    }

    // The saved language, not the page's: an address can name another one, and
    // saving something else must not switch the page.
    const previousLanguage = savedLanguage();
    const nextLanguage = values.languageCode || DEFAULT_LOCALE;

    // The username is saved (and the session read again) whatever the
    // profile save below does, or a failed save would leave the old name
    // and the next submit would ask for the same change (409, taken).
    if (
      values.username &&
      values.username !== user()?.username &&
      !(await changeUsername(userId, values.username, t('form.error')))
    ) {
      isSubmitting.set(false);
      return;
    }

    try {
      await $api(`/api/user/account/${userId}`, {
        method: 'PUT',
        body: {
          email: values.email,
          firstName: values.firstName,
          lastName: values.lastName,
          phone: values.phone,
          city: values.city,
          zipcode: values.zipcode,
          address: values.address,
          place: values.place,
          // Serialize the picked day straight from the timezone-agnostic
          // CalendarDate — its toString() yields 'YYYY-MM-DD' directly. Never go
          // via Date.toISOString(), which converts local midnight to UTC and
          // shifts the day back for UTC+ timezones (e.g. Europe/Athens),
          // compounding one day per save.
          birthDate: calendarDate() ? calendarDate()!.toString() : null,
          country,
          region: country ? region : undefined,
          languageCode: nextLanguage,
        },
      });
    } catch (error) {
      // ofetch rejects on a 4xx/5xx; rethrown, it would reach the app's error
      // handler as an app error.
      await reportFailure('account:update', error, { title: t('form.error') });
      isSubmitting.set(false);
      return;
    }

    await fetch();
    if (nextLanguage !== previousLanguage) {
      // setLanguage keeps UI locale, i18n cookie, and Django's stored
      // language_code in sync; the PUT above already wrote the new value,
      // so this call only flips the UI locale (the subsequent PATCH is a
      // no-op when stored === code).
      await setLanguage(nextLanguage);
    }
    toast.add({
      title: t('form.success'),
      color: 'success',
    });
    isSubmitting.set(false);
  };

  watch(
    calendarDate,
    (newVal) => {
      if (newVal) {
        state.birthDate = newVal.toDate(SHOP_TIME_ZONE);
      } else {
        state.birthDate = undefined;
      }
    },
    { immediate: true },
  );

  // Everything that registers with the component is above; only now wait.
  await Promise.all([countriesRequest, regionsRequest]);
  formCountry.set(resolvePhoneCountry(countries()?.results, user()?.country, { fallbackToFirst: true }));

  return {
    schema,
    state,
    isSubmitting,
    phonePick,
    formCountry,
    calendarDate,
    languageOptions,
    countryOptions,
    regionOptions,
    retryRegions,
    onCountryChange,
    onSubmit,
  };
}
