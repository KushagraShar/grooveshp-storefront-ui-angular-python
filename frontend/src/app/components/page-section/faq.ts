import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { defineQuestion, useSchemaOrg } from '@core/schema-org';
import { TranslatedText } from '@core/translated-text';
import { UiAccordion } from '@ui/accordion/accordion';
import type { AccordionItem } from '@ui/accordion/accordion';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { useBuilderCanvasSelection } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useFoundBeforeHydration } from '@app/composables/use-found-before-hydration';
import { useLinkTo } from '@app/composables/use-link-to';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { hasContent, settingProps } from '@app/utils/ui-element';
import { PageSectionBand } from './band';
import { PageSectionButton } from './button';
import { MESSAGES } from './faq.i18n';

@Component({
  selector: 'app-page-section-faq',
  imports: [PageSectionBand, PageSectionButton, TranslatedText, UiDynamic, UiIcon, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './faq.html',
})
export class PageSectionFaq {
  readonly heading = input<string>();
  readonly subheading = input<string>();
  readonly items = input<Array<{ question: string; answer: string; nodeId?: string }>>();
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly surface = input<'default' | 'muted'>();

  /** The `contactButton` part (`faq`'s `static`). */
  readonly contactButton = input<ButtonElementProps>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly UiAccordion = UiAccordion;

  protected readonly vm = setup(() => {
    const texts = useStoreI18n('components/PageSection/Faq', MESSAGES);
    const { t } = texts;
    const mark = useBuilderMark();
    const localePath = useLocalePath();
    const chatEnabled = useStoreFeature('chatWidget');
    const buttonElement = useButtonElement();
    useFoundBeforeHydration();
    const contact = computed(() =>
      buttonElement(
        this.contactButton(),
        { color: 'neutral', variant: 'link', size: 'md' },
        { label: t('contact'), to: localePath('contact') },
      ),
    );
    /** What the merchant set of it besides, that shows: how it opens (`target`, `rel`) and what is off or empty do not. */
    const dressed = computed(() =>
      Object.entries(contact()?.more ?? {}).some(
        ([name, value]) => name !== 'target' && name !== 'rel' && (value === true || hasContent(value)),
      ),
    );
    /** The sentence's own link: the merchant set nothing of it that shows, and it leads somewhere. */
    const ownLink = computed(
      () =>
        !!contact() && contact()!.ownLook && contact()!.ownSize && !contact()!.icon && !contact()!.action && !dressed(),
    );
    /** How that link opens, as the button would. */
    const linkTo = useLinkTo();
    const opening = computed(() => {
      const { target, rel } = contact()?.more ?? {};
      const said = settingProps('button', { target, rel }, { linkTo, avatarPicture: undefined, slots: new Set() });
      return { target: said.target as string | undefined, rel: said.rel as string | undefined };
    });
    /**
     * On the editor's preview the question that is picked opens, as the canvas
     * keeps a press on it from the accordion: its answer is typed over there.
     */
    const opened = signal(['0']);
    const openOnCanvas = computed(
      () =>
        mark.onCanvas && {
          modelValue: this.multiple() ? opened() : (opened()[0] ?? ''),
          'onUpdate:modelValue': (value: string | string[] | undefined) => {
            opened.set([value ?? []].flat());
          },
        },
    );
    if (mark.onCanvas) {
      watch(
        [useBuilderCanvasSelection(), () => this.items()],
        ([pick, items]) => {
          const at = pick ? (items ?? []).findIndex(({ nodeId }) => nodeId === pick.node) : -1;
          if (at >= 0) opened.set(this.multiple() ? [...new Set([...opened(), String(at)])] : [String(at)]);
        },
        { immediate: true },
      );
    }
    const accordionItems = computed<AccordionItem[]>(() =>
      (this.items() ?? []).map((item) => ({
        label: item.question,
        content: item.answer,
      })),
    );
    useSchemaOrg(
      computed(() =>
        (this.items() ?? []).map((item) => defineQuestion({ name: item.question, acceptedAnswer: item.answer })),
      ),
    );
    return { t, texts, mark, chatEnabled, contact, ownLink, opening, openOnCanvas, accordionItems };
  });
}
