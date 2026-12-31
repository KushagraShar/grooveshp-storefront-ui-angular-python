import { Component, computed, input, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiBadge } from '@ui/badge/badge';
import type { BadgeOptions } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiDropdownMenu } from '@ui/dropdown-menu/dropdown-menu';
import type { DropdownMenuItem } from '@ui/dropdown-menu/dropdown-menu';
import { UiEmpty } from '@ui/empty/empty';
import { UiInput } from '@ui/input/input';
import type { TableColumn } from '@ui/table/table';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { ShopTime } from '@app/components/shop-time';
import { WebsideAccountAreaSection } from '@app/components/variants/webside/account-area/section';
import { WebsideAccountAreaTable } from '@app/components/variants/webside/account-area/table';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebAuthnKeys } from '@app/composables/use-web-authn-keys';
import { MESSAGES } from './list.i18n';

type PasskeyRow = {
  id: number;
  name: string;
  type: string;
  created_at: number;
  last_used_at: number | null;
  is_passwordless: boolean;
};

@Component({
  selector: 'app-webside-account2-fa-web-authn-list',
  imports: [
    ShopTime,
    UiBadge,
    UiButton,
    UiDropdownMenu,
    UiEmpty,
    UiInput,
    UiSlot,
    UiTooltip,
    WebsideAccountAreaSection,
    WebsideAccountAreaTable,
  ],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideAccount2FaWebAuthnList {
  readonly rootAttrs = input<RootAttrs>();

  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/variants/webside/Account/2Fa/WebAuthn/List', MESSAGES);

  private readonly webAuthnKeys = useWebAuthnKeys({
    renamed: () => ({ title: this.i18n.t('success.title'), color: 'success' }),
    removed: () => ({ title: this.i18n.t('success.title'), color: 'success' }),
    failed: () => this.i18n.t('error.default'),
  });

  protected readonly editId = signal<number | null>(null);
  protected readonly loading = computed(() => this.webAuthnKeys.busy() !== null);

  // Renaming edits a draft, not the row, with its own way to save it and to back out.
  protected readonly draftName = signal('');

  protected readonly columns: TableColumn<PasskeyRow>[] = [
    {
      accessorKey: 'name',
      header: this.i18n.t('name'),
    },
    {
      accessorKey: 'type',
      header: this.i18n.t('type'),
    },
    {
      accessorKey: 'created_at',
      header: this.i18n.t('ordering.created_at'),
    },
    {
      accessorKey: 'last_used_at',
      header: this.i18n.t('last_used_at'),
    },
    {
      id: 'actions',
    },
  ];

  protected readonly rows = computed((): PasskeyRow[] => {
    return this.webAuthnKeys.keys().map((key) => {
      return {
        id: key.id,
        name: key.name,
        type: key.type,
        created_at: key.created_at,
        last_used_at: key.last_used_at,
        is_passwordless: key.is_passwordless ?? false,
      };
    });
  });

  protected readonly actionItems = (row: PasskeyRow) => {
    const items: DropdownMenuItem[] = [];

    items.push({
      label: this.i18n.t('edit.title'),
      icon: 'i-heroicons-pencil-20-solid',
      class: 'cursor-pointer',
      ui: {
        itemLeadingIcon: 'text-dark dark:text-white',
      },
      onSelect: () => this.startRename(row.id, row.name),
    });

    items.push({
      label: this.i18n.t('delete.title'),
      icon: 'i-heroicons-trash-20-solid',
      class: 'cursor-pointer',
      ui: {
        itemLeadingIcon: 'text-red-500 dark:text-red-500 hover:text-red-500 hover:dark:text-red-500',
      },
      onSelect: async () => {
        this.editId.set(null);
        await this.webAuthnKeys.remove(row.id);
      },
    });

    return items.length ? [items] : [];
  };

  private startRename(id: number, name: string | undefined) {
    this.editId.set(id);
    this.draftName.set(name ?? '');
  }

  protected cancelRename() {
    this.editId.set(null);
  }

  /** The row shows the new name once the API has kept it. */
  protected async onSave(id: number) {
    if (await this.webAuthnKeys.rename(id, this.draftName())) this.editId.set(null);
  }

  protected getTypeColor(type: string) {
    const colors: Record<string, Partial<BadgeOptions['color']>> = {
      webauthn: 'primary',
      totp: 'secondary',
      recovery_codes: 'neutral',
    };
    return colors[type] || 'neutral';
  }

  protected getTypeLabel(type: string) {
    const labels: Record<string, string> = {
      webauthn: 'WebAuthn',
      totp: 'TOTP',
      recovery_codes: this.i18n.t('recovery_codes'),
    };
    return labels[type] || type;
  }
}
