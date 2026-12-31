import { computed } from '@angular/core';
import { useApp, useState } from '@core/app-context';
import { useLocaleRoute } from '@core/i18n';
import { useRoute, useRouter } from '@core/routing/router';
import { Flow2path, Flows } from '@shared/constants/index';
import type { AllAuthFlow } from '@shared/openapi-allauth/types.gen';
import type {
  AllAuthResponse,
  AllAuthResponseError,
  AuthenticatorTypeValues,
  FlowPathValue,
} from '@shared/types/all-auth';
import { flowsOf, pathForFlow, returnPath, sortAuthenticatorTypes } from '@app/utils/auth';
import useAuthInfo from './use-auth-info';

/** One way to answer a second-factor or re-authentication challenge. */
export interface MfaMethod {
  /** `<flow id>:<authenticator type>`, or the flow id alone for a flow with no types. */
  key: string;
  id: AllAuthFlow['id'];
  /** The authenticator type, when the flow has them. */
  type?: AuthenticatorTypeValues;
  path: FlowPathValue;
  /** Whether the page on screen is one of this way's steps. */
  current?: boolean;
}

/** A way to answer the second-factor challenge: always one authenticator type. */
export type MfaAuthenticateMethod = MfaMethod & { type: AuthenticatorTypeValues };

/**
 * The other factors a shopper in allauth's `mfa_authenticate` step can
 * use, in the order the shopper is offered them. The one on screen is
 * left out: it is this page. `next` is where the sign-in was going.
 */
export function useMfaAuthenticateMethods() {
  const router = useRouter();
  const localeRoute = useLocaleRoute();
  const authInfo = useAuthInfo();

  const flow = computed(() => authInfo?.pendingFlow);
  // Carried on to the other factors' pages only as a path of this store.
  const next = returnPath(router.currentRoute().query.next);

  const alternatives = computed<MfaAuthenticateMethod[]>(() => {
    const pending = flow();
    if (!pending?.types) return [];
    return sortAuthenticatorTypes(pending.types)
      .map((type) => ({
        key: `${pending.id}:${type}`,
        id: pending.id,
        type,
        path: pathForFlow(pending, type)!,
      }))
      .filter((method) => localeRoute(method.path)?.path !== router.currentRoute().path);
  });

  return { flow, next, alternatives };
}

/**
 * Every way the shopper can re-authenticate, from the flows allauth lists
 * in the last auth response (`auth-state`): the password, and one entry
 * per authenticator type of the `mfa_reauthenticate` flow, sorted, and the
 * code mailed to the shopper's address. A way is `current` on any of its
 * steps (the emailed code has two pages), and `others` leaves it out.
 */
export function useMfaReauthenticationMethods() {
  const { $routeBaseName } = useApp();
  const route = useRoute();
  const router = useRouter();

  const routeName = computed(() => $routeBaseName(route));
  const authState = useState<AllAuthResponse | AllAuthResponseError>('auth-state');

  // Carried on to the other ways' pages only as a path of this store.
  const next = returnPath(router.currentRoute().query.next);

  const flows = computed(() => {
    const state = authState();
    if (!state) return [];
    return flowsOf(state);
  });

  // The page of each step the way has: the entry path, and the step a flow
  // under way resumes at (`Flow2path`'s `<id>:pending`).
  const isCurrent = (id: string, path: string) =>
    path === routeName() || Flow2path[`${id}:pending` as keyof typeof Flow2path] === routeName();

  const methods = computed<MfaMethod[]>(() =>
    flows().flatMap((flow): MfaMethod[] => {
      if (flow.id !== Flows.MFA_REAUTHENTICATE) {
        // The way's first step, also while a code is already on its way.
        const path = pathForFlow({ id: flow.id })!;
        return [{ key: flow.id, id: flow.id, path, current: isCurrent(flow.id, path) }];
      }
      return sortAuthenticatorTypes(flow.types).map((type) => {
        const path = pathForFlow(flow, type)!;
        return { key: `${flow.id}:${type}`, id: flow.id, type, path, current: isCurrent(flow.id, path) };
      });
    }),
  );

  const others = computed(() => methods().filter((method) => !method.current));

  return { next, routeName, methods, others };
}
