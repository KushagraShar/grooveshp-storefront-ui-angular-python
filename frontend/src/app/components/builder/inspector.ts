import { Component, computed } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiSlot } from '@ui/core/slot';
import { UiEmpty } from '@ui/empty/empty';
import { BUILDER_EDITOR_GROUPS } from '@shared/constants/builder-editor';
import { builderDocumentKey } from '@shared/utils/builder-editor';
import { storeFeatureOn } from '@shared/utils/store-feature';
import { useLazyApi } from '@app/composables/use-api';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useBuilderPublishProblems } from '@app/composables/use-builder-publish-problems';
import { useBuilderSelection } from '@app/composables/use-builder-selection';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderBlockType, builderNodeProblem, findBuilderNode } from '@app/utils/builder-outline';
import { toUiLocales } from '@app/utils/ui-locales';
import { BuilderBrandVoicePanel } from './brand-voice-panel';
import { MESSAGES } from './inspector.i18n';
import { BuilderPageSettings } from './page-settings';
import { BuilderSettingsForm } from './settings-form';
import { BuilderThemePanel } from './theme-panel';

@Component({
  selector: 'app-builder-inspector',
  imports: [
    BuilderBrandVoicePanel,
    BuilderPageSettings,
    BuilderSettingsForm,
    BuilderThemePanel,
    UiAlert,
    UiBadge,
    UiEmpty,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './inspector.html',
})
export class BuilderInspector {
  protected readonly i18n = useStoreI18n('components/Builder/Inspector', MESSAGES);
  protected readonly builderLabels = useBuilderLabels();
  protected readonly builderSelection = useBuilderSelection();
  private readonly store = useBuilderEditorStore();
  private readonly tenantStore = useTenantStore();
  protected readonly assistant = useBuilderAssistantStore();
  private readonly autosave = useBuilderAutosaveStore();
  private readonly publish = useBuilderPublishProblems();

  /**
   * The store feature the selected node needs when the store has it off: the
   * storefront skips the node at render so it stays hidden on the store until
   * the feature is turned on, and the inspector says so on the node, with the
   * way out.
   */
  protected readonly disabledFeature = computed(() => {
    const current = this.builderSelection.selection();
    if (!current) return undefined;
    const document = this.store.opened()[current.documentKey];
    const node = document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined;
    const feature = node ? builderEditorBlocks.get(builderBlockType(node))?.feature : undefined;
    return feature && !storeFeatureOn(this.tenantStore.config(), feature) ? feature : undefined;
  });

  // Where this staff member turns that feature on: the store admin's page for
  // it, for a role that may change settings, asked once one is off (`enabled`
  // only holds a request back, so the feature changing is what asks).
  private readonly lazyApi = useLazyApi('/api/builder/features', {
    enabled: computed(() => this.disabledFeature() !== undefined && this.store.canEdit()),
    watch: [this.disabledFeature],
  });

  protected readonly turnOnUrl = computed(() =>
    this.disabledFeature()
      ? (this.lazyApi.data()?.features[this.disabledFeature()!]?.turnOnUrl ?? undefined)
      : undefined,
  );

  /** The way out when a block's feature is off: remove the node, or (for whoever may) turn its feature on in the store admin. */
  protected readonly featureActions = computed(() => {
    if (!this.store.canEdit() || !this.disabledFeature()) return [];
    const feature = this.builderLabels.featureLabel(this.disabledFeature()!);
    return [
      {
        label: this.i18n.t('featureOff.remove'),
        color: 'warning' as const,
        variant: 'solid' as const,
        onClick: this.builderSelection.remove,
      },
      ...(this.turnOnUrl()
        ? [
            {
              label: this.i18n.t('featureOff.turnOn', { feature }),
              color: 'warning' as const,
              variant: 'outline' as const,
              trailingIcon: 'i-lucide-external-link',
              to: this.turnOnUrl()!,
              target: '_blank',
            },
          ]
        : []),
    ];
  });

  /** Why Django refused the last save, or would refuse the publish, because of the selected node itself (hidden, there twice, not taken here, a form with no field): a setting's reason is shown at the setting. */
  protected readonly refusals = computed(() => {
    const current = this.builderSelection.selection();
    if (!current) return [];
    return [
      ...(this.autosave.saves()[current.documentKey]?.problems ?? []),
      ...this.publish.of(current.documentKey, current.nodeId),
    ]
      .filter(({ path }) => builderNodeProblem(path, current.nodeId))
      .map(this.builderLabels.problemText);
  });

  /** Whether the assistant is working on the selected node (a soft marker: nothing is locked). */
  protected readonly assistantWorking = computed(() => {
    const current = this.builderSelection.selection();
    const working = this.assistant.working();
    return Boolean(
      current && working && working.documentKey === current.documentKey && working.nodeId === current.nodeId,
    );
  });

  /** Where the selected node lives, as the outline names it: a section group, or this page. */
  protected readonly context = computed(() => {
    const key = this.builderSelection.selection()?.documentKey;
    if (!key) return '';
    const group = BUILDER_EDITOR_GROUPS.find((name) => key === builderDocumentKey('group', name));
    return group ? this.builderLabels.groupLabel(group) : this.i18n.t('page');
  });

  // While another language is edited, the pane says which, so a change is
  // never taken for the page's own text.
  protected readonly builderEditorView = useBuilderEditorView();

  protected readonly translating = computed(() =>
    this.builderEditorView.locale() === DEFAULT_LOCALE
      ? undefined
      : toUiLocales([this.builderEditorView.locale()])[0]?.name,
  );
}
