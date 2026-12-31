import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WEEK_DAY_KEYS } from '@shared/utils/business-hours';
import type { WeekDayKey } from '@shared/utils/business-hours';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useBusinessHours } from '@app/composables/use-business-hours';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useMerchantIdentity } from '@app/composables/use-merchant-identity';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreOffices } from '@app/composables/use-store-offices';
import { bandGroundClass } from '@app/utils/band-ground';
import { PageSectionButton } from './button';
import { MESSAGES } from './contact-panel.i18n';

/**
 * The contact band: the phone as the headline, the email under it, the
 * address and the hours beside, and one button to the contact page, on a tint
 * of the store's primary colour unless the section chooses another ground.
 *
 * Nothing but the copy and the button is a prop. The phone and email are the merchant's
 * published identity (what `Contact/MethodsCard` prints), the address is
 * the first of the store's public offices (`STORE_OFFICES`, what the
 * footer prints) and the hours are the `BUSINESS_HOURS` setting, so the
 * band cannot disagree with them. A piece the store has not published is
 * left out, with its label. `eyebrow`, `heading`, `body` and `hint` are
 * the section's own copy. `subjects` and `responseTime` belong to the
 * form variant and are not read.
 *
 * The button to the contact page is the `primaryButton` part
 * (`useButtonElement`): the large neutral button with an arrow while the
 * merchant chooses neither its colour nor its style.
 *
 * Consecutive days with the same hours print as one range ("Δευτέρα –
 * Παρασκευή"), and a closed day prints nothing.
 */
@Component({
  selector: 'app-page-section-contact-panel',
  imports: [PageSectionButton],
  host: { 'data-host': '' },
  templateUrl: './contact-panel.html',
})
export class PageSectionContactPanel {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly body = input<string>();
  readonly hint = input<string>();

  /** The `button` part (`contact_panel`'s `static`). */
  readonly primaryButton = input<ButtonElementProps>();

  /** Left out, the primary tint. */
  readonly surface = input<'default' | 'muted' | 'ink'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly i18n = useStoreI18n('components/PageSection/ContactPanel', MESSAGES);
  protected readonly mark = useBuilderMark();
  private readonly localePath = useLocalePath();
  private readonly merchantIdentity = useMerchantIdentity();
  private readonly storeOffices = useStoreOffices();
  private readonly businessHours = useBusinessHours();
  private readonly buttonElement = useButtonElement();

  protected readonly write = computed(() =>
    this.buttonElement(
      this.primaryButton(),
      { color: 'neutral', variant: 'solid', size: 'xl' },
      { label: this.i18n.t('write'), to: this.localePath('contact') },
    ),
  );

  protected readonly phone = computed(() => this.merchantIdentity.identity()?.phone?.trim() ?? '');
  protected readonly email = computed(() => this.merchantIdentity.identity()?.email?.trim() ?? '');

  /** The `tel:` target: dialable characters only, the way the number is dialled. */
  protected readonly phoneHref = computed(() => `tel:${this.phone().replace(/[^\d+]/g, '')}`);

  private readonly address = computed(() => {
    const office = this.storeOffices.offices()[0];
    if (!office) return [];
    return [
      [office.street, office.area].filter(Boolean).join(', '),
      [office.postal, office.city].filter(Boolean).join(' '),
    ].filter(Boolean);
  });

  private readonly hours = computed(() => {
    if (!this.businessHours.schedule()) return [];

    const runs: { first: WeekDayKey; last: WeekDayKey; span: string }[] = [];
    for (const day of WEEK_DAY_KEYS) {
      const entry = this.businessHours.schedule()![day];
      if (!entry) continue;
      const span = `${entry.opens} – ${entry.closes}`;
      const previous = runs.at(-1);
      const continues =
        previous?.span === span && WEEK_DAY_KEYS.indexOf(previous.last) === WEEK_DAY_KEYS.indexOf(day) - 1;
      if (previous && continues) previous.last = day;
      else runs.push({ first: day, last: day, span });
    }

    return runs.map((run) => ({
      days:
        run.first === run.last
          ? this.i18n.t(`days.${run.first}`)
          : `${this.i18n.t(`days.${run.first}`)} – ${this.i18n.t(`days.${run.last}`)}`,
      span: run.span,
    }));
  });

  protected readonly facts = computed(() =>
    [
      { key: 'address', label: this.i18n.t('address'), lines: this.address() },
      { key: 'hours', label: this.i18n.t('hours'), lines: this.hours().flatMap((run) => [run.days, run.span]) },
    ].filter((fact) => fact.lines.length),
  );

  protected readonly ground = computed(() => bandGroundClass(this.surface() ?? 'primary'));

  protected readonly hasContent = computed(
    () => !!(this.heading() || this.phone() || this.email() || this.facts().length),
  );
}
