import { computed, isDevMode } from '@angular/core';
import { log } from '@core/log';
import { usePreviewMode } from '@core/preview-mode';
import { useUserSession } from '@core/session';

export function useAuthPreviewMode() {
  const { user } = useUserSession();
  const shouldEnable = computed(() => {
    return (user()?.isSuperuser || isDevMode() || process.env.NODE_ENV === 'development') ?? false;
  });

  return usePreviewMode({
    shouldEnable: () => {
      return shouldEnable();
    },
    onEnable: () => {
      log.info('preview', 'Preview mode enabled');
    },
    onDisable: () => {
      log.info('preview', 'Preview mode disabled');
    },
  });
}
