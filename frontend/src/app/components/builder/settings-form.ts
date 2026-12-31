import { Component, computed, input, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useBuilderPublishProblems } from '@app/composables/use-builder-publish-problems';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderBlockType, builderNodeRef, findBuilderNode } from '@app/utils/builder-outline';
import {
  builderProblemSettingPath,
  builderSettingsFields,
  fieldForSettingPath,
} from '@app/utils/builder-settings-fields';
import { builderTranslatedSettings, writeNodeSetting } from '@app/utils/builder-translation';
import type { BuilderSettingsTranslation } from '@app/utils/builder-translation';
import { builderStaticPart, setNodeSetting, settingAt } from '@app/utils/builder-working-copy';
import { BuilderHeldList } from './held-list';
import { BuilderSettingField } from './setting-field';
import { MESSAGES } from './settings-form.i18n';

@Component({
  selector: 'app-builder-settings-form',
  imports: [BuilderHeldList, BuilderSettingField, UiButton],
  host: { 'data-host': '' },
  templateUrl: './settings-form.html',
})
export class BuilderSettingsForm {
  readonly documentKey = input.required<string>();
  readonly nodeId = input.required<string>();

  private readonly formRef = viewChild<ElementRef<HTMLFormElement>>('formRef');
  private readonly form = computed(() => this.formRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Builder/SettingsForm', MESSAGES);
  protected readonly store = useBuilderEditorStore();
  private readonly autosave = useBuilderAutosaveStore();
  private readonly tenantStore = useTenantStore();
  private readonly builderEditorView = useBuilderEditorView();
  protected readonly builderLabels = useBuilderLabels();
  private readonly publish = useBuilderPublishProblems();

  protected readonly node = computed(() => {
    const document = this.store.opened()[this.documentKey()];
    return document ? findBuilderNode(document.copy.draft, this.nodeId()) : undefined;
  });

  protected readonly definition = computed(() =>
    this.node() ? builderEditorBlocks.get(builderBlockType(this.node()!)) : undefined,
  );

  /** The parent block and slot when the node is a static part (`BlockConfig.static`). */
  private readonly part = computed(() => {
    const document = this.store.opened()[this.documentKey()];
    return document ? builderStaticPart(document.copy, this.nodeId(), builderEditorBlocks) : undefined;
  });

  /** Every setting of the block, whichever the store's design or parent slot draws. */
  private readonly allFields = computed(() => (this.definition() ? builderSettingsFields(this.definition()!) : []));

  /** The settings the store's design and static slot draw: a control that changes nothing on its pages is not offered. */
  protected readonly fields = computed(() =>
    this.definition() ? builderSettingsFields(this.definition()!, this.tenantStore.schemaName(), this.part()) : [],
  );

  /** The fields as the form lists them: a link an action field holds in its own control is not repeated. */
  private readonly listed = computed(() => {
    const held = new Set(this.fields().flatMap((field) => (field.kind === 'action' && field.link ? [field.link] : [])));
    return this.fields().filter((field) => !held.has(field.path));
  });

  /** What few merchants change is closed under the rest (`editor.more`), and open while one of them has a problem. */
  private readonly more = computed(() => new Set(this.definition()?.editor.more ?? []));

  protected readonly first = computed(() => this.listed().filter((field) => !this.more().has(field.path)));
  protected readonly rarer = computed(() => this.listed().filter((field) => this.more().has(field.path)));
  protected readonly rarerProblem = computed(() =>
    this.rarer().some((field) =>
      [...this.errors().keys()].some((path) => path === field.path || path.startsWith(`${field.path}.`)),
    ),
  );

  /** The node's translations into the language being edited, when it is not the draft's. */
  private readonly translations = computed(() => {
    const document = this.store.opened()[this.documentKey()];
    return this.builderEditorView.locale() === DEFAULT_LOCALE || !document
      ? undefined
      : (document.copy.i18n[this.builderEditorView.locale()]?.[this.nodeId()] ?? {});
  });

  /** What the fields read while a language other than the draft's is edited (`BuilderSettingsTranslation`). */
  protected readonly translation = computed<BuilderSettingsTranslation | undefined>(() =>
    this.node() && this.definition() && this.translations()
      ? { fallback: this.node()!.settings, translatable: new Set(this.definition()!.translatable) }
      : undefined,
  );

  /** The values the fields show: the draft's, or the translations as settings (each at its own place). */
  protected readonly values = computed(() =>
    this.translations() ? builderTranslatedSettings({}, this.translations()!) : (this.node()?.settings ?? {}),
  );

  /**
   * What is wrong with the settings, by field path: the block's own schema,
   * checked here as the merchant types (the schema Django checks with),
   * Django's refusal of the last save, by the pointer it named, and what it said
   * stops the last publish.
   */
  protected readonly errors = computed(() => {
    const byField = new Map<string, string>();
    const add = (path: string, message: string) => {
      const field = fieldForSettingPath(this.allFields(), path);
      if (field && !byField.has(field.path)) byField.set(field.path, message);
    };
    // A language is checked as it reads: the draft with its translations in place.
    const read = this.node() ? builderTranslatedSettings(this.node()!.settings, this.translations()) : undefined;
    const parsed = read && this.definition() ? this.definition()!.schema.safeParse(read) : undefined;
    for (const issue of parsed?.error?.issues ?? [])
      add(issue.path.map(String).join('.'), this.i18n.t(`issue.${this.issueKind(issue.code)}`));
    for (const problem of this.autosave.saves()[this.documentKey()]?.problems ?? []) {
      const path = builderProblemSettingPath(
        problem.path,
        this.nodeId(),
        this.translations() ? this.builderEditorView.locale() : undefined,
      );
      if (path) add(path, problem.message);
    }
    for (const problem of this.translations() ? [] : this.publish.of(this.documentKey(), this.nodeId())) {
      const path = builderProblemSettingPath(problem.path, this.nodeId());
      if (path) add(path, this.builderLabels.problemText(problem));
    }
    return byField;
  });

  /**
   * The settings the store's design does not draw that still hold a value, or
   * have a problem: one written before the design took the block over, or in
   * another design. Django checks every setting (a link's target must exist to
   * publish), so each stays reachable, apart from the rest, to be cleared. One
   * that holds nothing stays out of the form.
   */
  protected readonly undrawn = computed(() => {
    const drawn = new Set(this.fields().map((field) => field.path));
    const settings = this.node()?.settings ?? {};
    return this.allFields().filter(
      (field) =>
        !drawn.has(field.path) &&
        (settingAt(settings, field.path) !== undefined ||
          settingAt(this.values(), field.path) !== undefined ||
          this.errors().has(field.path)),
    );
  });

  /** Whether a setting the design does not draw has a problem, which opens their group. */
  protected readonly undrawnProblem = computed(() => this.undrawn().some((field) => this.errors().has(field.path)));

  constructor() {
    watch(
      [this.builderEditorView.settingAsked, this.form],
      ([asked, shown]) => {
        if (!shown || asked?.ref !== builderNodeRef(this.documentKey(), this.nodeId())) return;
        this.builderEditorView.settingAsked.set(undefined);
        const field = shown.querySelector<HTMLElement>(`[name="${CSS.escape(asked.path)}"]`);
        const group = field?.closest('details');
        if (group) group.open = true;
        field?.focus();
      },
      { immediate: true, flush: 'post' },
    );
  }

  /** The kinds of schema issue the form names; anything else reads as "not valid". */
  private issueKind(code: string): 'tooLong' | 'tooShort' | 'missing' | 'invalid' {
    switch (code) {
      case 'too_big':
        return 'tooLong';
      case 'too_small':
        return 'tooShort';
      case 'invalid_type':
        return 'missing';
      default:
        return 'invalid';
    }
  }

  /** What a new value at `path` puts out: a button holds a link or an action, so one takes the other with it. */
  private replacedBy(path: string, value: unknown): string | undefined {
    if (value === undefined) return undefined;
    for (const field of this.fields()) {
      if (field.kind !== 'action' || !field.link) continue;
      if (path === field.path) return field.link;
      if (path === field.link) return field.path;
    }
    return undefined;
  }

  /** A setting changed: in the draft, or as a translation into the language being edited. */
  protected update(path: string, value: unknown): void {
    const document = this.store.opened()[this.documentKey()];
    if (!document) return;
    const replaced = this.replacedBy(path, value);
    // What stops a publish is said of the draft: a translation of it solves nothing.
    if (!this.translations()) this.publish.changed(this.documentKey(), this.nodeId(), path);
    const base =
      replaced && !this.translations()
        ? setNodeSetting(document.copy, this.nodeId(), replaced, undefined)
        : document.copy;
    this.store.change(
      this.documentKey(),
      writeNodeSetting(base, this.builderEditorView.locale(), this.nodeId(), path, value),
      { coalesce: `${this.builderEditorView.locale()}/${this.nodeId()}/${path}` },
    );
  }
}
