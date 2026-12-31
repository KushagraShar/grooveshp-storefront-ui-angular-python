import type * as z from 'zod';
import { ZodCookieConsentEventBody } from '@shared/schemas/body/cookie-consent';

export type CookieConsentEventBody = z.infer<typeof ZodCookieConsentEventBody>;
