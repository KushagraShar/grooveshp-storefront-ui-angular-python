import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { UiDropdownMenu } from '@ui/dropdown-menu/dropdown-menu';
import type { DropdownMenuItem } from '@ui/dropdown-menu/dropdown-menu';
import type { OrderingOption } from '@app/types/ordering';

@Component({
  selector: 'app-webside-ordering',
  imports: [UiButton, UiDropdownMenu],
  host: { 'data-host': '' },
  templateUrl: './ordering.html',
})
export class WebsideOrdering {
  readonly orderingOptions = input.required<OrderingOption[]>();
  readonly ordering = input.required<string>();
  readonly applyOrderingQuery = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  private readonly route = useRoute();
  private readonly localePath = useLocalePath();

  protected readonly selectedOrderingLabel = computed(() => {
    if (!this.ordering?.()) return;
    const orderingOptions = this.orderingOptions() ?? [];
    const selectedOrdering = orderingOptions.find((o) => o.value === this.ordering());
    return selectedOrdering?.label;
  });

  protected readonly items = computed<DropdownMenuItem[][]>(() => {
    const dropDownItems = [];
    for (const option of this.orderingOptions()) {
      dropDownItems.push([
        {
          label: option.label,
          labelClass: option.labelClass,
          icon: option.icon,
          iconClass: option.iconClass,
          avatar: option.avatar,
          shortcuts: option.shortcuts,
          slot: option.slot,
          disabled: option.value === this.ordering(),
          class: option.class,
          onSelect: () => this.onOptionClick(option),
        },
      ]);
    }

    dropDownItems.sort((a, b) => {
      if (!a[0]) {
        return 1;
      }
      if (!b[0]) {
        return -1;
      }
      if (a[0].disabled && !b[0].disabled) {
        return -1;
      }
      if (!a[0].disabled && b[0].disabled) {
        return 1;
      }
      return a[0].label.localeCompare(b[0].label);
    });

    return dropDownItems;
  });

  private readonly onOptionClick = async (option: OrderingOption) => {
    if (!this.applyOrderingQuery()) return;
    await navigateTo(
      this.localePath({
        path: this.route.path,
        query: { ordering: option.value, category: this.route.query?.category },
      }),
    );
  };
}
