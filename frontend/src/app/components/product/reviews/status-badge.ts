import { Component, computed, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import type { ReviewStatus } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './status-badge.i18n';

const MODERATION: Record<
  ReviewStatus,
  { key: string; color: 'success' | 'warning' | 'error'; icon: string; iconClass: string }
> = {
  TRUE: { key: 'published', color: 'success', icon: 'i-lucide-check', iconClass: 'text-success' },
  NEW: { key: 'in_review', color: 'warning', icon: 'i-lucide-clock', iconClass: 'text-warning' },
  FALSE: { key: 'rejected', color: 'error', icon: 'i-lucide-x', iconClass: 'text-error' },
};

/**
 * Where moderation stands for the shopper's own review: published,
 * waiting for the merchant, or refused. Absent counts as waiting, as it
 * does for a review Django has not stamped yet.
 *
 * The status colours are fills: as words they fail AA on the page's
 * ground, so the tint and the icon carry the colour and the words stay
 * `text-toned`.
 */
@Component({
  selector: 'app-product-reviews-status-badge',
  imports: [UiBadge],
  host: { 'data-host': '' },
  template: `
    <ui-badge
      [label]="i18n.t(moderation().key)"
      [icon]="moderation().icon"
      [color]="moderation().color"
      variant="subtle"
      size="sm"
      [ui]="{ base: 'text-toned', leadingIcon: moderation().iconClass }"
    />
  `,
})
export class ProductReviewsStatusBadge {
  readonly status = input<ReviewStatus>();

  protected readonly i18n = useStoreI18n('components/Product/Reviews/StatusBadge', MESSAGES);
  protected readonly moderation = computed(() => MODERATION[this.status() ?? 'NEW']);
}
