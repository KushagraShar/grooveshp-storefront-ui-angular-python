import { Component, computed, input } from '@angular/core';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';

/**
 * The header block of a form card: a round icon badge, a title, and a
 * one-line description. The one look of the store's text-entry forms, as on
 * the change-password form.
 *
 * Deliberately a header only, not a whole form wrapper. The surfaces
 * that need it differ too much below the header — the checkout step is
 * inside a multi-step flow with its own submit affordance in the
 * sidebar, the address form is a modal, contact is a standalone page —
 * so a component that owned the card, the `ui-form`, the fields AND the
 * action row would have needed an input or slot for every one of those
 * differences.
 *
 * @example
 * ```html
 * <ui-card>
 *   <ng-template uiSlot="header">
 *     <app-webside-form-card-header
 *       icon="i-heroicons-user-circle"
 *       [title]="i18n.t('title')"
 *       [description]="i18n.t('description')"
 *     />
 *   </ng-template>
 *   ...
 * </ui-card>
 * ```
 */
type BadgeColor = 'primary' | 'warning' | 'success' | 'error' | 'info' | 'neutral';

// Written out per colour rather than interpolated. Tailwind builds its
// stylesheet by SCANNING source text for complete class names, so
// `bg-${color}/10` produces a class that exists in the DOM and in no
// stylesheet — the badge would render with no background at all, and
// only for whichever colours no other component happened to use.
const BADGE_CLASSES: Record<BadgeColor, { bg: string; icon: string }> = {
  primary: { bg: 'bg-primary/10', icon: 'text-primary' },
  warning: { bg: 'bg-warning/10', icon: 'text-warning' },
  success: { bg: 'bg-success/10', icon: 'text-success' },
  error: { bg: 'bg-error/10', icon: 'text-error' },
  info: { bg: 'bg-info/10', icon: 'text-info' },
  neutral: { bg: 'bg-neutral/10', icon: 'text-neutral' },
};

@Component({
  selector: 'app-webside-form-card-header',
  imports: [UiIcon],
  host: { 'data-host': '' },
  templateUrl: './card-header.html',
})
export class WebsideFormCardHeader {
  /** Iconify name for the badge, e.g. `i-heroicons-shield-exclamation`. */
  readonly icon = input.required<string>();

  readonly title = input.required<string>();
  readonly description = input<string>();

  /**
   * Semantic colour of the badge. `primary` for ordinary forms;
   * `warning` for the ones that change security-relevant state, which
   * is what the change-password reference uses.
   */
  readonly color = input<BadgeColor, BadgeColor | undefined>('primary', {
    transform: orDefault<BadgeColor>('primary'),
  });

  protected readonly cx = cx;

  protected readonly badge = computed(() => BADGE_CLASSES[this.color()!]);
}
