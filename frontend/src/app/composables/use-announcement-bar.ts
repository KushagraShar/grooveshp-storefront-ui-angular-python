import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useI18n } from '@core/i18n';
import {
  announcementLead,
  announcementShortText,
  announcementText,
  announcementTexts,
  announcementTokens,
  fillAnnouncementTokens,
  missingAnnouncementTokens,
} from '@shared/utils/announcement-bar';
import type { AnnouncementTokenValues } from '@shared/utils/announcement-bar';
import { parseDispatchCutoff } from '@app/utils/delivery';
import { useFreeShippingInfo } from './use-free-shipping-info';
import { useStoreSettings } from './use-store-settings';

/**
 * THE reader for the operator's announcement bar, shared by every design's
 * strip: the typed `announcementBar` Django serves on `/settings/public`,
 * its wording for the visitor's locale, and the id a dismissal is
 * remembered against.
 *
 * `bar` is `null` when there is none or it is switched off: a bar is
 * chrome, so a design renders nothing then.
 *
 * The wording may name live figures (`{freeShippingThreshold}`,
 * `{dispatchCutoff}`, `shared/utils/announcement-bar.ts`). They are filled in
 * here, so the server render and the browser print the same sentence, and a
 * bar that names a figure the store has no value for is `null` too: neither
 * a hole nor a raw `{token}` reaches a visitor.
 *
 * The bar is on every page, so a figure is read only when some wording of
 * the bar names it. That is decided when the composable runs, with the
 * other reads of the settings already in the render (the settings are part
 * of the page before the chrome draws), and the read starts then, before
 * anything is awaited.
 */
export function useAnnouncementBar() {
  const { $i18n } = useApp();
  const { locale } = useI18n();
  const { announcementBar, values } = useStoreSettings();

  const named = announcementBar()?.enabled ? announcementTokens(announcementTexts(announcementBar()!)) : [];
  const freeShipping = named.includes('freeShippingThreshold') ? useFreeShippingInfo() : null;

  // The figures that have a value now; a figure with none is left out.
  const figures = computed<AnnouncementTokenValues>(() => {
    const threshold = freeShipping?.data()?.minThreshold;
    const cutoff = parseDispatchCutoff(values()?.dispatchCutoff);
    return {
      ...(threshold && threshold > 0 && { freeShippingThreshold: $i18n.n(threshold, 'currency') }),
      ...(cutoff && { dispatchCutoff: cutoff }),
    };
  });

  const enabled = computed(() => (announcementBar()?.enabled ? announcementBar()! : null));

  // The wording this visitor sees; a missing figure in it hides the bar.
  const shown = computed(() => {
    const value = enabled();
    if (!value) return [];
    return [announcementText(value, locale()), announcementShortText(value, locale())];
  });

  const bar = computed(() =>
    enabled() && missingAnnouncementTokens(shown(), figures()).length === 0 ? enabled()! : null,
  );

  const text = computed(() => (bar() ? fillAnnouncementTokens(announcementText(bar()!, locale()), figures()) : ''));

  // The phone's wording, when the operator wrote one; the bar is a single
  // line and a phone has less of it.
  const shortText = computed(() =>
    bar() ? fillAnnouncementTokens(announcementShortText(bar()!, locale()), figures()) : '',
  );

  // The sentence's lead, when it opens with the phone's wording: what a
  // design may set in bold, since a phone shows the bar as that alone.
  const lead = computed(() => announcementLead(text(), shortText()));

  // Dismissal is remembered against this id, so a merchant re-shows the
  // bar to everyone by changing it. Without one `ui-banner` does not
  // persist anything, which is the right default for an unversioned bar.
  const bannerId = computed(() => (bar()?.dismissible === false ? undefined : bar()?.id));

  return { bar, text, shortText, lead, bannerId };
}
