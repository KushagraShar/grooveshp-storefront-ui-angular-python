import { computed, signal } from '@angular/core';
import type { AsyncDataRequestStatus } from '@core/async-data';
import { log } from '@core/log';
import { deepSignal } from '@core/reactivity';
import { useRequestHeaders } from '@core/request';
import { useUserSession } from '@core/session';
import { defineStore } from '@core/store';
import { ALLAUTH_CONFIG_URL, AuthenticatorType } from '@shared/constants/index';
import type {
  AllAuthAuthenticatedResponse,
  GetAllauthAppV1AccountAuthenticatorsResponse,
  GetAllauthAppV1AuthSessionsResponse,
  GetAllauthAppV1ConfigResponse,
} from '@shared/openapi-allauth/types.gen';
import { serializeError } from '@shared/utils/error';
import type { SerializedError } from '@shared/utils/error';
import { storeFeatureOn } from '@shared/utils/store-feature';
import useAllAuthAccount from '@app/composables/use-all-auth-account';
import useAllAuthAuthentication from '@app/composables/use-all-auth-authentication';
import useAllAuthSessions from '@app/composables/use-all-auth-sessions';
import { useSameShopper } from '@app/composables/use-same-shopper';
import { useTenant } from '@app/composables/use-tenant';
import { $api } from '@app/utils/api';

interface ErrorRecord {
  config: SerializedError | null;
}

interface StatusRecord {
  config: AsyncDataRequestStatus;
}

const errorsFactory = (): ErrorRecord => ({
  config: null,
});

const statusFactory = (): StatusRecord => ({
  config: 'idle',
});

export const useAuthStore = defineStore('auth', () => {
  const config = signal<GetAllauthAppV1ConfigResponse['data'] | undefined>(undefined);
  const session = signal<AllAuthAuthenticatedResponse['data'] | undefined>(undefined);
  const sessions = signal<GetAllauthAppV1AuthSessionsResponse['data']>([]);
  const authenticators = signal<GetAllauthAppV1AccountAuthenticatorsResponse['data'] | undefined>(undefined);
  const status = deepSignal<StatusRecord>(statusFactory());
  const error = deepSignal<ErrorRecord>(errorsFactory());

  const hasCurrentPassword = computed(() => {
    return session()?.user?.has_usable_password ?? false;
  });

  const otherSessions = computed(() => {
    return sessions()?.filter((session) => !session.is_current);
  });

  const totpAuthenticator = computed(() => {
    return authenticators()?.find((authenticator) => authenticator.type === AuthenticatorType.TOTP);
  });

  const webauthnAuthenticator = computed(() => {
    return authenticators()?.find((authenticator) => authenticator.type === AuthenticatorType.WEBAUTHN);
  });

  const recoveryCodesAuthenticator = computed(() => {
    return authenticators()?.find((authenticator) => authenticator.type === AuthenticatorType.RECOVERY_CODES);
  });

  const setupConfig = async () => {
    // A store without customer accounts has no sign-in to configure, and
    // Django answers 404 on allauth there (`feature_gate:refused`). Read
    // from the `tenant` state: the setup plugin calls this before the
    // tenant store is filled (`app:created`).
    if (!storeFeatureOn(useTenant()(), 'customerAccounts')) return;
    try {
      status().config = 'pending';
      const data = await $api<GetAllauthAppV1ConfigResponse>(ALLAUTH_CONFIG_URL, {
        method: 'GET',
        headers: useRequestHeaders(),
      });
      // An empty answer is no config: report it, rather than leave the
      // sign-in and sign-up forms waiting on 'pending' for ever.
      if (!data) throw new Error('allauth config: empty response');
      config.set(data.data);
      status().config = 'success';
    } catch (err) {
      config.set(undefined);
      status().config = 'error';
      error().config = serializeError(err);
      log.error({ action: 'auth:setupConfig', error: err });
    }
  };

  const setupSession = async () => {
    const { loggedIn } = useUserSession();
    if (!loggedIn()) {
      return;
    }

    const sameShopper = useSameShopper()();

    try {
      const { getSession } = useAllAuthAuthentication();
      const data = await getSession();

      if (data && sameShopper()) {
        session.set(data.data);
      }
    } catch (err: unknown) {
      log.error({ action: 'auth:setupSession', error: err });
      // No clear() here on 401/410 — getSession's onAllAuthResponseError
      // already fires auth:change which routes through handleLoggedOut →
      // clear(). Calling clear() a second time triggers the setup.ts
      // loggedIn watcher twice and double-fires cleanCartState.
    }
  };

  const setupSessions = async () => {
    const { loggedIn } = useUserSession();
    if (!loggedIn()) {
      return;
    }

    const sameShopper = useSameShopper()();

    try {
      const { getSessions } = useAllAuthSessions();
      const data = await getSessions();

      if (data && sameShopper()) {
        sessions.set(data.data);
      }
    } catch (err) {
      log.error({ action: 'auth:setupSessions', error: err });
    }
  };

  const setupAuthenticators = async () => {
    const { loggedIn } = useUserSession();
    if (!loggedIn()) {
      return;
    }

    const sameShopper = useSameShopper()();

    try {
      const { getAuthenticators } = useAllAuthAccount();
      const data = await getAuthenticators();

      if (data && sameShopper()) {
        authenticators.set(data.data);
      }
    } catch (err) {
      log.error({ action: 'auth:setupAuthenticators', error: err });
    }
  };

  const clearAuthState = () => {
    session.set(undefined);
    sessions.set([]);
    authenticators.set(undefined);
  };

  return {
    session,
    sessions,
    authenticators,
    config,
    status,
    error,
    hasCurrentPassword,
    otherSessions,
    totpAuthenticator,
    webauthnAuthenticator,
    recoveryCodesAuthenticator,
    setupConfig,
    setupSession,
    setupSessions,
    setupAuthenticators,
    clearAuthState,
  };
});
