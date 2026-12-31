import { computed, signal } from '@angular/core';
import { clearState, useApp, useState } from '@core/app-context';
import { refreshNuxtData } from '@core/async-data';
import { useI18n } from '@core/i18n';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import type { FormError } from '@ui/core/form-field';
import {
  BUILDER_NAVIGATION_DATA,
  BUILDER_PAGE_DATA,
  FORM_OTHER_CUSTOMER,
  STORE_FORMS_STATE,
} from '@shared/constants/builder';
import type { FormAnswerSent } from '@shared/schemas/body/form-answer';
import { shopDay } from '@shared/utils/shop-day';
import { $api } from '@app/utils/api';
import {
  storeFormAnswers,
  storeFormFilled,
  storeFormOffered,
  storeFormProblem,
  storeFormQuestions,
  storeFormSaid,
} from '@app/utils/store-form';
import type { StoreFormValue } from '@app/utils/store-form';
import type { UiPart } from '@app/utils/ui-element';
import { useApiError } from './use-api-error';
import { useFormSource } from './use-form-source';
import { useGA4 } from './use-ga4';
import { usePageHold } from './use-page-hold';
import { useShopDate } from './use-shop-date';

/** Why a form was not sent, in words, where no field of it is what is wrong. */
export interface StoreFormFailure {
  title: string;
  description?: string;
  /** The store can take no more answers this way: it is told so with the way to its contact page. */
  contact?: true;
}

type Values = Record<string, StoreFormValue>;

/** A form as a visitor left it, or has it in front of them. */
interface OpenForm {
  values: Values;
  /** What was last sent, and the id it went under. */
  attempt?: { said: string; answerId: string };
  sending: boolean;
  sent: boolean;
  failure?: StoreFormFailure;
  /** The fields Django refused, each with the answer it refused. */
  refused?: (FormError & { answer: StoreFormValue })[];
  /** Who was signed in when it was filled in; none for a guest, until they sign in. */
  customer?: number;
}

/** The store would not have room for the answer, whoever sends it. */
const FULL = 'form_answers_full';
/** The form was published again, too long ago for the one on the page to be answered. */
const CHANGED = 'form_changed';

/**
 * A form of a page while a visitor fills it in: what they gave (`values`, by
 * the id of the field), and the sending of it (`docs/builder/forms.md` in
 * Django), apart from its drawing (`PageSection/Element/Form`).
 *
 * One press is one answer, however often it is pressed: one goes at a time, and
 * the same answers go under the same id until Django says it has them, so a
 * send whose answer never came (504) is sent again without a second row.
 * Answers that were changed since go under an id of their own: Django would take
 * them for the ones it has and keep the old.
 *
 * Nothing typed is lost: a refusal leaves it, the fields a refusal names are
 * `refused`, a form that changed meanwhile is read again in place, under what was
 * typed, and a window or a page that closed opens again in the same visit as it
 * was left: what was typed with the id it went under, a send on its way, and why
 * one was refused. Django's yes ends it, whether the form is still there or not:
 * what was typed goes at once, and the thanks wait for whoever opens it next, who
 * would send it again before an empty form. So does a sign-out (`plugins/auth.ts`). It is kept in memory, never in the
 * browser's storage. A send says which customer typed it, so a tab that missed a
 * sign-out sends nothing of theirs under the next one's session: the route
 * refuses it, and it is gone from the tab.
 *
 * `unread` names the fields that show something the browser gives no value of.
 */
export function useStoreForm(
  form: () => UiPart | undefined,
  { t, unread }: { t: ReturnType<typeof useI18n>['t']; unread: () => readonly string[] },
) {
  const { locale } = useI18n();
  const { describe } = useApiError();
  const { trackLead } = useGA4();
  const { formatDate } = useShopDate();
  const nuxtApp = useApp();
  const route = useRoute();
  const source = useFormSource();
  const { user, fetch: readSession } = useUserSession();

  const id = form()?.nodeId ?? '';
  const questions = computed(() => storeFormQuestions(form()?.elements));
  const trap = signal('');

  // The browser's alone: the server has nothing to keep, and the page would carry it to everybody.
  const open = isClient
    ? useState<Record<string, OpenForm> | undefined>(STORE_FORMS_STATE, () => ({}))
    : signal<Record<string, OpenForm> | undefined>(undefined);
  // One form per page it stands on: a template's is another one on every product and post, and a page made from another holds the same ids.
  // One around the header or the footer is the same on every page: it stays in front of the visitor who goes on.
  const key = computed(() => {
    const document = source()?.document ?? '';
    return `${document}#${id}${document.startsWith('group:') ? '' : `@${route.path}`}`;
  });
  const kept = (place = key()): OpenForm => {
    open.update((current) => current ?? {});
    open()![place] ??= { values: {}, sending: false, sent: false };
    return open()![place]!;
  };
  const current = signal(kept());
  // The visitor went on: the form kept for this page, with its thanks where it was sent from here and answered meanwhile, else a new one.
  watch(
    [key, () => route.path],
    () => {
      current.set(kept());
    },
    { flush: 'sync' },
  );
  // Taken away under the visitor who signed out: it starts anew. One that was sent stays, for its thanks.
  watch(
    () => open()?.[key()],
    (left) => {
      if (!left && !current().sent) current.set(kept());
    },
    { flush: 'sync' },
  );
  // Thanked for here, so the next to open it finds a new one; and so does the page a visitor goes on to.
  watch(
    () => current().sent,
    (sent) => {
      if (sent && open()?.[key()] === current()) Reflect.deleteProperty(open()!, key());
    },
    { immediate: true, flush: 'sync' },
  );
  const values = computed(() => current().values);

  // Every field has its place from the start, where what was typed before the page was live goes (`useKeepTypedBeforeHydration`), and no choice the form no longer offers.
  watch(
    [questions, values],
    ([asked, given]) => {
      for (const { type, part } of asked) given[part.nodeId!] = storeFormOffered({ type, part }, given[part.nodeId!]);
    },
    { immediate: true, flush: 'sync' },
  );
  /** Something is filled in, whoever is looking at it by now. */
  const filled = computed(() => storeFormFilled(questions(), values()));
  usePageHold().holdWhile(() => current().sending);

  watch(
    [() => user()?.id, filled, current],
    ([customer, isFilled, form]) => {
      form.customer = isFilled ? (form.customer ?? customer) : undefined;
    },
    { immediate: true, flush: 'sync' },
  );
  /** The fields Django refused, but the ones answered anew since. */
  const refused = (): FormError[] =>
    (current().refused ?? [])
      .filter(
        ({ name, answer }) =>
          questions().some(({ part }) => part.nodeId === name) &&
          storeFormSaid({ answer }) === storeFormSaid({ answer: values()[name!] }),
      )
      .map(({ name, message }) => ({ name, message }));

  /** What Django would refuse, as `ui-form` takes it. */
  function check(): FormError[] {
    const today = shopDay(new Date());
    const halfGiven = unread();
    return questions().flatMap((item) => {
      if (halfGiven.includes(item.part.nodeId!))
        return [
          { name: item.part.nodeId!, message: t(`problem.${item.type === 'input_time' ? 'half_time' : 'half_date'}`) },
        ];
      const problem = storeFormProblem(item, values()[item.part.nodeId!], today);
      if (!problem) return [];
      const { code, limit } = problem;
      const said =
        item.type === 'input_date' && limit !== undefined ? formatDate(limit, { dateStyle: 'long' }) : (limit ?? '');
      return [
        {
          name: item.part.nodeId!,
          message: t(`problem.${code}`, { limit: said }, typeof limit === 'number' ? limit : 1),
        },
      ];
    });
  }

  /** The sections of the page and around the header and the footer read again: a page is cached for everybody, what this asks is not. */
  const readAgain = () =>
    refreshNuxtData(
      Object.keys(nuxtApp.payload.data).filter(
        (key) => key.startsWith(BUILDER_PAGE_DATA) || key.startsWith(BUILDER_NAVIGATION_DATA),
      ),
    );

  /** Sends it. What comes of it is kept with the form, for whoever opens it again. */
  async function send(): Promise<void> {
    const from = source();
    // The one that is sent and the page it stood on, whatever stands here when its answer comes.
    const mine = current();
    const place = key();
    if (mine.sending || mine.sent) return;
    mine.failure = undefined;
    mine.refused = undefined;
    if (!from) {
      mine.failure = { title: t('preview') };
      return;
    }
    const answers = storeFormAnswers(questions(), mine.values);
    const said = storeFormSaid(answers);
    if (mine.attempt?.said !== said) mine.attempt = { said, answerId: crypto.randomUUID() };
    const body: FormAnswerSent = {
      ...from,
      answerId: mine.attempt.answerId,
      form: id,
      locale: locale(),
      path: route.path,
      values: answers,
      trap: trap(),
      customer: mine.customer ?? null,
    };
    mine.sending = true;
    try {
      await $api('/api/forms/answers', { method: 'POST', body });
      mine.values = {};
      mine.attempt = undefined;
      mine.sent = true;
    } catch (error) {
      const described = describe(error, { title: t('failed') });
      if (described.code === FORM_OTHER_CUSTOMER) {
        clearState(STORE_FORMS_STATE);
        // A tab that knew another customer is loaded anew by this (`plugins/auth.ts`).
        await readSession();
        // Where the form stands, whoever has it open by now: the window it was sent from may have closed.
        kept(place).failure = { title: t('other.title'), description: t('other.description') };
        return;
      }
      mine.refused = described.fieldErrors.flatMap(({ name, message }) => {
        const field = name.replace(/^values\./, '');
        return questions().some(({ part }) => part.nodeId === field)
          ? [{ name: field, message, answer: mine.values[field] }]
          : [];
      });
      if (described.code === CHANGED) await readAgain();
      if (mine.refused.length === 0) {
        mine.failure =
          described.code === CHANGED
            ? { title: t('changed.title'), description: t('changed.description') }
            : {
                title: described.title,
                description: described.unanswered ? t('again') : described.description,
                ...(described.code === FULL && { contact: true }),
              };
      }
      return;
    } finally {
      mine.sending = false;
    }
    try {
      trackLead();
    } catch {
      // The answer is kept: a tag that fails must not say otherwise.
      log.warn('forms', 'Could not report a sent form to GA4');
    }
  }

  return {
    key,
    questions,
    values,
    filled,
    trap,
    check,
    refused,
    send,
    sending: computed(() => current().sending),
    sent: computed(() => current().sent),
    failure: computed(() => current().failure),
  };
}
