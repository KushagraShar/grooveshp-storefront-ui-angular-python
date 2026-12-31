import { useApp } from '@core/app-context';
import type { State } from '@shared/cookie-control/types';

export const useCookieControl: () => State = () => useApp().$cookies as State;
