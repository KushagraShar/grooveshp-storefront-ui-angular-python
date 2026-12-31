import { booleanAttribute, Component, computed, input, output, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { nextRender } from '@core/lifecycle';
import { useAnnouncer } from '@core/routing/route-announcer';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import { UiSlot } from '@ui/core/slot';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { BuilderAssistantPlanReview, BuilderAssistantPlanSection } from '@app/stores/builder-assistant';
import { MESSAGES } from './plan-review.i18n';

/**
 * The plan the assistant read off a design, before anything is built: every
 * section by the name the library gives its block, with all that will be
 * built from (what it is for, how it is laid out, the texts seen), to move
 * and take out, and what no block can show. All of it is a model's reading of
 * a stranger's file, so it is drawn as text and nothing else.
 */
@Component({
  selector: 'app-builder-plan-review',
  imports: [UiAlert, UiBadge, UiButton, UiCollapsible, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './plan-review.html',
})
export class BuilderPlanReview {
  readonly review = input.required<BuilderAssistantPlanReview>();
  readonly disabled = input(false, { transform: booleanAttribute });

  /** The sections as the person left them. */
  readonly changed = output<BuilderAssistantPlanSection[]>();

  protected readonly String = String;

  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('rootRef');
  private readonly root = computed(() => this.rootRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Builder/PlanReview', MESSAGES);
  private readonly builderLabels = useBuilderLabels();
  private readonly announcer = useAnnouncer();
  protected readonly rows = computed(() =>
    this.review().sections.map((section) => ({ ...section, name: this.builderLabels.blockLabel(section.type) })),
  );
  readonly focus = () => this.focusOn(undefined);

  /** Puts the keyboard on the first of these buttons of a section that can be pressed; on the title when there is none. */
  private async focusOn(id: string | undefined, ...actions: string[]): Promise<void> {
    await nextRender();
    const buttons = actions.map((action) =>
      this.root()?.querySelector<HTMLButtonElement>(`[data-section="${id}"] [data-action="${action}"]`),
    );
    const next = buttons.find((button) => button && !button.disabled) ?? this.root()?.querySelector<HTMLElement>('h3');
    next?.focus();
  }

  protected move(index: number, delta: -1 | 1): void {
    const next = [...this.review().sections];
    const [section] = next.splice(index, 1);
    if (!section) return;
    next.splice(index + delta, 0, section);
    this.changed.emit(next);
    this.announcer.polite(
      this.i18n.t('moved', {
        name: this.builderLabels.blockLabel(section.type),
        position: index + delta + 1,
        count: next.length,
      }),
    );
    void this.focusOn(section.id, ...(delta < 0 ? ['up', 'down'] : ['down', 'up']));
  }

  protected remove(index: number): void {
    const removed = this.review().sections[index];
    if (!removed) return;
    const next = this.review().sections.filter(({ id }) => id !== removed.id);
    this.changed.emit(next);
    this.announcer.polite(
      this.i18n.t('removed', { name: this.builderLabels.blockLabel(removed.type), count: next.length }, next.length),
    );
    void this.focusOn((next[index] ?? next.at(-1))?.id, 'remove');
  }
}
