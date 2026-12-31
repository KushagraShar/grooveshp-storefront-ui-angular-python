import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountLoginFormModal } from '@app/components/variants/webside/account/login/form-modal';
import { useBlogPostLike } from '@app/composables/use-blog-like';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { blogPostCount } from '@app/utils/blog-post-count';
import { MESSAGES } from './like.i18n';

@Component({
  selector: 'app-webside-button-blog-post-like',
  imports: [UiButton, WebsideAccountLoginFormModal],
  host: { 'data-host': '' },
  templateUrl: './like.html',
})
export class WebsideButtonBlogPostLike {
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

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Button/Blog/Post/Like', MESSAGES);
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
    const defaultUI = computed(() => {
      return {
        base: `flex flex-col items-center gap-1 hover:bg-transparent cursor-pointer p-0 ${liked() ? '!text-[var(--ui-liked)]' : 'text-white md:text-black dark:text-white dark:md:text-white'}`,
      };
    });
    const mergedUI = computed(() => ({
      base: `${defaultUI().base} ${(this.ui() as Record<string, string>)?.base || ''}`.trim(),
    }));
    /**
     * The name carries the visible count (WCAG 2.5.3 "Label in Name"). The count
     * is added around the editable wording, never inside it: a store's own text
     * for `like` / `liked` keeps working without a placeholder.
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
