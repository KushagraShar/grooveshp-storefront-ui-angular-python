import { computed } from '@angular/core';
import { useState } from '@core/app-context';
import { reactiveState } from '@core/reactivity';
import type { AllAuthResponse, AllAuthResponseError } from '@shared/types/all-auth';
import { authInfo } from '@app/utils/auth';

export default function () {
  const auth = useState<AllAuthResponse | AllAuthResponseError>('auth-state');

  const isAuthenticated = computed(() => authInfo(auth()).isAuthenticated);
  const requiresReauthentication = computed(() => authInfo(auth()).requiresReauthentication);
  const user = computed(() => authInfo(auth()).user);
  const pendingFlow = computed(() => authInfo(auth()).pendingFlow);

  // reactiveState() unwraps the signals, so callers read authInfo.isAuthenticated
  // (not authInfo.isAuthenticated()) and still follow changes.
  return reactiveState({ isAuthenticated, requiresReauthentication, user, pendingFlow });
}
