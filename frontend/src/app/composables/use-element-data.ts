import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import type { TableColumn } from '@ui/table/table';
import type { TreeItem } from '@ui/tree/tree-item';
import { useAppConfig } from '@core/app-config';
import { useMediaQuery } from '@core/browser';
import { useI18n } from '@core/i18n';
import { isClient } from '@core/platform';
import type { SettingsPointer } from '@shared/types/builder';
import { UI_BINDINGS } from '@app/utils/ui-components';
import type { UiListBinding } from '@app/utils/ui-components';
import { chartNumber, hasContent, ringSeries, ringShare, styleClasses } from '@app/utils/ui-element';
import type { UiPart } from '@app/utils/ui-element';
import { useBuilderSurface } from './use-builder-canvas';
import { useElementDraws } from './use-element-draws';

/** A column of a table, as the merchant left it and with its place among those that are drawn. */
interface DrawnColumn extends TableColumn<UiPart> {
  id: string;
  source: UiPart;
  at: number;
}

/** An item of a tree as `UiTree` takes it, and as the merchant left it. */
export interface TreeNode extends TreeItem {
  value: string;
  source: UiPart;
  children?: TreeNode[];
}

/** Enter and Space on an item reach the tree, which follows no link and opens no level by them: they press the row. */
const pressRow: TreeItem['onSelect'] = (event) => {
  event.preventDefault();
  const { type, target } = event.detail.originalEvent;
  if (type === 'keydown') (target as HTMLElement).closest<HTMLElement>('a, button')?.click();
};

/** The colours of the library for what a merchant gave none, and how much of each is left: with the colour of a title mixed in they stand out from any ground of a section, light or dark. */
const CHART_COLORS = 6;
const COLOR_LEFT = 70;
const standingOut = (color: string, left = COLOR_LEFT) =>
  `color-mix(in oklab, ${color} ${left}%, var(--ui-text-highlighted))`;

/** How many columns a row has a text for, and how many series a point has a number for (`GROUPS`). */
const PLACES = { cells: 8, values: 6 } as const;

/** Where the text of a cell stands in the settings of its row. */
const cellName = (column: UiPart) => `c${(column.place as number) + 1}`;
const cellText = (row: UiPart, column: UiPart) =>
  (row.cells as Record<string, string> | undefined)?.[cellName(column)];

const SIDE: Readonly<Record<string, string>> = { center: 'text-center', end: 'text-end tabular-nums' };

/** The elements drawn from data. */
const FROM_DATA: ReadonlySet<string> = new Set([
  'table',
  'chart',
  'tree',
  'pricing_plans',
  'progress',
  'progress_group',
]);
export const isFromData = (type: string): boolean => FROM_DATA.has(type);

/**
 * The elements a merchant fills with data: a table, a chart, a tree, plans and
 * the two bars. What is half filled is left out, and noted on the editor's
 * preview; a text of the store is always drawn as text, never as HTML.
 */
export function useElementData(
  type: () => string,
  part: () => UiPart,
  settingsOf: (item: UiPart) => Record<string, unknown>,
) {
  const { t, locale } = useI18n();
  const draws = useElementDraws();
  const onCanvas = useBuilderSurface() === 'canvas';
  const { icons } = useAppConfig().ui;
  const calm: Signal<boolean> = isClient ? useMediaQuery('(prefers-reduced-motion: reduce)') : signal(false);

  const drawnOf = (list: UiListBinding, items: unknown) =>
    ((items as UiPart[] | undefined) ?? []).filter((item) => onCanvas || draws.item(list, item));
  const listOf = (prop: string) =>
    drawnOf(UI_BINDINGS[type()]!.lists!.find((list) => list.prop === prop)!, part()[prop]);
  /** What a merchant wrote, or on the editor's preview that it has no name yet, in two words: a sentence would push the names beside it out of their place. */
  const named = (words: unknown) => (hasContent(words) ? (words as string) : t('builder_canvas.unnamed'));

  const columns = computed(() =>
    listOf('columns')
      .filter(({ place }) => (place as number) < PLACES.cells)
      .map((source, at): DrawnColumn => {
        const placed = SIDE[source.align as string];
        return {
          id: source.nodeId!,
          header: named(source.label),
          accessorFn: (row) => cellText(row, source),
          meta: { class: { th: placed, td: placed } },
          source,
          at,
        };
      }),
  );

  const chart = computed(() => {
    const own = part();
    const all = listOf('categories').filter(({ place }) => (place as number) < PLACES.values);
    const points = listOf('data');
    const label = (own.ariaLabel as string | undefined) || all.map(({ label }) => label).join(', ');
    /** Two points of one name are two points: the chart tells them apart by it, so the later ones get a mark nobody sees. */
    const names = new Map<string, number>();
    const nameOf = (words: string) => {
      const before = names.get(words) ?? 0;
      names.set(words, before + 1);
      return `${words}${'\u200B'.repeat(before)}`;
    };
    // A ring shows how one whole is shared: one series, and what has a part in it. All the numbers are in the table.
    const ring = own.type === 'donut';
    const series = ring ? [ringSeries(own)!] : all;
    const shown = ring ? points.filter((point) => ringShare(own, point)) : points;
    // A line needs two numbers beside each other: one that stands alone is a dot, or it would not be seen.
    const says = (at: number, one: UiPart) => shown[at] !== undefined && chartNumber(shown[at], one) !== undefined;
    const alone =
      !ring &&
      own.type !== 'bar' &&
      series.some((one) => shown.some((_, at) => says(at, one) && !says(at - 1, one) && !says(at + 1, one)));
    return {
      all,
      points,
      label,
      props: {
        index: 'name',
        categories: series.map(({ place, label, color }) => ({
          key: `v${(place as number) + 1}`,
          label: named(label),
          color: color && color !== 'neutral' ? standingOut(`var(--ui-${color as string})`) : color,
        })),
        // A ring has a colour for each part: each time round the colours are nearer to the title's.
        colors: Array.from({ length: Math.max(CHART_COLORS, ring ? shown.length : 0) }, (_, at) =>
          standingOut(
            `var(--ui-chart-${(at % CHART_COLORS) + 1})`,
            Math.round(COLOR_LEFT * 0.65 ** Math.floor(at / CHART_COLORS)),
          ),
        ),
        ...(alone && { type: 'line', points: true }),
        data: shown.map(({ label, values }) => ({ name: nameOf(named(label)), ...(values as object) })),
        ariaLabel: label,
        transition: own.transition !== false && !calm(),
      },
    };
  });

  /** The levels of a tree that are open, once the visitor has opened or closed one. */
  const opened = signal<string[] | undefined>(undefined);
  const nodesOf = (items: unknown): TreeNode[] =>
    drawnOf(UI_BINDINGS.tree!.lists![0]!, items).map((item) => {
      const { children: _, label, ...settings } = settingsOf(item);
      const children = nodesOf(item.children);
      return {
        ...settings,
        label: named(label),
        value: item.nodeId!,
        source: item,
        ...(children.length > 0 && { children }),
        // Nothing is chosen in it: a press opens an item, or follows its link.
        onSelect: pressRow,
      };
    });
  const nodes = computed(() => nodesOf(part().items));
  const everyOne = (nodes: readonly TreeNode[]): TreeNode[] =>
    nodes.flatMap((node) => [node, ...everyOne(node.children ?? [])]);
  const expanded = computed(() => {
    const open = onCanvas ? everyOne(nodes()) : everyOne(nodes()).filter(({ defaultExpanded }) => defaultExpanded);
    return (!onCanvas && opened()) || open.map(({ value }) => value);
  });
  const keyOf = (node: TreeItem) => (node as TreeNode).value;
  const onExpanded = (next: string[]) => {
    opened.set(next);
  };
  /** What the browser found is in closed levels: each opens, whichever of them it asked (`useElementItems`). */
  const openFound = (event: Event) => {
    const levels: string[] = [];
    for (
      let level = (event.target as Element).closest<HTMLElement>('[data-level]');
      level;
      level = level.parentElement!.closest<HTMLElement>('[data-level]')
    )
      levels.push(level.dataset.level!);
    opened.set([...new Set([...(opened() ?? expanded()), ...levels])]);
    event.stopPropagation();
  };
  const tree = computed(() => {
    const {
      style,
      disabled,
      trailingIcon = icons.chevronDown,
      expandedIcon = icons.folderOpen,
      collapsedIcon = icons.folder,
    } = part() as UiPart & Partial<Record<string, string>>;
    return { disabled: !!disabled, trailingIcon, expandedIcon, collapsedIcon, ui: styleClasses(style) };
  });

  const plans = computed(() => (type() === 'pricing_plans' ? listOf('plans') : []));
  /** The plans stand one under the other, each with its words on one side and its price on the other. */
  const across = computed(() => part().orientation === 'vertical');

  const nameBar = () => part().label as string;

  const DRAWN: Readonly<Record<string, () => Record<string, unknown>>> = {
    table: () => ({ columns: columns(), data: listOf('data') }),
    chart: () => chart().props,
    tree: () => ({
      items: nodes(),
      label: undefined,
      'aria-label': part().label || t('elements.tree'),
      getKey: keyOf,
      expanded: expanded(),
      onBeforematchCapture: openFound,
      'onUpdate:expanded': onExpanded,
    }),
    pricing_plans: () => ({ orientation: across() ? 'vertical' : 'horizontal' }),
    // Its name and number stand over it, so both are read whatever the length of the bar.
    progress: () => ({ label: undefined, status: undefined, getValueLabel: nameBar }),
    progress_group: () => ({
      items: listOf('items').map((item) => ({ ...settingsOf(item), label: named(item.label), source: item })),
    }),
  };

  return {
    props: computed(() => DRAWN[type()]!()),
    /** How many items of its list are drawn, for a component laid out by them. */
    count: computed(() => plans().length),
    columns,
    /** What a cell of a table says on the editor's preview: the first of a row with nothing in it says that it is empty. */
    cellOf: (row: UiPart, { source, at }: DrawnColumn) =>
      at === 0 && !hasContent(row.cells) ? t('builder_canvas.empty_row') : (cellText(row, source) ?? ''),
    cellPointer: ({ source }: DrawnColumn): SettingsPointer => `/cells/${cellName(source)}`,
    chart,
    tree,
    plans,
    across,
    percent: computed(() =>
      new Intl.NumberFormat(locale(), { style: 'percent' }).format((part().modelValue as number) / 100),
    ),
  };
}
