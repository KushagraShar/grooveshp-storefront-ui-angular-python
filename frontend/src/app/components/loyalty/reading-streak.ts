import { Component, computed, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { useId } from '@core/id';
import { log } from '@core/log';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { UiSwitch } from '@ui/switch/switch';
import { useApiError } from '@app/composables/use-api-error';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUserStore } from '@app/stores/user';
import { MESSAGES } from './reading-streak.i18n';

/**
 * The day's reading on the loyalty page, of every design: where the run stands,
 * what it gives, and whether the badge shows beside the shopper's comments.
 * Nothing while the store has the reward off (`streak` is null).
 *
 * It reads the summary the page's balance loads (`fetchSummary`: one key, one
 * request) and puts Django's answer to the switch back into it, unless the
 * page's language changed meanwhile: then it asks for the summary again.
 */
@Component({
  selector: 'app-loyalty-reading-streak',
  imports: [UiButton, UiCard, UiIcon, UiProgress, UiSlot, UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './reading-streak.html',
})
export class LoyaltyReadingStreak {
  protected readonly Math = Math;

  protected readonly i18n = useStoreI18n('components/Loyalty/ReadingStreak', MESSAGES);
  protected readonly localePath = useLocalePath();
  private readonly loyalty = useLoyalty();
  private readonly fetchSummary = this.loyalty.fetchSummary();
  private readonly nuxtApp = useApp();
  private readonly userStore = useUserStore();
  private readonly apiError = useApiError();
  protected readonly headingId = useId();
  protected readonly noteId = useId();
  protected readonly streak = computed(() => this.fetchSummary.data()?.streak);
  protected readonly dayCount = (count: number) => this.i18n.t('day_count', { value: this.i18n.n(count) }, count);
  protected readonly pointCount = (count: number) => this.i18n.t('point_count', { value: this.i18n.n(count) }, count);

  protected readonly progress = computed(() =>
    this.streak()
      ? this.i18n.t(
          'progress',
          { days: this.i18n.n(this.streak()!.days), target: this.i18n.n(this.streak()!.target) },
          this.streak()!.target,
        )
      : '',
  );

  protected readonly saving = signal(false);

  /** The switch stays where it is until Django answers. */
  protected async toggleBadge(showBadge: boolean) {
    if (this.saving()) return;
    this.saving.set(true);
    const askedIn = this.userStore.accountSession();
    // The app's own locale: a switch remounts the page, and this card with it.
    const askedLocale = this.nuxtApp.$i18n.locale();
    try {
      const answer = await this.loyalty.setReadingBadge(showBadge);
      // Signed out, or another account, meanwhile: the summary is not theirs.
      if (this.userStore.accountSession() !== askedIn || !answer) return;
      // The answer names the badge in the language it was asked in. `cancel`: a
      // summary already on its way may have been read before the choice was saved.
      if (this.nuxtApp.$i18n.locale() !== askedLocale) return await this.fetchSummary.refresh({ dedupe: 'cancel' });
      if (this.fetchSummary.data()) this.fetchSummary.data.set({ ...this.fetchSummary.data()!, streak: answer });
    } catch (error) {
      if (this.userStore.accountSession() !== askedIn) return;
      log.error({ action: 'loyalty:readingBadge', error });
      this.apiError.notify('loyalty:readingBadge', error, { title: this.i18n.t('badge.error') });
    } finally {
      this.saving.set(false);
    }
  }
}
