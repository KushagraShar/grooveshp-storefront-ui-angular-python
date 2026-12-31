import { useState } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { navigateTo } from '@core/routing/navigation';
import type { AllAuthFlow } from '@shared/openapi-allauth/types.gen';
import type { AuthChangeEventType } from '@shared/types/all-auth';
import useAuthInfo from './use-auth-info';

/**
 * A page that makes sense only in one step of an allauth flow sends
 * everyone else to the home page. Await it in the component's `asyncSetup`.
 *
 * `useAuthEventGuard(event)`: the auth plugin's last event (`authEvent`)
 * is `event`. While it is still unset the plugin has not decided yet, and
 * the page stays.
 */
export async function useAuthEventGuard(expected: AuthChangeEventType) {
  const authEvent = useState<AuthChangeEventType>('authEvent');
  const localePath = useLocalePath();

  if (authEvent() !== undefined && authEvent() !== expected) {
    await navigateTo(localePath('index'));
  }
}

/** `usePendingFlowGuard(id)`: allauth's pending flow is the one named `id`. */
export async function usePendingFlowGuard(id: AllAuthFlow['id']) {
  const authInfo = useAuthInfo();
  const localePath = useLocalePath();

  if (authInfo?.pendingFlow?.id !== id) {
    await navigateTo(localePath('index'));
  }
}
