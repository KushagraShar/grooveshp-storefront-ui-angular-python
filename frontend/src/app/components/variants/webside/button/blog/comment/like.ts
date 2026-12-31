import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountLoginFormModal } from '@app/components/variants/webside/account/login/form-modal';
import { useBlogCommentLike } from '@app/composables/use-blog-like';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './like.i18n';

@Component({
  selector: 'app-webside-button-blog-comment-like',
  imports: [UiButton, WebsideAccountLoginFormModal],
  host: { 'data-host': '' },
  templateUrl: './like.html',
})
export class WebsideButtonBlogCommentLike {
  readonly blogCommentId = input.required<number>();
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

  readonly update = output<{ blogCommentId: number; liked: boolean; likesCount: number }>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly String = String;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Button/Blog/Comment/Like', MESSAGES);
    const {
      liked,
      toggle: toggleFavourite,
      signInOpen,
    } = useBlogCommentLike({
      blogCommentId: this.blogCommentId,
      t,
      onToggled: (payload) => this.update.emit(payload),
    });
    const defaultUI = computed(() => {
      return {
        base: `flex flex-row items-center gap-1 hover:bg-transparent cursor-pointer ${liked() ? '!text-(--ui-liked)' : ''}`,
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
    const buttonAreaLabel = computed(() =>
      t('with_count', { text: t(liked() ? 'liked' : 'like'), count: this.likesCount() }),
    );
    const getColor = computed(() => {
      if (liked()) {
        return undefined;
      }
      return this.color();
    });
    return { liked, toggleFavourite, signInOpen, mergedUI, buttonAreaLabel, getColor };
  });
}
