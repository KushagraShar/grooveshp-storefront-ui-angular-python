import { deepCopy } from '@intlify/shared';
import type { Messages } from '@core/i18n';

/** Lays files of texts over each other, the last one on top. */
export function mergeMessages(...files: object[]): Messages {
  const merged = {};
  for (const file of files) deepCopy(file, merged);
  return merged;
}
