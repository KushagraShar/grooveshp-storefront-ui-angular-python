import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import { attrsOf } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { AccountLoginFormModal } from '@app/components/account/login/form-modal';
import { useBlogPostLike } from '@app/composables/use-blog-like';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { blogPostCount } from '@app/utils/blog-post-count';
import { MESSAGES } from './like.i18n';

@Component({
  selector: 'app-button-blog-post-like',
  imports: [AccountLoginFormModal, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './like.html',
})
export class ButtonBlogPostLike {
  readonly blogPostId = input.required<number>();
  readonly size = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('xl', {
    transform: orDefault<ButtonOptions['size']>('xl'),
  });
  readonly color = input<ButtonOptions['color'], ButtonOptions['color'] | undefined>('neutral', {
    transform: orDefault<ButtonOptions['color']>('neutral'),
  });
  readonly variant = input<ButtonOptions['variant'], ButtonOptions['variant'] | undefined>('ghost', {
    transform: orDefault<ButtonOptions['variant']>('ghost'),
  });
  readonly showLabel = input(false, { transform: booleanAttribute });
  readonly likesCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly ui = input<ButtonOptions['ui'], ButtonOptions['ui'] | undefined>(
    {},
    { transform: orDefault<ButtonOptions['ui']>({}) },
  );

  readonly update = output<{ blogPostId: number; liked: boolean; likesCount: number }>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly UiButton = UiButton;
  protected readonly attrsOf = attrsOf;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Button/Blog/Post/Like', MESSAGES);
    const {
      offered,
      liked,
      toggle: toggleFavourite,
      signInOpen,
    } = useBlogPostLike({
      blogPostId: this.blogPostId,
      t,
      onToggled: (payload) => this.update.emit(payload),
    });
    /**
     * Token colours, not the page ramp: a hardcoded white or black is
     * unreadable on some surface. A liked post keeps the store's "liked" colour.
     * Callers still shape it through `ui` (tailwind-merge resolves the
     * conflicts, so a caller's `flex-row p-2` beats the defaults here).
     */
    const defaultUI = computed(() => ({
      base: [
        'flex flex-col items-center gap-1 p-0 cursor-pointer hover:bg-transparent',
        liked() ? 'text-(--ui-liked)' : 'text-muted hover:text-highlighted',
      ].join(' '),
    }));
    const mergedUI = computed(() => ({
      base: `${defaultUI().base} ${(this.ui() as Record<string, string>)?.base || ''}`.trim(),
    }));
    /**
     * The accessible name carries the visible count (WCAG 2.5.3 "Label in
     * Name"): the button SHOWS "3", so a name of just "Like" is one a
     * voice-control user cannot say. Lighthouse's
     * `label-content-name-mismatch` flagged every post card for it.
     */
    const buttonLabel = computed(() => {
      const text = t(liked() ? 'liked' : 'like');
      return blogPostCount(this.likesCount(), text, t('with_count', { text, count: this.likesCount() }));
    });
    const getColor = computed(() => {
      if (liked()) {
        return undefined;
      }
      return this.color();
    });
    return { offered, liked, toggleFavourite, signInOpen, mergedUI, buttonLabel, getColor };
  });
}
