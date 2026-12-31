import { Component, input, signal } from '@angular/core';
import type * as z from 'zod';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useEmailAddresses } from '@app/composables/use-email-addresses';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './email-manage.i18n';
import { AccountSection } from './section';

/**
 * The shopper's email addresses, as the boards draw them: a section with
 * "Change email", one row per address — the primary one marked — saying
 * whether it is verified, with what can be done to it: enter or resend
 * its code, make it the primary, remove it. A new address takes the old
 * one's place once verified. The primary address can
 * be neither removed nor made primary again.
 *
 * Every change is allauth's (`useEmailAddresses`), and the list is read
 * back from it afterwards.
 */
@Component({
  selector: 'app-account-email-manage',
  imports: [AccountSection, UiBadge, UiButton, UiForm, UiFormField, UiInput, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './email-manage.html',
})
export class AccountEmailManage {
  readonly rootAttrs = input<RootAttrs>();

  protected readonly mounted = useMounted();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Account/EmailManage', MESSAGES);
    const {
      rows,
      canMakePrimary,
      busy,
      schema,
      add: addEmail,
      resend,
      enterCode,
      makePrimary,
      remove,
    } = await useEmailAddresses({
      messages: () => ({
        added: t('added'),
        resent: t('resent'),
        resendRefused: t('resend_refused'),
        madePrimary: t('made_primary'),
        removed: t('removed'),
      }),
    });
    const adding = signal(false);
    const state = reactiveState<{ email?: string }>({ email: undefined });
    async function add(event: FormSubmitEvent<z.output<typeof schema>>) {
      if (await addEmail(event.data.email)) {
        adding.set(false);
        state.email = undefined;
      }
    }
    return { t, rows, canMakePrimary, busy, schema, resend, enterCode, makePrimary, remove, adding, state, add };
  });
}
