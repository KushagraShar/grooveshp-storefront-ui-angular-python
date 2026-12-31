import { Component, computed, input, model, signal, viewChild, viewChildren } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useId } from '@core/id';
import { nextRender, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { ApiErrorAlert } from '@app/components/api-error-alert';
import { useBlogQuiz } from '@app/composables/use-blog-quiz';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { BlogQuizItem } from '@app/utils/blog-quiz';
import { MESSAGES } from './quiz.i18n';

/**
 * The quiz at the end of a post (`useBlogQuiz`): all its questions together,
 * then, at once, the score, each right answer and why. One component for every
 * design: it draws with tokens, and the page that mounts it gives it its box
 * and its own sign-in dialog (`signInOpen`).
 *
 * There is no `<form>`: a button pressed before the page is live, or Enter on
 * an option, would send the answers to the server in the address.
 */
@Component({
  selector: 'app-blog-quiz',
  imports: [ApiErrorAlert, UiAttrs, UiButton, UiIcon, UiRadioGroup],
  host: { 'data-host': '' },
  templateUrl: './quiz.html',
})
export class BlogQuiz {
  readonly postId = input.required<number>();
  readonly questions = input.required<BlogQuizItem[]>();

  /** Whether the page's sign-in dialog is open. */
  readonly signInOpen = model.required<boolean>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly groupsRef = viewChildren<ElementRef<HTMLElement>>('groupsRef');
  private readonly groups = computed(() => this.groupsRef().map((one) => one.nativeElement));
  private readonly resultRef = viewChild<ElementRef<HTMLElement>>('resultRef');
  private readonly result = computed(() => this.resultRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const { t, n } = useStoreI18n('components/Blog/Quiz', MESSAGES);
    const localePath = useLocalePath();
    const id = useId();
    const { answers, unanswered, score, finished, finish, offer, reward, claim } = useBlogQuiz({
      postId: () => this.postId(),
      questions: () => this.questions(),
    });
    /** The questions still open when the reader asked for the answers, by number; it empties as they are answered. */
    const askedTooSoon = signal(false);
    const missing = computed(() =>
      askedTooSoon()
        ? this.questions().flatMap((question, index) => (unanswered().includes(question) ? [index + 1] : []))
        : [],
    );
    const showAnswers = async () => {
      askedTooSoon.set(!finish());
      await nextRender();
      if (finished()) {
        this.result()?.focus();
        return;
      }
      const first = missing()[0];
      if (first) this.groups()?.[first - 1]?.querySelector<HTMLElement>('[role="radio"]')?.focus();
    };
    /** What Django's answer means for the reader; nothing when the store gives no points after all. */
    const rewardText = computed(() => {
      const now = reward();
      if (now?.status === 'sending') return t('reward.sending');
      if (now?.status !== 'answered') return '';
      const { points, reason } = now;
      if (reason === null) return t('reward.paid', { points: n(points) }, points);
      return reason === 'loyalty_off' || reason === 'no_points' ? '' : t(`reward.${reason}`);
    });
    /**
     * A session that ended without this tab hearing of it. The quiz only says so:
     * reading the session again would sign every open tab out, and the platform
     * then takes them all, this one too, to the home page.
     */
    const signedOut = computed(() => {
      const now = reward();
      return now?.status === 'failed' && now.error.status === 401;
    });
    /** The refusal in Django's words; with no answer at all, ours: it is the connection, not the store. */
    const failure = computed(() => {
      const now = reward();
      if (now?.status !== 'failed') return null;
      const { error } = now;
      if (signedOut()) return { ...error, description: t('reward.signed_out') };
      return error.status === undefined ? { ...error, description: t('reward.no_answer') } : error;
    });
    const needsVerifiedEmail = computed(() => {
      const now = reward();
      return now?.status === 'answered' && now.reason === 'unverified_email';
    });
    // The button goes away as it is pressed: the focus moves to what stays.
    const askAgain = () => {
      this.result()?.focus();
      void claim();
    };
    // The button that opened the dialog goes away with the sign-in, so the dialog
    // has nothing to give the focus back to. It tries in a timer of its own as it
    // closes, before this one.
    watch(
      this.signInOpen,
      (open) => {
        if (!open && !offer() && finished()) setTimeout(() => this.result()?.focus());
      },
      { flush: 'post' },
    );
    return {
      t,
      n,
      localePath,
      id,
      answers,
      score,
      finished,
      offer,
      missing,
      showAnswers,
      rewardText,
      signedOut,
      failure,
      needsVerifiedEmail,
      askAgain,
    };
  });
}
