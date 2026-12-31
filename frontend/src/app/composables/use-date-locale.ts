import { computed } from '@angular/core';
import { useApp } from '@core/app-context';

export function useDateLocale() {
  const { $i18n } = useApp();

  const dateLocale = computed(() => {
    const currentLocale = $i18n.locales().find((l) => l.code === $i18n.locale());
    return currentLocale?.language || 'en-US';
  });

  return {
    dateLocale,
  };
}
