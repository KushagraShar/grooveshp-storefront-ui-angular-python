import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, contentChildren, input, linkedSignal, signal, viewChild } from '@angular/core';
import type { ReferenceElement } from '@floating-ui/dom';
import { Chart as TanStackChart } from '@tanstack/charts/angular';
import type { ChartDefinition, ChartOptions, ChartPoint } from '@tanstack/charts/angular';
import { useAppConfig } from '@core/app-config';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiPopper } from '../core/overlay/popper';
import type { PopperPlacement } from '../core/overlay/popper';
import { UiPresence, usePresence } from '../core/overlay/presence';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/chart';
import tooltipTheme from '../theme/tooltip';
import { dataChartDefinition } from './data-chart';
import type { ChartCategory, ChartCell, ChartRow, ChartType } from './data-chart';

type AnyDefinition = ChartDefinition<any, any, any>;
type AnyPoint = ChartPoint<any, any, any>;

const COLOR_COUNT = 6;
const DEFAULT_HEIGHT = 300;

const TOOLTIP_PLACEMENT: PopperPlacement = { side: 'top', sideOffset: 12, collisionPadding: 8, updatePositionStrategy: 'always' };

interface TooltipRow {
  label: string;
  value: string;
  color: string;
  active?: boolean;
}

/** What the tooltip is about. */
interface ChartFocus {
  primaryPoint: AnyPoint;
  points: readonly AnyPoint[];
  title?: string;
  rows: readonly TooltipRow[];
  /** All of it in one line, for who cannot see it. */
  spoken: string;
}

/**
 * A line, area, bar or ring chart of `data`, or whatever a TanStack Charts `definition` draws.
 *
 * Slot: `tooltip`, given the `points` in focus, the `primaryPoint` among them, and the `title` and `rows` drawn without it.
 */
@Component({
  selector: 'ui-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, TanStackChart, UiAttrs, UiPopper, UiPresence],
  host: { 'data-host': '' },
  templateUrl: './chart.html',
})
export class UiChart {
  private readonly themeColors = Object.keys(useAppConfig().ui.colors);
  private readonly locale = useLocale().code;

  readonly type = input<ChartType, ChartType | undefined>('line', { transform: orDefault<ChartType>('line') });
  readonly data = input<readonly ChartRow[]>();
  /** The column that names each row: along the x axis, or the parts of a ring. */
  readonly index = input<string>();
  /** The columns with the numbers. */
  readonly categories = input<readonly (string | ChartCategory)[]>();
  /** In turn for each series, or for each part of a ring: names of the theme's colours, or CSS. */
  readonly colors = input<readonly string[]>();
  readonly stacked = input<boolean>();
  readonly curve = input<string>();
  readonly points = input<boolean>();
  readonly grid = input(true, { transform: orDefault(true) });
  readonly xAxis = input(true, { transform: orDefault(true) });
  readonly yAxis = input(true, { transform: orDefault(true) });
  readonly xLabel = input<string>();
  readonly yLabel = input<string>();
  readonly legend = input<boolean>();
  readonly tooltip = input(true, { transform: orDefault(true) });
  readonly transition = input(true, { transform: orDefault(true) });
  /** Of a ring, in pixels. */
  readonly thickness = input(24, { transform: orDefault(24) });
  readonly height = input<number>();
  readonly aspectRatio = input<number>();
  readonly ariaLabel = input<string>();
  readonly ariaDescription = input<string>();
  /** Draws this in place of the data. */
  readonly definition = input<AnyDefinition>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly styles = componentTheme('chart', theme, () => ({ type: this.type() }));
  private readonly tooltipStyles = componentTheme('tooltip', tooltipTheme, () => ({}));
  protected readonly tooltipClasses = computed(() => this.tooltipStyles().content({ class: this.styles().tooltip({ class: this.ui()?.['tooltip'] }) }));

  private readonly series = computed(() => (this.categories() ?? []).map((category) => {
    const { key, label, color }: ChartCategory = typeof category === 'string' ? { key: category } : category;
    return { key, label: label ?? key, color };
  }));

  /** `--ts-chart-1` and on, which the marks are drawn in. Each time round the colours are nearer to the page's. */
  protected readonly colorVariables = computed(() => {
    const isDonut = this.type() === 'donut';
    const given = this.colors();
    const palette = given?.length ? given : Array.from({ length: COLOR_COUNT }, (_, i) => `var(--ui-chart-${i + 1})`);
    const count = Math.max(isDonut ? this.data()?.length ?? 0 : this.series().length, palette.length);
    return Object.fromEntries(Array.from({ length: count }, (_, i) => {
      const own = isDonut ? undefined : this.series()[i]?.color;
      const color = this.cssColor(own ?? palette[i % palette.length]!);
      const round = own ? 0 : Math.floor(i / palette.length);
      return [`--ts-chart-${i + 1}`, round ? `color-mix(in oklab, ${color} ${Math.round(100 * 0.65 ** round)}%, var(--ui-bg))` : color];
    }));
  });

  private readonly formatNumber = computed(() => {
    const { format } = new Intl.NumberFormat(this.locale());
    return (value: number) => format(value);
  });

  private readonly drawn = computed((): AnyDefinition => this.definition() ?? dataChartDefinition({
    type: this.type(),
    data: this.data() ?? [],
    index: this.index() ?? '',
    series: this.series(),
    stacked: this.stacked(),
    curve: this.curve(),
    points: this.points(),
    grid: this.grid(),
    xAxis: this.xAxis(),
    yAxis: this.yAxis(),
    xLabel: this.xLabel(),
    yLabel: this.yLabel(),
    legend: this.legend(),
    transition: this.transition(),
    thickness: this.thickness(),
    format: this.formatNumber(),
  }));

  private readonly pixelHeight = computed(() => this.height() ?? (this.aspectRatio() ? undefined : DEFAULT_HEIGHT));
  protected readonly options = computed((): ChartOptions<unknown> => ({
    definition: this.drawn(),
    ariaLabel: this.ariaLabel() || this.series().map(({ label }) => label).join(', ') || 'Chart',
    ariaDescription: this.ariaDescription(),
    height: this.pixelHeight(),
    aspectRatio: this.aspectRatio(),
    class: this.styles().base({ class: this.ui()?.['base'] }),
    onFocusChange: point => this.primaryPoint.set(point),
    onFocusGroupChange: points => this.groupPoints.set(points),
    onRender: () => this.measured.set(true),
  }));

  /** The server draws at a width it guesses, so a chart with a height of its own shows once the browser has drawn it. */
  private readonly measured = signal(false);
  protected readonly isShown = computed(() => this.measured() || (!this.height() && !!this.aspectRatio()));

  private readonly primaryPoint = signal<AnyPoint | null>(null);
  private readonly groupPoints = signal<readonly AnyPoint[]>([]);
  private readonly focus = computed((): ChartFocus | undefined => {
    const primaryPoint = this.primaryPoint();
    if (!primaryPoint || !this.tooltip() || this.drawn().tooltip) return undefined;
    const group = this.groupPoints();
    const points = group.includes(primaryPoint) ? group : [primaryPoint];
    return { primaryPoint, ...(this.definition() ? this.describe(points, primaryPoint) : this.describeData(points, primaryPoint)) };
  });
  /** What the tooltip says, which it goes on saying while it fades. */
  protected readonly told = linkedSignal<ChartFocus | undefined, ChartFocus | undefined>({
    source: this.focus,
    computation: (focus, previous) => focus ?? previous?.value,
  });
  protected readonly presence = usePresence(() => !!this.focus());
  protected readonly isFocused = computed(() => !!this.focus());
  protected readonly placement = TOOLTIP_PLACEMENT;

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  /** Where the point in focus is on the screen. */
  protected readonly anchor: ReferenceElement = {
    getBoundingClientRect: () => {
      const { left, top } = this.root().nativeElement.getBoundingClientRect();
      const { x = 0, y = 0 } = this.told()?.primaryPoint ?? {};
      return new DOMRect(left + x, top + y, 0, 0);
    },
  };

  private cssColor(color: string): string {
    if (color === 'neutral') return 'var(--ui-bg-inverted)';
    return this.themeColors.includes(color) ? `var(--ui-${color})` : color;
  }

  private describeData(focused: readonly AnyPoint[], primaryPoint: AnyPoint): Omit<ChartFocus, 'primaryPoint'> {
    const format = this.formatNumber();
    if (this.type() === 'donut') {
      const index = this.index() ?? '';
      return tell(focused, focused.map(({ datum, color }) => ({ label: String(datum[index]), value: format(datum.value), color })));
    }
    const place = (point: AnyPoint) => this.series().findIndex(({ key }) => key === (point.datum as ChartCell).category);
    const points = [...focused].sort((a, b) => place(a) - place(b));
    return tell(points, points.map(point => ({
      label: this.series()[place(point)]?.label ?? '',
      value: format(point.datum.value),
      color: point.color,
      active: points.length > 1 && point === primaryPoint,
    })), String(points[0]?.datum.x ?? ''));
  }

  private describe(points: readonly AnyPoint[], primaryPoint: AnyPoint): Omit<ChartFocus, 'primaryPoint'> {
    const { scales } = this.drawn() as { scales?: { y?: { axis?: { label?: string | { text: string } } } } };
    const label = scales?.y?.axis?.label;
    const axisLabel = (typeof label === 'object' ? label.text : label) ?? '';
    return tell(points, points.map(point => ({
      // A point of no group has the id of its mark for a group's name.
      label: point.group === null ? axisLabel : point.groupLabel,
      value: String(point.yValue),
      color: point.color,
      active: points.length > 1 && point === primaryPoint,
    })), String(points[0]?.xValue ?? ''));
  }
}

function tell(points: readonly AnyPoint[], rows: readonly TooltipRow[], title?: string): Omit<ChartFocus, 'primaryPoint'> {
  const spoken = [title, ...rows.map(({ label, value }) => `${label} ${value}`)].filter(Boolean).join(', ');
  return { points, rows, title, spoken };
}
