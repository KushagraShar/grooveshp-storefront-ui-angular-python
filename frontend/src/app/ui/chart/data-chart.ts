import { areaY, barY, colorLegend, colorLegendItems, defineChart, group, lineY, ruleY } from '@tanstack/charts';
import { crosshair } from '@tanstack/charts/crosshair';
import { decorative } from '@tanstack/charts/mark/decorative';
import { pie, polar, radialArc } from '@tanstack/charts/polar';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal';
import { scalePoint } from '@tanstack/charts/scales/point';
import { CHART_CURVES } from './curves';

export type ChartType = 'line' | 'area' | 'bar' | 'donut';
export type ChartRow = Readonly<Record<string, unknown>>;

/** One series of a chart: the column its numbers are in. */
export interface ChartCategory {
  key: string;
  label?: string;
  color?: string;
}

/** A chart that is described by its data, not by its marks. */
export interface DataChart {
  type: ChartType;
  data: readonly ChartRow[];
  /** The column that names each row: along the x axis, or the parts of a ring. */
  index: string;
  series: readonly { key: string; label: string }[];
  stacked?: boolean;
  curve?: string;
  points?: boolean;
  grid: boolean;
  xAxis: boolean;
  yAxis: boolean;
  xLabel?: string;
  yLabel?: string;
  /** Shown where there is more than one thing to name, unless said otherwise. */
  legend?: boolean;
  transition: boolean;
  /** Of a ring, in pixels. */
  thickness: number;
  format: (value: number) => string;
}

/** A number of the chart: where it starts and ends on the y axis, which for a stacked one is on top of those before it. */
export interface ChartCell {
  x: string;
  category: string;
  value: number | undefined;
  base: number | undefined;
  top: number | undefined;
}

const seriesColor = (at: number) => `var(--ts-chart-${at + 1})`;

function cellsOf({ data, index, series, stacked }: DataChart): ChartCell[] {
  return data.flatMap((row) => {
    let above = 0;
    let below = 0;
    return series.map(({ key: category }) => {
      const x = row[index] as string;
      const value = row[category];
      if (typeof value !== 'number' || !Number.isFinite(value)) return { x, category, value: undefined, base: undefined, top: undefined };
      const base = !stacked ? 0 : value < 0 ? below : above;
      if (value < 0) below += value;
      else above += value;
      return { x, category, value, base, top: base + value };
    });
  });
}

function legendOf({ series }: DataChart) {
  const labels = new Map(series.map(({ key, label }) => [key, label]));
  return colorLegend({
    items: colorLegendItems({ justify: 'center', gap: 16, label: { format: value => labels.get(String(value)) ?? String(value) } }),
  });
}

function donut(chart: DataChart) {
  const { data, index, series, thickness, transition, legend } = chart;
  const nameOf = (row: ChartRow) => String(row[index]);
  const labels = data.map(nameOf);
  const [whole] = series;
  return defineChart({
    marks: [
      polar({
        marks: [
          radialArc(pie(data, { value: row => (whole ? row[whole.key] as number : undefined) }), {
            innerRadius: ({ radius }) => Math.max(radius - thickness, 0),
            color: nameOf,
            key: nameOf,
          }),
        ],
        scales: { angle: null, radius: null },
      }),
    ],
    scales: { x: null, y: null },
    svgAnimation: transition,
    color: {
      scale: scaleOrdinal<string, string>().domain(labels).range(labels.map((_, i) => seriesColor(i))),
      legend: legend ?? labels.length > 1 ? legendOf(chart) : undefined,
    },
  });
}

function marksOf({ type, series, curve: name, points, stacked }: DataChart, cells: readonly ChartCell[]) {
  const channels = { x: 'x', y: 'value', z: 'category', color: 'category' } as const;
  const curve = name === 'monotone' || name === 'step' ? CHART_CURVES[name] : undefined;
  const focusLine = crosshair({ x: true, y: false });
  switch (type) {
    case 'bar': return [
      barY(cells, stacked
        ? { ...channels, inset: 1, radius: { end: 4, stack: 'outer' } }
        : { ...channels, inset: 1, radius: { end: 4 }, layout: group({ padding: 0.1 }) }),
      ruleY([0]),
    ];
    case 'area': return [
      ...series.flatMap(({ key }, i) => {
        const own = cells.filter(({ category }) => category === key);
        return [
          decorative(areaY(own, { x: 'x', y1: 'base', y2: 'top', z: 'category', color: 'category', curve, fill: `url(#area-${i + 1})`, fillOpacity: 1 })),
          lineY(own, { x: 'x', y: 'top', z: 'category', color: 'category', curve, strokeWidth: 2 }),
        ];
      }),
      focusLine,
    ];
    default: return [lineY(cells, { ...channels, curve, strokeWidth: 2, points }), focusLine];
  }
}

/** The marks, axes and colours that draw `chart`. */
export function dataChartDefinition(chart: DataChart) {
  if (chart.type === 'donut') return donut(chart);
  const { type, series, grid, xAxis, yAxis, xLabel, yLabel, legend, transition, format } = chart;
  return defineChart({
    marks: marksOf(chart, cellsOf(chart)),
    scales: {
      x: {
        scale: type === 'bar' ? () => scaleBand<string>().padding(0.2) : () => scalePoint<string>().padding(0),
        axis: xAxis ? { label: xLabel } : false,
      },
      y: { scale: scaleLinear, nice: true, grid, side: 'left', axis: yAxis ? { label: yLabel, ticks: { format } } : false },
    },
    color: {
      scale: scaleOrdinal<string, string>().domain(series.map(({ key }) => key)).range(series.map((_, i) => seriesColor(i))),
      legend: legend ?? series.length > 1 ? legendOf(chart) : undefined,
    },
    gradients: type !== 'area' ? undefined : series.map((_, i) => ({
      id: `area-${i + 1}`,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 1,
      stops: [{ offset: 0, color: seriesColor(i), opacity: 0.4 }, { offset: 1, color: seriesColor(i), opacity: 0.05 }],
    })),
    svgAnimation: transition,
    focus: 'group-x',
    // By default only a point within 48 pixels is focused, which leaves dead zones between values far apart.
    maxFocusDistance: Number.POSITIVE_INFINITY,
  });
}
