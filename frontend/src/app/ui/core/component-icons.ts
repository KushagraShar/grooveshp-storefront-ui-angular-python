import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';

/** The icon inputs of a component that has one at either end: a button, a badge, a field. */
export interface ComponentIcons {
  icon?: string;
  leading?: boolean;
  leadingIcon?: string;
  trailing?: boolean;
  trailingIcon?: string;
  loading?: boolean;
  loadingIcon?: string;
}

/** Which ends have an icon, and which one: `icon` goes first unless `trailing` says last, and a spinner takes its place while loading. */
export function useComponentIcons(inputs: () => ComponentIcons): {
  isLeading: Signal<boolean>;
  isTrailing: Signal<boolean>;
  /** The icon drawn at the start, if any. */
  startIcon: Signal<string | undefined>;
  /** The icon drawn at the end, if any. */
  endIcon: Signal<string | undefined>;
} {
  const config = useAppConfig();
  const props = computed(inputs);
  const spinner = () => props().loadingIcon || config.ui.icons['loading'];
  const isLeading = computed(() => {
    const { icon, leading, trailing, loading, leadingIcon } = props();
    return !!(icon && leading) || !!(icon && !trailing) || !!(loading && !trailing) || !!leadingIcon;
  });
  const isTrailing = computed(() => {
    const { icon, trailing, loading, trailingIcon } = props();
    return !!(icon && trailing) || !!(loading && trailing && !isLeading()) || (!!trailingIcon && trailing !== false);
  });
  return {
    isLeading,
    isTrailing,
    startIcon: computed(() => (isLeading() ? (props().loading ? spinner() : props().leadingIcon || props().icon) : undefined)),
    endIcon: computed(() => (isTrailing() ? (props().loading && !isLeading() ? spinner() : props().trailingIcon || props().icon) : undefined)),
  };
}
