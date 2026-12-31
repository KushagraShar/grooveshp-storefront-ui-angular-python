import { useRequestHeaders } from '@core/request';
import { ALLAUTH_AUTH_URL } from '@shared/constants/index';
import type { AllAuthRequestEndSessions } from '@shared/openapi-allauth/types.gen';
import { $api } from '@app/utils/api';
import { useAuthChange } from './use-auth-change';

export default function () {
  const authChange = useAuthChange();
  const API_BASE_URL = ALLAUTH_AUTH_URL;
  async function getSessions() {
    return $api(`${API_BASE_URL}/sessions`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    });
  }

  async function deleteSession(body: AllAuthRequestEndSessions) {
    return $api(`${API_BASE_URL}/sessions`, {
      method: 'DELETE',
      body,
      ...authChange(),
    });
  }

  return {
    getSessions,
    deleteSession,
  };
}
