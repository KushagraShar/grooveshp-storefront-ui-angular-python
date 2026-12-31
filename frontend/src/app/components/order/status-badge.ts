import { Component, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import type { ClassValue } from '@ui/core/tv';
import type { OrderStatus } from '@shared/openapi/types.gen';
import { orderStatusColor } from '@app/utils/order-status';

/**
 * An order's status as a pill: Django's own translated label
 * (`statusDisplay`) on the tint `orderStatusColor` gives the status.
 */
@Component({
  selector: 'app-order-status-badge',
  imports: [UiBadge],
  host: { 'data-host': '' },
  template: `
    <ui-badge [label]="label()" [color]="orderStatusColor(status())" variant="soft" [rootClass]="rootClass()" />
  `,
})
export class OrderStatusBadge {
  readonly status = input<OrderStatus>();
  readonly label = input.required<string>();
  readonly rootClass = input<ClassValue>();

  protected readonly orderStatusColor = orderStatusColor;
}
