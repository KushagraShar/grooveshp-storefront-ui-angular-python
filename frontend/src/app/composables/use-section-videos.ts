import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';

/**
 * What Django knows of the videos of the builder page a section is drawn on
 * (the page's `embeddedVideos`), handed from `PageSectionRenderer` to what
 * draws rich text inside it: a section component gets its block's props and
 * nothing about the page.
 */
const SECTION_VIDEOS: ContextKey<() => readonly EmbeddedVideo[]> = Symbol('section-videos');

export function provideSectionVideos(videos: () => readonly EmbeddedVideo[]) {
  provideContext(SECTION_VIDEOS, videos);
}

/** The videos of the enclosing section; none outside one, so each is one whose status is not known. */
export function useSectionVideos(): () => readonly EmbeddedVideo[] {
  return injectContext(SECTION_VIDEOS, () => []);
}
