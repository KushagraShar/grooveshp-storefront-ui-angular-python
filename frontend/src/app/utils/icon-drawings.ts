import type { App } from '@core/app-context';
import type { IconDrawings } from '@shared/types/builder';
import type { BuilderPreviewResponse } from '@shared/types/builder-editor';

/**
 * Puts the drawings a page or a menu brought along
 * (`backend/app/builder/icons.py`) in the payload, under the icons' names,
 * before what draws them is made. So
 * an icon the app does not hold is there with the page a shopper goes to,
 * and in a part the page drew closed (a tab), as it is in the server's HTML.
 */
export function keepIconDrawings(nuxtApp: App, ...drawings: readonly (IconDrawings | undefined)[]): void {
  Object.assign(nuxtApp.payload.data, ...drawings);
}

/** The drawings a preview brought along: its pages' and its menus'. */
export const previewIconDrawings = ({ pages, navigation }: BuilderPreviewResponse): (IconDrawings | undefined)[] => [
  ...Object.values(pages).map((page) => page.icons),
  navigation.icons,
];
