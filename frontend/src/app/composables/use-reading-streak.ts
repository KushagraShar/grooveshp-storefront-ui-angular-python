import { useState } from '@core/app-context';
import { log } from '@core/log';
import { isServer } from '@core/platform';
import { useUserSession } from '@core/session';
import { shopDay } from '@shared/utils/shop-day';
import { statusOf } from '@app/utils/api-error';
import { useBuilderSurface } from './use-builder-canvas';
import { useLoyalty } from './use-loyalty';
import { useLoyaltySettings } from './use-loyalty-settings';
import { useSignedIn } from './use-signed-in';

/** What this tab has told the store: for which account, and for which of the shop's days. */
interface ReportedReading {
  account?: number;
  day?: string;
}

/**
 * Counts an article the shopper has read for the store's daily reading reward.
 *
 * Only for a signed-in customer of a store that gives points for it, and only
 * from their browser: the session is the one there is when the article has been
 * read, waited for where it is not known yet (`useSignedIn`), never what a
 * cached page was drawn with. Once for each of the shop's days in a tab. A
 * refusal (403, 404) stands for that day, so an address verified meanwhile
 * counts from the next; any other failure is tried again with the next
 * article. The reader is told nothing: the loyalty page shows the streak.
 *
 * Call it in a setup, before the first `await`; `report` when an article has
 * been read.
 */
export function useReadingStreak() {
  const { user } = useUserSession();
  const signedIn = useSignedIn();
  // Asks nothing of a store without the loyalty feature.
  const { reportReadingDay } = useLoyalty();
  const settings = useLoyaltySettings();
  // The editor's preview and a share link are no reader's visit.
  const builderSurface = useBuilderSurface();
  const reported = useState<ReportedReading>('reading-streak', () => ({}));

  async function report(): Promise<void> {
    if (isServer || builderSurface) return;
    if (!settings()?.streakPoints) return;
    if (!(await signedIn())) return;
    const account = user()?.id;
    if (account === undefined) return;

    const day = shopDay(Date.now());
    if (reported().account === account && reported().day === day) return;
    // Noted before it is sent, so a second article read meanwhile sends nothing.
    reported.set({ account, day });
    try {
      await reportReadingDay();
    } catch (error) {
      const status = statusOf(error);
      // The day's note stays for a refusal, and for another account that may
      // be reading by now.
      if (status !== 403 && status !== 404 && reported().account === account) {
        reported.set({ account });
      }
      log.warn({ action: 'loyalty:readingStreak', status, error });
    }
  }

  return { report };
}
