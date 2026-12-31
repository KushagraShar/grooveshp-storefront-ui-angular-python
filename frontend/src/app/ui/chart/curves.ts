/** Lines through points, drawn as D3's `curveMonotoneX` and `curveStep` draw them, whose package the page would load for these two alone. */

type Point = readonly [x: number, y: number];

const round = (value: number) => Math.round(value * 100) / 100;
const sign = (value: number) => (value < 0 ? -1 : 1);

function innerTangent([x0, y0]: Point, [x1, y1]: Point, [x2, y2]: Point): number {
  const h0 = x1 - x0;
  const h1 = x2 - x1;
  const s0 = (y1 - y0) / (h0 || (h1 < 0 ? -0 : 0));
  const s1 = (y2 - y1) / (h1 || (h0 < 0 ? -0 : 0));
  const p = (s0 * h1 + s1 * h0) / (h0 + h1);
  return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
}

function edgeTangent([x0, y0]: Point, [x1, y1]: Point, tangent: number): number {
  const h = x1 - x0;
  return h ? ((3 * (y1 - y0)) / h - tangent) / 2 : tangent;
}

function monotone(points: readonly Point[]): string {
  if (points.length < 3) return points.slice(1).map(([x, y]) => `L${round(x)},${round(y)}`).join('');
  const last = points.length - 1;
  const tangents = points.map((point, i) => (i > 0 && i < last ? innerTangent(points[i - 1]!, point, points[i + 1]!) : 0));
  tangents[0] = edgeTangent(points[0]!, points[1]!, tangents[1]!);
  tangents[last] = edgeTangent(points[last - 1]!, points[last]!, tangents[last - 1]!);
  return points.slice(1).map(([x1, y1], i) => {
    const [x0, y0] = points[i]!;
    const dx = (x1 - x0) / 3;
    return `C${round(x0 + dx)},${round(y0 + dx * tangents[i]!)},${round(x1 - dx)},${round(y1 - dx * tangents[i + 1]!)},${round(x1)},${round(y1)}`;
  }).join('');
}

function step(points: readonly Point[]): string {
  return points.slice(1).map(([x1, y1], i) => {
    const [x0, y0] = points[i]!;
    const middle = round((x0 + x1) / 2);
    return `L${middle},${round(y0)}L${middle},${round(y1)}L${round(x1)},${round(y1)}`;
  }).join('');
}

function curve(segments: (points: readonly Point[]) => string) {
  const line = (points: readonly Point[]) => (points[0] ? `M${round(points[0][0])},${round(points[0][1])}${segments(points)}` : '');
  return {
    line,
    area: (top: readonly Point[], bottom: readonly Point[]) => {
      if (!top.length) return '';
      const back = [...bottom].reverse();
      return `${line(top)}L${round(back[0]![0])},${round(back[0]![1])}${segments(back)}Z`;
    },
  };
}

export const CHART_CURVES = { monotone: curve(monotone), step: curve(step) };
