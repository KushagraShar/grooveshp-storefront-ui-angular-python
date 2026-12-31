import { Component, computed, ElementRef, input, model, output, signal, viewChild } from '@angular/core';
import * as z from 'zod';
import { unrefElement } from '@core/browser';
import { useId } from '@core/id';
import { nextRender, setup } from '@core/lifecycle';
import { log } from '@core/log';
import { reactiveState, watch, writableComputed } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiDynamic } from '@ui/core/dynamic';
import { orDefault } from '@ui/core/theme';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInputRating } from '@ui/input-rating/input-rating';
import { UiModal } from '@ui/modal/modal';
import { UiTextarea } from '@ui/textarea/textarea';
import { useToast } from '@ui/toast/use-toast';
import type { Product, ProductReviewDetail } from '@shared/openapi/types.gen';
import { requestIdOf } from '@shared/utils/error';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductReviewsStatusBadge } from '@app/components/product/reviews/status-badge';
import { useApiError } from '@app/composables/use-api-error';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { $api } from '@app/utils/api';
import { DIALOG_UI } from '@app/utils/dialog';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { resolveTranslated } from '@app/utils/translate';
import { MESSAGES } from './review.i18n';

const RATE_WORDS = ['bad', 'bad', 'poor', 'poor', 'fair', 'fair', 'good', 'good', 'very_good', 'perfect'] as const;

/** Big enough for a thumb, small enough for five across a 320 px sheet. */
const RATING_UI = {
  item: 'size-13',
  icon: 'size-13',
  indicator: 'data-[state=active]:text-(--ui-rating)',
  emptyIcon: 'text-(--ui-border-accented)',
};

const sheetUi = {
  content: 'max-h-[92dvh]',
  container: 'gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]',
  title: 'font-display text-xl font-bold',
  description: 'sr-only',
  body: 'flex flex-col gap-4',
  footer: 'flex-row flex-wrap items-center gap-2 border-t border-default pt-4',
};

/**
 * "Write a review" — the sheet a product's review button opens, for a
 * new review and for the shopper's existing one alike: a bottom sheet on
 * a phone, a dialog from `sm` up.
 *
 * The rating is five stars in half steps, which is the model's 1–10
 * scale as a reader counts it: three and a half stars is a 7. Each star
 * is 52 px, so a phone's thumb lands on one; a half is its left or right
 * side. The review has no title and no verification mark because the
 * model has neither (PLAN F5).
 *
 * Reviews are moderated: a new review starts as NEW and shows once the
 * merchant approves it, and an edit sends a published one back to
 * approval. The sheet says so before the shopper sends, and the toast
 * after says where the review stands (the status Django answers with).
 * Delete is a quiet link that asks once more.
 *
 * An edit sends only what the shopper changed: Django checks a review again
 * when its words or its stars change, and takes a box turned on as a new
 * choice.
 *
 * One box asks to be told when the store answers. It is the consent the
 * email rests on, so it is never ticked beforehand, its text is locked
 * (`shared/constants/locked-texts.ts`), an edit shows what was chosen, and a
 * tick that was not saved is forgotten as the sheet closes.
 */
@Component({
  selector: 'app-product-review',
  imports: [
    ImgWithFallback,
    ProductReviewsStatusBadge,
    UiAlert,
    UiButton,
    UiCheckbox,
    UiDynamic,
    UiForm,
    UiFormField,
    UiInputRating,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './review.html',
})
export class ProductReview {
  readonly userProductReview = input<ProductReviewDetail | null, ProductReviewDetail | null | undefined>(null, {
    transform: orDefault<ProductReviewDetail | null>(null),
  });
  readonly userHadReviewed = input<boolean | null, boolean | null | undefined>(null, {
    transform: orDefault<boolean | null>(null),
  });
  readonly product = input.required<Pick<Product, 'id' | 'mainImagePath'>>();
  readonly productName = input.required<string>();
  readonly open = model<boolean>(false);

  readonly addExistingReview = output<ProductReviewDetail>();
  readonly updateExistingReview = output<ProductReviewDetail>();
  readonly deleteExistingReview = output<ProductReviewDetail>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly RATING_UI = RATING_UI;
  protected readonly sheetUi = sheetUi;
  protected readonly UiDrawer = UiDrawer;
  protected readonly UiModal = UiModal;

  private readonly keepButton = viewChild('keepButtonRef', { read: ElementRef<HTMLElement> });

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/Product/Review', MESSAGES);
    const tenantStore = useTenantStore();
    const toast = useToast();
    const { notify } = useApiError();
    const { isMobile } = useDevice();
    const schema = z.object({
      comment: z
        .string()
        .min(10, { error: t('validation.min', { min: 10 }) })
        .max(1000, { error: t('validation.max', { max: 1000 }) }),
      // The model's 1..10; 0 is "not rated yet".
      rate: z
        .number()
        .min(1, { error: t('validation.required') })
        .max(10, { error: t('validation.max_value', { max: 10 }) }),
    });
    type Schema = z.output<typeof schema>;
    /** The shopper's review as the form has it, or an empty form, and the language its words are written in. */
    const fieldsOf = (review: ProductReviewDetail | null | undefined) => {
      const written = resolveTranslated(review, 'comment', locale(), [tenantStore.defaultLocale()]);
      return { comment: written?.value ?? '', language: written?.locale ?? locale(), rate: Number(review?.rate) || 0 };
    };
    /** What the form was filled from: whatever differs from it, the shopper changed. */
    let filledFrom = fieldsOf(this.userProductReview());
    const state = reactiveState<Partial<Schema>>({ comment: filledFrom.comment, rate: filledFrom.rate });
    /** The language of the words in the form: of the review they came from, or of the page they were begun on. */
    let language = filledFrom.language;
    // The review is asked for anew each time the sheet opens. It fills what the
    // shopper has not touched, and leaves what they have begun.
    watch(
      () => this.userProductReview(),
      (review) => {
        const latest = fieldsOf(review);
        if (state.comment === filledFrom.comment) {
          state.comment = latest.comment;
          language = latest.language;
        }
        if (state.rate === filledFrom.rate) state.rate = latest.rate;
        filledFrom = latest;
      },
    );
    /** What the shopper chose since the sheet opened; until they do, the box shows what their review has. */
    const chosenNotice = signal<boolean | undefined>(undefined);
    const storedNotice = computed(() => this.userProductReview()?.notifyOnAnswer ?? false);
    const notifyOnAnswer = writableComputed({
      get: () => chosenNotice() ?? storedNotice(),
      set: (value: boolean) => {
        chosenNotice.set(value);
      },
    });
    /** Stars as the shopper sets them; the model stores twice that. */
    const stars = writableComputed({
      get: () => (state.rate ?? 0) / 2,
      set: (value: number) => {
        state.rate = Math.round(value * 2);
      },
    });
    const rateWord = computed(() => {
      const rate = state.rate ?? 0;
      return rate > 0 ? t(`rating.${RATE_WORDS[rate - 1]}`) : '';
    });
    const submitting = signal(false);
    const confirmingDelete = signal(false);
    // The dialog opens on the review as it stands, not on a half-finished
    // confirmation from the last time.
    watch(this.open, (isOpen) => {
      if (isOpen) confirmingDelete.set(false);
      else chosenNotice.set(undefined);
    });
    // The button that was pressed leaves with the question it answers, so
    // focus goes to the safe choice rather than to the page behind the sheet.
    watch(confirmingDelete, async (asking) => {
      if (!asking) return;
      await nextRender();
      unrefElement(this.keepButton)?.focus();
    });
    // The submit button sits in the footer, outside the <form>: the `form`
    // attribute ties it to the form, so a click and Enter in a field are one
    // native submit.
    const formId = useId();
    const translationsOf = (comment: string, language: string) => ({ translations: { [language]: { comment } } });
    /** The box, only when the shopper turned it: Django keeps the stored choice of an edit that does not name it. */
    const changedNotice = () => (notifyOnAnswer() === storedNotice() ? {} : { notifyOnAnswer: notifyOnAnswer() });
    const createReview = async (event: Schema) => {
      try {
        const created = await $api('/api/products/reviews', {
          method: 'POST',
          body: {
            product: this.product().id,
            ...translationsOf(event.comment, locale()),
            rate: event.rate,
            ...changedNotice(),
          },
        });
        filledFrom = { ...event, language: locale() };
        this.addExistingReview.emit(created);
        toast.add({ title: t('add.success'), color: 'success' });
        this.open.set(false);
      } catch (error) {
        log.error({ action: 'review:create', error, requestId: requestIdOf(error) });
        // A refusal for a product never bought carries the code
        // `must_have_purchased`; the reason is mapped from it, not from text.
        notify('review:create', error, { title: t('add.error') });
      }
    };
    const updateReview = async (event: Schema) => {
      if (!this.userProductReview()) return;
      try {
        const updated = await $api(`/api/products/reviews/${this.userProductReview()!.id}`, {
          method: 'PATCH',
          body: {
            // Under their own language: the page's may be another.
            ...(event.comment !== filledFrom.comment && translationsOf(event.comment, language)),
            ...(event.rate !== filledFrom.rate && { rate: event.rate }),
            ...changedNotice(),
          },
        });
        filledFrom = { ...event, language };
        this.updateExistingReview.emit(updated);
        // An edit goes back to approval; say so when it did.
        toast.add({
          title: updated.status === 'NEW' ? t('update.success_pending') : t('update.success'),
          color: 'success',
        });
        this.open.set(false);
      } catch (error) {
        log.error({ action: 'review:update', error, requestId: requestIdOf(error) });
        notify('review:update', error, { title: t('update.error') });
      }
    };
    const deleteReview = async () => {
      const review = this.userProductReview();
      if (!review) return;
      submitting.set(true);
      try {
        await $api(`/api/products/reviews/${review.id}`, { method: 'DELETE' });
        filledFrom = fieldsOf(null);
        state.rate = filledFrom.rate;
        state.comment = filledFrom.comment;
        this.deleteExistingReview.emit(review);
        toast.add({ title: t('delete.success'), color: 'success' });
        this.open.set(false);
      } catch (error) {
        log.error({ action: 'review:delete', error, requestId: requestIdOf(error) });
        notify('review:delete', error, { title: t('delete.error') });
      } finally {
        submitting.set(false);
        confirmingDelete.set(false);
      }
    };
    const onSubmit = async (event: FormSubmitEvent<Schema>) => {
      submitting.set(true);
      try {
        if (this.userHadReviewed()) await updateReview(event.data);
        else await createReview(event.data);
      } finally {
        submitting.set(false);
      }
    };
    const modalUi = {
      ...DIALOG_UI,
      content: 'max-w-140',
      description: 'sr-only',
    };
    const heading = computed(() => (this.userHadReviewed() ? t('update_review') : t('write_review')));
    return {
      t,
      isMobile,
      schema,
      state,
      notifyOnAnswer,
      stars,
      rateWord,
      submitting,
      confirmingDelete,
      formId,
      deleteReview,
      onSubmit,
      modalUi,
      heading,
    };
  });
}
