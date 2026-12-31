import { Component, computed, signal } from '@angular/core';
import { getLocalTimeZone, now, toCalendarDateTime, toZoned } from '@internationalized/date';
import type { CalendarDateTime } from '@internationalized/date';
import { watch } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCheckboxGroup } from '@ui/checkbox-group/checkbox-group';
import { UiChip } from '@ui/chip/chip';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInputDate } from '@ui/input-date/input-date';
import { UiModal } from '@ui/modal/modal';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiTextarea } from '@ui/textarea/textarea';
import { useToast } from '@ui/toast/use-toast';
import { evaluateContrastRules } from '@shared/builder/contrast-rules';
import { themeContrastRulesFor } from '@shared/builder/document-roots';
import { BUILDER_THEME_DOCUMENT } from '@shared/constants/builder-editor';
import type { PublishProblem, Schedule } from '@shared/openapi/types.gen';
import { zBuilderDocumentInvalidError, zPublishWriteRequest } from '@shared/openapi/zod.gen';
import { resolveDesign } from '@shared/theme/design';
import { zThemeSettings } from '@shared/theme/settings';
import { builderDocumentMakesPage } from '@shared/utils/builder-editor';
import { useApiError } from '@app/composables/use-api-error';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useBuilderPublishProblems } from '@app/composables/use-builder-publish-problems';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { $api } from '@app/utils/api';
import { builderNodeRef, builderProblemNodeId } from '@app/utils/builder-outline';
import { builderPageNotes } from '@app/utils/builder-page-designs';
import { sameWorkingCopy } from '@app/utils/builder-working-copy';
import { toUiLocales } from '@app/utils/ui-locales';
import { MESSAGES } from './publish.i18n';

@Component({
  selector: 'app-builder-publish',
  imports: [
    UiAlert,
    UiButton,
    UiCheckboxGroup,
    UiChip,
    UiFormField,
    UiInputDate,
    UiModal,
    UiRadioGroup,
    UiSlot,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './publish.html',
})
export class BuilderPublish {
  protected readonly Boolean = Boolean;

  /**
   * Publishing the page being edited: the page, the section groups drawn
   * around it and the store's theme, which every page draws with, released
   * together (Django's `POST builder/publish`, through
   * `POST /api/builder/publish`). The staff member picks which of them go
   * live; each one with changes is picked to begin with, but a page nobody has
   * written yet (`blank`): a preview, a named version or a change undone saves it
   * empty, and with a change of the header it would open an empty page to visitors.
   * Picked by hand, the dialog says so. Their drafts are
   * saved first (`useBuilderAutosaveStore().settle`), since Django releases
   * what it holds. A refusal lists every problem by document, each with a way
   * to what it is about: the node, or the theme panel's contrast rule. A
   * theme rule that only warns (Django refuses the error rules alone) is
   * listed by name, each with the same way to its rule, and does not stop
   * the publish; nor do the notes a ready design left on a page
   * (`builderPageNotes`), listed the same way. ADMIN and OWNER only: STAFF see no button.
   *
   * They go live now, or at a time the staff member picks (Django's `POST
   * builder/schedules`): validated and frozen now, released then. The time is
   * the staff member's own, sent with its offset, since the store's timezone
   * is not exposed. The dialog lists the store's publishes still to come, each
   * one cancellable, and the ones that failed with why, until someone says
   * they saw them.
   */
  protected readonly i18n = useStoreI18n('components/Builder/Publish', MESSAGES);

  protected readonly builderLabels = useBuilderLabels();
  protected readonly store = useBuilderEditorStore();
  private readonly autosave = useBuilderAutosaveStore();
  private readonly toast = useToast();
  private readonly apiError = useApiError();
  private readonly builderEditorView = useBuilderEditorView();
  private readonly tenantStore = useTenantStore();

  /** How long a note may be, as Django's publish takes it (the generated request schema). */
  protected readonly NOTE_MAX_LENGTH = zPublishWriteRequest.shape.note.unwrap().unwrap().maxLength ?? undefined;

  /** The staff member's own timezone, in which the time to publish at is picked. */
  protected readonly timeZone = getLocalTimeZone();

  protected readonly open = signal(false);

  /** Now, or at a time. */
  protected readonly when = signal<'now' | 'later'>('now');

  /** The wall-clock time picked, read in `timeZone`: a zone-free value, so the field draws no zone segment. */
  protected readonly at = signal<CalendarDateTime | undefined>(undefined);

  /** A time to publish at that has passed, or none picked. */
  protected readonly atInvalid = signal(false);

  protected readonly picked = signal<string[]>([]);
  protected readonly note = signal('');
  protected readonly publishing = signal(false);

  /** Why the last attempt did not publish: the drafts could not all be saved first, or Django's problems. */
  protected readonly unsaved = signal<string[]>([]);

  /** Every problem in the way: from the check as the dialog opens and the picks change, or from Django's refusal. */
  protected readonly problems = signal<PublishProblem[]>([]);

  private readonly builderPublishProblems = useBuilderPublishProblems();

  /** The check is asked: the drafts are saved, then Django says what publishing them would do. */
  protected readonly checking = signal(false);

  private checks = 0;

  /** The picks the last check was asked for. */
  private checkedPicks = '';

  /** The documents this view publishes: the page, then its groups, as the outline lists them, then the theme (`documentsWith`). */
  private readonly keys = computed(() =>
    this.store.documentsWith(this.builderEditorView.documentKey()).filter((key) => this.store.opened()[key]),
  );

  protected readonly blanks = computed(() => this.picked().filter((key) => this.blank(key)));
  protected readonly anyChanged = computed(() => this.keys().some((key) => this.changed(key)));

  /**
   * The theme's contrast rules that fail as warnings, while the theme is
   * picked: shown at publish, never in its way. Django refuses only a failing
   * error rule (`insufficient_contrast`, among the problems); a warning is
   * the editor's, measured on the working copy as the theme panel does.
   */
  protected readonly themeWarnings = computed(() => {
    if (!this.picked().includes(BUILDER_THEME_DOCUMENT)) return [];
    const settings = zThemeSettings.safeParse(this.store.theme()?.copy.draft.settings);
    if (!settings.success) return [];
    return evaluateContrastRules(
      settings.data,
      themeContrastRulesFor(resolveDesign(this.tenantStore.schemaName())),
    ).filter((outcome) => !outcome.pass && outcome.rule.severity === 'warning');
  });

  /** The notes to the merchant still on what is picked, each with the language it is in where that is not the draft's. */
  protected readonly notes = computed(() =>
    this.picked().flatMap((key) => {
      const copy = this.store.opened()[key]?.copy;
      return (copy ? builderPageNotes(copy) : []).map((note) => ({
        ...note,
        key,
        language: note.locale === DEFAULT_LOCALE ? undefined : toUiLocales([note.locale])[0]?.name,
      }));
    }),
  );

  /** The name of a "Show" button: a screen reader lists them together, so each says what it shows. */
  protected readonly showWhat = (what: string) => `${this.i18n.t('show')}: ${what}`;

  protected readonly noteLine = (note: ReturnType<typeof this.notes>[number]) =>
    note.language
      ? `${this.builderLabels.nodeLabel(note.node)} (${note.language})`
      : this.builderLabels.nodeLabel(note.node);

  protected readonly items = computed(() =>
    this.keys().map((key) => ({
      value: key,
      label: this.builderLabels.documentLabel(key),
      description: this.blank(key)
        ? this.i18n.t('blank.item')
        : this.changed(key)
          ? this.i18n.t('changed')
          : this.i18n.t('unchanged'),
      disabled: !this.changed(key),
    })),
  );

  /** The next whole hour but one: a time to begin from that is surely ahead. */
  private readonly nextHour = () =>
    toCalendarDateTime(now(this.timeZone).add({ hours: 2 }).set({ minute: 0, second: 0, millisecond: 0 }));

  /** Now, as a wall-clock time in `timeZone`: the earliest time the field offers. */
  protected readonly earliest = () => toCalendarDateTime(now(this.timeZone));

  protected readonly whenItems = computed(() => [
    { label: this.i18n.t('when.now'), value: 'now' as const },
    { label: this.i18n.t('when.later'), value: 'later' as const },
  ]);

  /** A time as the staff member reads it: their language, their timezone. */
  protected readonly formatTime = (iso: string) =>
    new Intl.DateTimeFormat(this.i18n.locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

  /** The store's publishes still to come, soonest first, and those that failed and nobody has seen yet. */
  protected readonly pending = signal<Schedule[]>([]);

  protected readonly failed = signal<Schedule[]>([]);

  /** The schedule being cancelled or acknowledged. */
  protected readonly acting = signal<number | undefined>(undefined);

  /** Whether a problem has somewhere to be shown: the theme panel's rule, or a node. */
  protected readonly showable = (problem: PublishProblem) =>
    problem.document === BUILDER_THEME_DOCUMENT || Boolean(builderProblemNodeId(problem.path));

  /** The element the focus goes to once the dialog has closed, in place of the Publish button. */
  private focusAfterClose: string | undefined;

  constructor() {
    // Each is said at its own setting too, once the dialog is closed.
    watch(this.problems, (next) => this.builderPublishProblems.report(next));
    // A pick changed while the dialog is open: check what publishing them would do now.
    watch(this.picked, (next) => {
      if (this.open() && next.join() !== this.checkedPicks) void this.check();
    });
  }

  /** Whether a document has anything to publish: changes Django holds as unpublished, or changes not saved yet. */
  private changed(key: string): boolean {
    const document = this.store.opened()[key];
    return Boolean(
      document && (document.meta.hasUnpublishedChanges || !sameWorkingCopy(document.copy, document.saved)),
    );
  }

  /** Whether publishing a document would open an empty page at an address that has none yet. */
  private blank(key: string): boolean {
    const document = this.store.opened()[key];
    return Boolean(
      document &&
      document.meta.publishedVersion === null &&
      builderDocumentMakesPage(key) &&
      !document.copy.draft.order.some((id) => document.copy.draft.sections[id]?.disabled !== true),
    );
  }

  protected problemLine(problem: PublishProblem): string {
    return problem.document
      ? `${this.builderLabels.documentLabel(problem.document)}: ${this.builderLabels.problemText(problem)}`
      : this.builderLabels.problemText(problem);
  }

  /**
   * Asks Django what publishing the picked documents would do (`POST
   * /api/builder/publish/check`), after saving them: the check reads the
   * drafts Django holds. A check overtaken by a newer one is dropped.
   */
  private async check(): Promise<void> {
    const documents = this.picked().filter((key) => this.keys().includes(key));
    const run = ++this.checks;
    this.checkedPicks = this.picked().join();
    this.problems.set([]);
    if (documents.length === 0) return;
    this.checking.set(true);
    try {
      if (!(await this.autosave.settle(documents))) {
        if (run === this.checks) this.unsaved.set(documents.filter((key) => this.autosave.stateOf(key) !== 'saved'));
        return;
      }
      const result = await $api('/api/builder/publish/check', { method: 'POST', body: { documents } });
      if (run === this.checks) this.problems.set(result.problems);
    } catch (error) {
      if (run === this.checks)
        this.apiError.notify('builder:publish-check', error, { title: this.i18n.t('checkFailed') });
    } finally {
      if (run === this.checks) this.checking.set(false);
    }
  }

  /** Opens the dialog with the documents that have changes picked, and checks them. */
  protected begin(): void {
    this.note.set('');
    this.when.set('now');
    this.at.set(this.nextHour());
    this.atInvalid.set(false);
    this.unsaved.set([]);
    this.open.set(true);
    this.picked.set(this.keys().filter((key) => this.changed(key) && !this.blank(key)));
    void this.check();
    void this.loadSchedules();
  }

  protected async publish(): Promise<void> {
    let reviewed: Record<string, number> = {};
    const documents = this.picked().filter((key) => this.keys().includes(key));
    if (documents.length === 0) return;
    this.atInvalid.set(this.when() === 'later' && (!this.at() || this.at()!.compare(this.earliest()) <= 0));
    if (this.atInvalid()) return;
    this.publishing.set(true);
    this.unsaved.set([]);
    this.problems.set([]);
    try {
      if (!(await this.autosave.settle(documents))) {
        this.unsaved.set(documents.filter((key) => this.autosave.stateOf(key) !== 'saved'));
        return;
      }
      // After the settle: the person's own saves count as reviewed.
      reviewed = this.store.revisionsOf(documents);
      if (this.when() === 'later') {
        const schedule = await $api('/api/builder/schedules', {
          method: 'POST',
          body: {
            documents,
            scheduledFor: toZoned(this.at()!, this.timeZone).toAbsoluteString(),
            note: this.note().trim(),
            revisions: reviewed,
          },
        });
        this.open.set(false);
        this.toast.add({
          title: this.i18n.t('scheduled.title'),
          description: this.i18n.t('scheduled.description', { when: this.formatTime(schedule.scheduledFor) }),
          color: 'success',
          icon: 'i-lucide-calendar-check',
        });
        return;
      }
      const release = await $api('/api/builder/publish', {
        method: 'POST',
        body: { documents, note: this.note().trim(), revisions: reviewed },
      });
      await this.store.refresh(documents);
      this.open.set(false);
      this.toast.add({
        title: this.i18n.t('done.title'),
        description: this.i18n.t('done.description', { number: release.number }),
        color: 'success',
        icon: 'i-lucide-circle-check',
      });
    } catch (error) {
      // A draft moved since the person reviewed it: the conflict dialog shows the change first.
      if (await this.autosave.reportReviewConflict(reviewed, error)) {
        this.open.set(false);
        return;
      }
      const refused = this.refusalOf(error);
      if (refused) this.problems.set(refused);
      else this.apiError.notify('builder:publish', error, { title: this.i18n.t('failed') });
    } finally {
      this.publishing.set(false);
    }
  }

  /** Django's problems when it refuses the drafts (`400 invalid_document`), else nothing. */
  private refusalOf(error: unknown): PublishProblem[] | undefined {
    const data = typeof error === 'object' && error !== null && 'data' in error ? error.data : undefined;
    const parsed = zBuilderDocumentInvalidError.safeParse(data);
    return parsed.success ? parsed.data.errors : undefined;
  }

  /** Reads the schedules the dialog lists (`GET /api/builder/schedules?status=`), as it opens. */
  private async loadSchedules(): Promise<void> {
    try {
      const [next, broken] = await Promise.all([
        $api('/api/builder/schedules', { query: { status: 'pending' } }),
        $api('/api/builder/schedules', { query: { status: 'failed' } }),
      ]);
      this.pending.set(next.results);
      this.failed.set(broken.results.filter((schedule) => !schedule.acknowledgedAt));
    } catch (error) {
      this.apiError.notify('builder:schedules', error, { title: this.i18n.t('schedules.loadFailed') });
    }
  }

  /** Cancels a publish still to come (`DELETE /api/builder/schedules/<id>`). */
  protected async cancelSchedule(schedule: Schedule): Promise<void> {
    this.acting.set(schedule.id);
    try {
      await $api(`/api/builder/schedules/${schedule.id}`, { method: 'DELETE' });
      this.pending.set(this.pending().filter((entry) => entry.id !== schedule.id));
      this.toast.add({ title: this.i18n.t('schedules.cancelled'), color: 'success', icon: 'i-lucide-calendar-x' });
    } catch (error) {
      this.apiError.notify('builder:schedule-cancel', error, { title: this.i18n.t('schedules.cancelFailed') });
    } finally {
      this.acting.set(undefined);
    }
  }

  /** Says a failed publish was seen (`POST /api/builder/schedules/<id>/acknowledge`): it stops being listed. */
  protected async acknowledge(schedule: Schedule): Promise<void> {
    this.acting.set(schedule.id);
    try {
      await $api(`/api/builder/schedules/${schedule.id}/acknowledge`, { method: 'POST' });
      this.failed.set(this.failed().filter((entry) => entry.id !== schedule.id));
    } catch (error) {
      this.apiError.notify('builder:schedule-acknowledge', error, {
        title: this.i18n.t('schedules.acknowledgeFailed'),
      });
    } finally {
      this.acting.set(undefined);
    }
  }

  /**
   * The dialog gives the focus back to the Publish button as it closes;
   * where it was closed to show something, the focus goes there instead.
   */
  protected readonly onCloseAutoFocus = (event: Event): void => {
    const target = this.focusAfterClose ? window.document.getElementById(this.focusAfterClose) : null;
    this.focusAfterClose = undefined;
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ block: 'center' });
    target.focus();
  };

  /**
   * Takes the staff member to a rule of the theme panel (`rule`, the id
   * Django names in the problem's params, `ThemePanel`'s `theme-rule-<id>`):
   * the panel opens and the rule takes the focus.
   */
  protected async showThemeRule(rule?: string): Promise<void> {
    this.focusAfterClose = rule ? `theme-rule-${rule}` : undefined;
    await this.builderEditorView.openPanel('theme');
    this.open.set(false);
  }

  /** Takes the staff member to a note, in the language it is in. */
  protected async showNote({
    key,
    nodeId,
    locale,
  }: {
    key: string;
    nodeId: string;
    locale: SupportedLocale;
  }): Promise<void> {
    this.open.set(false);
    await this.builderEditorView.setLocale(locale);
    await this.builderEditorView.select(builderNodeRef(key, nodeId));
  }

  /** Takes the staff member to what a problem is about: its document, and the node selected; a theme problem, to its rule. */
  protected async show(problem: Pick<PublishProblem, 'document' | 'path' | 'params'>): Promise<void> {
    if (problem.document === BUILDER_THEME_DOCUMENT) return this.showThemeRule(problem.params?.rule);
    const key = problem.document ?? this.builderEditorView.documentKey();
    const nodeId = builderProblemNodeId(problem.path);
    this.open.set(false);
    if (key !== this.builderEditorView.documentKey() && !this.store.groups().some((entry) => entry.key === key))
      await this.builderEditorView.openDocument(key);
    if (nodeId) await this.builderEditorView.select(builderNodeRef(key, nodeId));
  }
}
