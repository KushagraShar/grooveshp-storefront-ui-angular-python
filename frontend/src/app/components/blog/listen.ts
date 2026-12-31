import { Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { unrefElement } from '@core/browser';
import { nextRender, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { useArticleSpeech } from '@app/composables/use-article-speech';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './listen.i18n';

/**
 * "Listen to the article": play, pause and stop for the device's own speech
 * (`useArticleSpeech`). Drawn by every design's post page, and only for a
 * store with the `blogListen` preference. The row keeps its height while the
 * device's voices are not known yet, so the text below does not move, and
 * goes once the device is known to have none for the article's language.
 */
@Component({
  selector: 'app-blog-listen',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './listen.html',
})
export class BlogListen {
  readonly title = input.required<HTMLElement | null | undefined>();
  readonly body = input.required<HTMLElement | null | undefined>();

  /** The language the article is written in. */
  readonly language = input.required<string>();

  private readonly main = viewChild('mainRef', { read: ElementRef<HTMLElement> });
  private readonly stopButton = viewChild('stopButtonRef', { read: ElementRef<HTMLElement> });

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Blog/Listen', MESSAGES);
    const { voice, unavailable, state, play, pause, stop } = useArticleSpeech({
      parts: () => [this.title() ?? null, this.body() ?? null],
      language: () => this.language(),
    });
    const action = computed(
      () =>
        ({
          idle: { label: t('listen'), icon: 'i-lucide-volume-2', run: play },
          playing: { label: t('pause'), icon: 'i-lucide-pause', run: pause },
          paused: { label: t('resume'), icon: 'i-lucide-play', run: play },
        })[state()],
    );
    // The stop button leaves with what it stops, pressed or at the end of the
    // article: a focus it holds stays in the row. Seen before the row redraws.
    watch(state, async (now) => {
      if (now !== 'idle' || document.activeElement !== unrefElement(this.stopButton)) return;
      await nextRender();
      unrefElement(this.main)?.focus();
    });
    return { t, voice, unavailable, state, stop, action };
  });
}
