import { Component, computed, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useI18n } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { componentTheme } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPricingPlan } from '@ui/pricing-plan/pricing-plan';
import pricingPlanTheme from '@ui/theme/pricing-plan';
import { BUILDER_CANVAS_TEXT_ATTRIBUTE } from '@shared/constants/builder-editor';
import { PageSectionElement } from '@app/components/page-section/element';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useElementDraws } from '@app/composables/use-element-draws';
import { FREE_LOOKS } from '@app/utils/element-types';
import { UI_BINDINGS } from '@app/utils/ui-components';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementEmptyNote } from './empty-note';

/** Every word in sight, and its layout by the room it has (`stacked-many`), not by the screen. */
const WORDS = 'whitespace-normal wrap-anywhere';

const ACROSS = {
  root: 'grid-cols-[2fr_1fr] divide-x divide-y-0 lg:grid-cols-[2fr_1fr] lg:p-6 xl:p-8 stacked-many:grid-cols-1 stacked-many:divide-x-0 stacked-many:divide-y',
  body: 'pe-6 pb-0 lg:col-span-1 lg:pe-6 stacked-many:pe-0 stacked-many:pb-6',
  footer: 'lg:mx-0 lg:max-w-none lg:p-0',
  features: 'grid grid-cols-2 lg:mt-6 stacked:grid-cols-1',
};

const UPRIGHT = { root: 'grid-rows-[1fr_auto] lg:p-6 xl:p-8', body: '', footer: '', features: '' };

@Component({
  selector: 'app-page-section-element-plan',
  imports: [PageSectionElementEmptyNote, UiDynamic, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './plan.html',
})
export class PageSectionElementPlan {
  readonly plan = input.required<UiPart>();

  /** Its words on one side and its price on the other, for plans that stand one under the other. */
  readonly across = input.required<boolean>();

  /** The level of its title where the plans stand. */
  readonly level = input.required<number>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly UiPricingPlan = UiPricingPlan;
  protected readonly FREE_LOOKS = FREE_LOOKS;

  protected readonly i18n = useI18n();
  protected readonly mark = useBuilderMark();
  private readonly draws = useElementDraws();
  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  protected readonly said = (setting: string) => this.plan()[setting] as string | undefined;
  protected readonly points = computed(() =>
    (this.said('features') ?? '')
      .split('\n')
      .map((point) => point.trim())
      .filter((point) => point !== ''),
  );
  protected readonly buttons = computed(() =>
    (this.plan().elements ?? []).filter((item) => this.onCanvas || this.draws(item)),
  );

  /** One without its name, or with nothing under it, is not on the page: the editor's preview says so in it. */
  protected readonly lacking = computed(
    () => this.onCanvas && !this.draws.item(UI_BINDINGS.pricing_plans!.lists![0]!, this.plan()),
  );

  protected readonly ui = computed(() => {
    const placed = this.across() ? ACROSS : UPRIGHT;
    return {
      ...placed,
      titleWrapper: 'flex-wrap',
      title: WORDS,
      description: `text-toned ${WORDS}`,
      priceWrapper: 'flex-wrap',
      price: WORDS,
      billing: 'max-w-full',
      billingPeriod: WORDS,
      billingCycle: `text-toned ${WORDS}`,
      feature: 'items-start',
      featureTitle: `text-toned ${WORDS}`,
      badge: 'h-auto max-w-full',
      tagline: `text-center ${WORDS}`,
      terms: `text-toned ${WORDS}`,
    };
  });

  protected readonly badge = computed(() =>
    this.said('badge')
      ? {
          [BUILDER_CANVAS_TEXT_ATTRIBUTE]: this.mark.text('/badge'),
          label: this.said('badge'),
          ui: { label: `overflow-visible ${WORDS}` },
        }
      : undefined,
  );

  /** The points have no slot of their own: on the editor's preview they are drawn here, dressed as the component does. */
  protected readonly theme = componentTheme('pricingPlan', pricingPlanTheme);

  protected readonly success = useAppConfig().ui.icons.success;

  protected readonly button = PageSectionElement;
}
