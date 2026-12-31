import { Component, computed, input, signal } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState, watch } from '@core/reactivity';
import { useRoute, useRouter } from '@core/routing/router';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiInput } from '@ui/input/input';
import { BlogPostsList } from '@app/components/blog/posts/list';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { StorefrontAnchoredPage } from './anchored-page';
import { MESSAGES } from './blog-index.i18n';

@Component({
  selector: 'app-storefront-blog-index',
  imports: [
    BlogPostsList,
    PageBreadcrumb,
    PageTrail,
    StorefrontAnchoredPage,
    UiContainer,
    UiInput,
    UiPrimitive,
    UiSlot,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-index.html',
})
export class StorefrontBlogIndex {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/BlogIndex', MESSAGES);
    const route = useRoute();
    const router = useRouter();
    const localePath = useLocalePath();
    const breadcrumb = computed(() => [{ label: t('breadcrumb.items.blog.label') }]);
    useSeoMeta({
      description: t('description'),
      ogDescription: t('description'),
    });
    useHead({
      // seo.title, not title: `title` is also the page's h1, where the bare
      // word reads correctly. Only the document title needs the qualifier.
      title: t('seo.title'),
    });
    // The search lives in the URL like the filters do, so a result page can
    // be shared and the back button undoes it.
    const term = signal(String(route.query.search ?? ''));
    useKeepTypedBeforeHydration(reactiveState({ term }));
    const { page, sections } = await useBuilderPage('blog');
    scope(() =>
      watch(
        () => route.query.search,
        (value) => {
          term.set(String(value ?? ''));
        },
      ),
    );
    const onSearch = async () => {
      const value = term().trim();
      await router.push(
        localePath({
          path: route.path,
          query: { ...route.query, search: value || undefined, page: undefined },
        }),
      );
    };
    return { t, breadcrumb, term, page, sections, onSearch };
  });
}
