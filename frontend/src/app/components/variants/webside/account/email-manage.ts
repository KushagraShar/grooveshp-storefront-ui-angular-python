import { Component, computed, input } from '@angular/core';
import type * as z from 'zod';
import { useI18n } from '@core/i18n';
import { asyncSetup, useMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiDropdownMenu } from '@ui/dropdown-menu/dropdown-menu';
import type { DropdownMenuItem } from '@ui/dropdown-menu/dropdown-menu';
import { UiIcon } from '@ui/icon/icon';
import type { TableColumn } from '@ui/table/table';
import type { AllAuthEmailAddress } from '@shared/openapi-allauth/types.gen';
import { DynamicForm } from '@app/components/dynamic-form/dynamic-form';
import { WebsideAccountAreaSection } from '@app/components/variants/webside/account-area/section';
import { WebsideAccountAreaTable } from '@app/components/variants/webside/account-area/table';
import { useEmailAddresses } from '@app/composables/use-email-addresses';
import type { DynamicFormSchema } from '@app/types/form';

@Component({
  selector: 'app-webside-account-email-manage',
  imports: [DynamicForm, UiButton, UiDropdownMenu, UiIcon, UiSlot, WebsideAccountAreaSection, WebsideAccountAreaTable],
  host: { 'data-host': '' },
  templateUrl: './email-manage.html',
})
export class WebsideAccountEmailManage {
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();

  protected readonly state = asyncSetup(async () => {
    const { t } = useI18n();
    const {
      rows: data,
      canMakePrimary,
      busy,
      schema: emailFormZodSchema,
      add: addEmail,
      resend: emailVerificationRequest,
      enterCode,
      makePrimary: markAsPrimaryEmail,
      remove: removeEmail,
    } = await useEmailAddresses({
      messages: () => ({
        added: t('email.added'),
        resent: t('email.verification_requested'),
        resendRefused: t('email.resend_refused'),
        madePrimary: t('email.marked_as_primary'),
        removed: t('email.removed'),
      }),
    });
    const loading = computed(() => busy() !== null);
    const formSchema = computed(
      () =>
        ({
          fields: [
            {
              label: t('email.title'),
              name: 'email',
              as: 'input',
              rules: emailFormZodSchema.shape.email,
              ui: {
                root: 'w-full',
              },
              autocomplete: 'email',
              readonly: false,
              required: true,
              placeholder: t('email.title'),
              condition: () => true,
              disabledCondition: () => false,
              type: 'email',
            },
          ],
        }) as const satisfies DynamicFormSchema,
    );
    async function onAddEmail(values: z.infer<typeof emailFormZodSchema>) {
      await addEmail(values.email);
    }
    const columns: TableColumn<AllAuthEmailAddress>[] = [
      {
        accessorKey: 'email',
        header: t('email.title'),
      },
      {
        accessorKey: 'verified',
        header: t('verified'),
      },
      {
        accessorKey: 'primary',
        header: t('primary'),
      },
      {
        id: 'actions',
      },
    ];
    const actionItems = (row: { email: string; verified: boolean; primary: boolean }): DropdownMenuItem[][] => {
      const items: DropdownMenuItem[] = [];
      if (!row.primary) {
        items.push({
          label: t('email.mark_as_primary'),
          icon: 'i-heroicons-star-20-solid',
          onSelect: () => markAsPrimaryEmail(row.email),
        });
        items.push({
          label: t('email.remove'),
          icon: 'i-heroicons-trash-20-solid',
          onSelect: () => removeEmail(row.email),
        });
      }
      if (!row.verified) {
        items.push({
          label: t('email.enter_code'),
          icon: 'i-heroicons-key-20-solid',
          onSelect: () => enterCode(row.email),
        });
        items.push({
          label: t('email.request_verification'),
          icon: 'i-heroicons-envelope-20-solid',
          onSelect: () => emailVerificationRequest(row.email),
        });
      }
      return items.length ? [items] : [];
    };
    return { t, data, canMakePrimary, loading, formSchema, onAddEmail, columns, actionItems };
  });
}
