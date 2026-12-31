import { booleanAttribute, Component, computed, input, model, signal, viewChild } from '@angular/core';
import { reactiveState, watch } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import type { FormError } from '@ui/core/form-field';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { BUILDER_DOCUMENT_KEY_PATTERN, BUILDER_EDITOR_HOME_DOCUMENT } from '@shared/constants/builder-editor';
import { builderDocumentKey, builderRefusalOf } from '@shared/utils/builder-editor';
import { isCustomPageSlug } from '@shared/utils/custom-page-slug';
import { storeFeatureOn } from '@shared/utils/store-feature';
import { useApiError } from '@app/composables/use-api-error';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useBuilderReference } from '@app/composables/use-builder-reference';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderDesignSections, builderPageDesigns, builderPageFromDesign } from '@app/utils/builder-page-designs';
import { builderPageSettingFields } from '@app/utils/builder-page-settings';
import { BuilderCanvas } from './canvas';
import { MESSAGES } from './new-page.i18n';
import { BuilderReferenceField } from './reference-field';
import { BuilderSchematic } from './schematic';

/** No design: the page starts empty. */
const EMPTY = 'empty';

/** From pictures or an HTML file, by the assistant. */
const REFERENCE = 'reference';

const PREVIEW_UI = { body: 'min-h-0 overflow-hidden p-0 sm:p-0' };

/** Cards, two in a row where there is room, each its schematic beside its words. */
const STARTS_UI = {
  fieldset: 'grid grid-cols-1 gap-3 sm:grid-cols-2',
  item: 'p-3',
  wrapper: 'grid grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-x-3',
  label: 'contents',
  description: 'col-start-2',
};

@Component({
  selector: 'app-builder-new-page',
  imports: [
    BuilderCanvas,
    BuilderReferenceField,
    BuilderSchematic,
    UiAlert,
    UiButton,
    UiForm,
    UiFormField,
    UiIcon,
    UiInput,
    UiModal,
    UiRadioGroup,
    UiSlot,
    UiTooltip,
  ],
  host: { 'data-host': '' },
  templateUrl: './new-page.html',
})
export class BuilderNewPage {
  readonly inMenu = input(false, { transform: booleanAttribute });
  readonly open = model<boolean>(false);

  protected readonly BUILDER_EDITOR_HOME_DOCUMENT = BUILDER_EDITOR_HOME_DOCUMENT;
  protected readonly PREVIEW_UI = PREVIEW_UI;
  protected readonly STARTS_UI = STARTS_UI;

  private readonly form = viewChild<UiForm>('formRef');

  /**
   * Makes one of the store's own pages from the page switcher: its title for
   * search engines and its address, `/<address>`. The address is checked as
   * the storefront serves it (`isCustomPageSlug`: lowercase Latin letters,
   * digits and hyphens, no address a store page, a language or a service
   * already answers) and against the store's pages; Django checks it again
   * and keeps the store's page limit.
   *
   * The page starts empty or from one of the ready designs
   * (`builderPageDesigns`), drawn as a schematic of its sections and, when
   * asked for, as the store itself would draw it, in the editor's own canvas.
   * Or the assistant plans it from a design the person gives
   * (`useBuilderReference`), while the store can use it: the empty page is made
   * and opened, and the assistant's panel reads the design for it and shows the
   * plan. Reading it again is the panel's, so no second page is ever made.
   * However it starts, it goes live when it is published.
   */
  protected readonly i18n = useStoreI18n('components/Builder/NewPage', MESSAGES);

  private readonly store = useBuilderEditorStore();
  protected readonly assistant = useBuilderAssistantStore();
  private readonly tenantStore = useTenantStore();
  private readonly builderEditorView = useBuilderEditorView();
  protected readonly builderLabels = useBuilderLabels();

  // On a phone the dialog takes the whole screen, as the library's: a centred one taller than the screen clips its own title.
  protected readonly device = useDevice();

  private readonly apiError = useApiError();
  protected readonly creating = signal(false);

  /** Whether the store was asked to make the page: from here on the dialog stays until it answers. */
  protected readonly making = signal(false);

  protected readonly state = reactiveState({ title: '', address: '', design: EMPTY });
  protected readonly reference = useBuilderReference();
  protected readonly fromReference = computed(() => this.state.design === REFERENCE);

  protected readonly starts = computed<
    { value: string; label: string; description: string; sections: string[]; icon?: string }[]
  >(() => [
    {
      value: EMPTY,
      label: this.i18n.t('start.empty.label'),
      description: this.i18n.t('start.empty.description'),
      sections: [],
    },
    ...[...builderPageDesigns].map(([name, design]) => ({
      value: name,
      label: this.builderLabels.pageDesignLabel(name),
      description: this.builderLabels.pageDesignDescription(name),
      sections: builderDesignSections(design),
    })),
    // Last, so that what it asks for stands right under it.
    ...(this.assistant.readsDesigns()
      ? [
          {
            value: REFERENCE,
            label: this.i18n.t('start.reference.label'),
            description: this.i18n.t('start.reference.description'),
            sections: [],
            icon: 'i-lucide-images',
          },
        ]
      : []),
  ]);

  /** The page the chosen design makes in this store; none for an empty one. */
  private readonly start = computed(() => {
    const design = builderPageDesigns.get(this.state.design);
    return (
      design &&
      builderPageFromDesign(design, {
        blocks: builderEditorBlocks,
        featureOn: (feature) => storeFeatureOn(this.tenantStore.config(), feature),
        locales: this.tenantStore.availableLocales(),
        newId: () => crypto.randomUUID(),
      })
    );
  });

  /** The design as the store draws it: in place of the home page, since the new one has no address yet. */
  protected readonly previewOpen = signal(false);

  protected readonly preview = computed(
    () =>
      this.start() && {
        key: BUILDER_EDITOR_HOME_DOCUMENT,
        copy: this.start()!,
        name: this.builderLabels.pageDesignLabel(this.state.design),
      },
  );

  /** The longest title the page's settings take (`seoTitle`). */
  protected readonly titleMax = computed(
    () =>
      builderPageSettingFields(builderDocumentKey('page', 'new')).find((field) => field.key === 'seoTitle')?.maxLength,
  );

  /** Whether the dialog leaves the person in the assistant, which reads their design, and not on the button that opened it. */
  private toAssistant = false;

  constructor() {
    // What the form asked for is there.
    watch(this.reference.empty, (empty) => {
      if (!empty) this.form()?.setErrors([], 'design');
    });
    // The month's budget can run out while the dialog is open.
    watch(
      () => this.assistant.readsDesigns(),
      (reads) => {
        if (!reads && this.fromReference()) this.state.design = EMPTY;
      },
    );
    // However the dialog closes while the pictures are drawn, it ends there.
    watch(this.open, (opened) => {
      if (opened) this.toAssistant = false;
      else this.reference.stop();
    });
  }

  protected readonly validate = (values: Partial<typeof this.state>): FormError[] => {
    const errors: FormError[] = [];
    if (!values.title?.trim()) errors.push({ name: 'title', message: this.i18n.t('errors.titleRequired') });
    const address = values.address ?? '';
    if (!address) errors.push({ name: 'address', message: this.i18n.t('errors.addressRequired') });
    else if (!/^[a-z0-9-]+$/.test(address) || !BUILDER_DOCUMENT_KEY_PATTERN.test(builderDocumentKey('page', address))) {
      errors.push({
        name: 'address',
        message: this.i18n.t(address.startsWith('-') ? 'errors.addressStart' : 'errors.addressFormat'),
      });
    } else if (!isCustomPageSlug(address))
      errors.push({ name: 'address', message: this.i18n.t('errors.addressReserved') });
    else if (this.store.documents().some((document) => document.key === builderDocumentKey('page', address)))
      errors.push({ name: 'address', message: this.i18n.t('errors.addressTaken') });
    if (this.fromReference() && this.reference.empty())
      errors.push({ name: 'design', message: this.i18n.t('errors.referenceRequired') });
    return errors;
  };

  protected readonly onCloseAutoFocus = (event: Event): void => {
    if (!this.toAssistant) return;
    this.toAssistant = false;
    event.preventDefault();
    this.assistant.show();
  };

  protected async create(event: FormSubmitEvent<typeof this.state>): Promise<void> {
    this.creating.set(true);
    // What the person pressed "Create" on: the choice can fall back to an empty page while the pictures are drawn.
    const chosen = { fromReference: this.fromReference(), start: this.start() };
    try {
      // Drawn before the page is made: a picture that cannot be sent leaves the form as it is, with why.
      const design = chosen.fromReference ? await this.reference.prepare() : undefined;
      if (chosen.fromReference && !(design && this.open())) return;
      this.making.set(true);
      const key = await this.store.createPage(event.data.address, event.data.title.trim(), chosen.start);
      if (design) {
        // From here the design is the assistant's, read now or not: a new conversation has no turn that keeps it from taking one.
        this.assistant.reset();
        void this.assistant.readDesign(key, design, this.builderLabels.designAsk('read'));
        this.assistant.open.set(true);
        this.toAssistant = true;
      }
      this.open.set(false);
      this.state.title = '';
      this.state.address = '';
      this.state.design = EMPTY;
      this.reference.clear();
      await this.builderEditorView.openDocument(key);
    } catch (error) {
      this.apiError.notify('builder:create_page', error, {
        title: this.i18n.t('failed'),
        reason: builderRefusalOf(error),
      });
    } finally {
      this.creating.set(false);
      this.making.set(false);
    }
  }
}
