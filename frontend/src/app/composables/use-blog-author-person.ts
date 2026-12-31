import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useI18n } from '@core/i18n';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useSiteConfig } from '@core/runtime-config';
import { definePerson, useSchemaOrg } from '@core/schema-org';
import { localizedPath } from '@shared/i18n/locale-from-path';
import type { BlogAuthorDetail } from '@shared/openapi/types.gen';
import { useMediaStreamImage } from './use-media-stream-image';
import { useUrls } from './use-urls';

/** The size of the author's photo in the Person entity: square, like the avatar it is. */
const PERSON_IMAGE_SIZE = { width: 512, height: 512 } as const;

/**
 * A blog author as ONE schema.org Person, the same entity on the author's
 * page and on every post they wrote, so a search engine attributes the
 * articles to the person.
 *
 * - `@id` is `<store>/blog/author/<id>#person`, without a language prefix:
 * the entity is the person, not a page in one language.
 * - `url` is the author's page on the store, in the page's language.
 * - `image` is absolute, on the store's media origin: a raw upload path would
 *   resolve against the page, not the media host.
 * - `sameAs` is the author's public profiles (`BlogAuthor.sameAs`), and
 *   their website when one is set.
 *
 * Call it before the caller's first await, with the author still loading: what
 * it adds to the head ends with the page only when added in its injection
 * context, which an await leaves. The entity is read when the page renders, and
 * both callers render only once the author has loaded (each answers 404
 * otherwise). Returns the `@id`, for the Article's `author`.
 */
export function useBlogAuthorPerson(
  author: MaybeSignal<BlogAuthorDetail | null | undefined>,
  options: { description?: MaybeSignal<string | undefined> } = {},
): Signal<string | undefined> {
  const siteConfig = useSiteConfig();
  const { locale } = useI18n();
  const img = useMediaStreamImage();
  const { blogAuthorUrl } = useUrls();

  const id = computed(() => {
    const value = toValue(author);
    return value ? `${siteConfig.url}${blogAuthorUrl(value.id)}#person` : undefined;
  });

  const person = computed(() => {
    const value = toValue(author);
    if (!value) return {};
    const name = `${value.user.firstName || ''} ${value.user.lastName || ''}`.trim();
    const profiles = [...new Set([...value.sameAs, value.website].filter((url): url is string => !!url))];
    const photo = value.user.mainImagePath;
    return {
      '@id': id(),
      name: name || undefined,
      description: toValue(options.description) || undefined,
      url: `${siteConfig.url}${localizedPath(locale(), blogAuthorUrl(value.id))}`,
      image: photo
        ? img(photo, { ...PERSON_IMAGE_SIZE, fit: 'cover', format: 'png' }, { provider: 'mediaStream' })
        : undefined,
      sameAs: profiles.length ? profiles : undefined,
    };
  });

  useSchemaOrg([definePerson(person)]);

  return id;
}
