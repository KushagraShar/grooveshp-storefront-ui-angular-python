import type { RootAttrs } from '../core/attrs';

/** What a progress bar says of itself: how far it is, or, without a value, that nobody knows. */
export function progressBarAttrs(value: number | null, max = 100, label = value === null ? undefined : `${Math.round((value / max) * 100)}%`, text?: string): RootAttrs {
  return {
    'role': 'progressbar',
    'aria-valuemax': max,
    'aria-valuemin': 0,
    'aria-valuenow': value,
    'aria-valuetext': text,
    'aria-label': label,
    ...progressState(value, max),
  };
}

/** The state both the bar and its indicator carry. */
export function progressState(value: number | null, max = 100): RootAttrs {
  return {
    'data-state': value === null ? 'indeterminate' : value === max ? 'complete' : 'loading',
    'data-value': value,
    'data-max': max,
  };
}
