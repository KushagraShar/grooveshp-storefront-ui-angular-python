import { Component, computed, input, output, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { nextRender } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './blog-posts-load-more.i18n';

/**
 * The "load more" of a blog band that goes on with its list
 * (`useBlogPostsLoadMore`): the button and what a shopper who cannot see the
 * page is told.
 *
 * Every drawing of the band mounts it below its posts. The button is a real
 * button that stays enabled while a page is read (a disabled button loses
 * the keyboard's focus): `aria-busy` says it is working and the composable
 * ignores a second press. Each page is announced politely, how many posts
 * it added, and when the last page leaves no button the focus moves to this
 * block rather than to the top of the document.
 */
@Component({
  selector: 'app-page-section-blog-posts-load-more',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './blog-posts-load-more.html',
})
export class PageSectionBlogPostsLoadMore {
  readonly hasMore = input.required<boolean>();
  readonly loading = input.required<boolean>();

  /** How many posts the last read added; 0 until one has. */
  readonly added = input.required<number>();

  readonly loaded = output<void>();

  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('rootRef');
  private readonly root = computed(() => this.rootRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/PageSection/BlogPostsLoadMore', MESSAGES);
  protected readonly announcement = computed(() =>
    this.added() > 0 ? this.i18n.t('loaded', { count: this.added() }, this.added()) : '',
  );

  constructor() {
    // The button the shopper pressed is gone with the last page; hand the focus
    // to this block, which stays in the page, instead of letting it fall to the
    // top of the document. Only when the focus was on it: asked before the DOM
    // updates (a `pre` watcher), while the button is still there.
    watch(
      () => this.hasMore(),
      async (now, before) => {
        if (!before || now || !this.root()?.contains(document.activeElement)) return;
        await nextRender();
        this.root()?.focus({ preventScroll: true });
      },
    );
  }
}
