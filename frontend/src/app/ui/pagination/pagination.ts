import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { UiButton } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { controlled } from '../core/overlay/controlled';
import { UiPrimitive } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/pagination';
import { pageRange } from './page-range';

type StepSlot = 'first' | 'prev' | 'next' | 'last';

/** The pages of a list: numbers, and buttons to the pages beside and at the ends. With `to` each of them is a link. */
@Component({
  selector: 'ui-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiButton, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './pagination.html',
})
export class UiPagination {
  private readonly config = useAppConfig();
  private readonly locale = useLocale();

  readonly firstIcon = input<string>();
  readonly prevIcon = input<string>();
  readonly nextIcon = input<string>();
  readonly lastIcon = input<string>();
  readonly ellipsisIcon = input<string>();
  readonly color = input('neutral', { transform: orDefault('neutral') });
  readonly variant = input('outline', { transform: orDefault('outline') });
  readonly activeColor = input('primary', { transform: orDefault('primary') });
  readonly activeVariant = input('solid', { transform: orDefault('solid') });
  readonly showControls = input(true, { transform: orDefault(true) });
  readonly size = input<string>();
  readonly to = input<(page: number) => RouteLocationRaw>();
  readonly page = input<number>();
  readonly defaultPage = input<number>();
  readonly disabled = input<boolean>();
  readonly itemsPerPage = input(10, { transform: orDefault(10) });
  readonly showEdges = input(false, { transform: orDefault(false) });
  readonly siblingCount = input(2, { transform: orDefault(2) });
  readonly total = input(0, { transform: orDefault(0) });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly pageChange = output<number>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly currentPage = controlled(this.page, this.pageChange, () => this.defaultPage() ?? 1);
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / (this.itemsPerPage() || 1))));
  protected readonly items = computed(() => pageRange(this.currentPage(), this.pageCount(), this.siblingCount(), this.showEdges()));

  protected readonly styles = componentTheme('pagination', theme);
  protected readonly ellipsisIconName = computed(() => this.ellipsisIcon() || this.config.ui.icons['ellipsis']);

  protected readonly stepsBefore = computed(() => {
    const start = this.currentPage() === 1;
    return [
      this.step('first', this.firstIcon(), 'chevronDoubleLeft', 'chevronDoubleRight', 1, start, true),
      this.step('prev', this.prevIcon(), 'chevronLeft', 'chevronRight', this.currentPage() - 1, start, this.currentPage() > 1),
    ].filter(({ slot }) => this.showControls() || this.slots()[slot]);
  });
  protected readonly stepsAfter = computed(() => {
    const end = this.currentPage() === this.pageCount();
    return [
      this.step('next', this.nextIcon(), 'chevronRight', 'chevronLeft', this.currentPage() + 1, end, this.currentPage() < this.pageCount()),
      this.step('last', this.lastIcon(), 'chevronDoubleRight', 'chevronDoubleLeft', this.pageCount(), end, true),
    ].filter(({ slot }) => this.showControls() || this.slots()[slot]);
  });

  protected readonly pageLabel = (page: number) => this.locale.t('pagination.page', { page });
  protected goTo(page: number): () => void {
    return () => this.currentPage.set(page);
  }

  private step(slot: StepSlot, icon: string | undefined, ltrIcon: string, rtlIcon: string, page: number, atEnd: boolean, leads: boolean) {
    return {
      slot,
      icon: icon || this.config.ui.icons[this.locale.dir() === 'rtl' ? rtlIcon : ltrIcon],
      label: this.locale.t(`pagination.${slot}`),
      to: leads ? this.to()?.(page) : undefined,
      disabled: atEnd || this.disabled(),
      press: this.goTo(page),
      classes: this.styles()[slot]({ class: this.ui()?.[slot] }),
    };
  }
}
