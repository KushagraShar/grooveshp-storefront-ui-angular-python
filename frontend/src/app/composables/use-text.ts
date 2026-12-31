import { capitalize, cleanHtml, contentShorten } from '@app/utils/str';

export const useText = () => {
  return {
    contentShorten,
    capitalize,
    cleanHtml,
  };
};
