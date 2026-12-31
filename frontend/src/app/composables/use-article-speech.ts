import { computed, signal } from '@angular/core';
import { useEventListener, useMounted } from '@core/browser';
import { onDestroy, onMounted } from '@core/lifecycle';
import { isClient } from '@core/platform';
import { asReadonly, watch } from '@core/reactivity';
import { articleSentences, voiceFor } from '@app/utils/article-speech';

/**
 * Reads an article aloud with the device's own speech synthesis.
 *
 * One sentence is queued at a time. Pause cancels and keeps the place, and
 * resume says that sentence again: `speechSynthesis.pause()` does not hold
 * its place in every browser. Speech is started only by `play`, and stops
 * when the page is left.
 *
 * `voice` is `undefined` on the server, before the device has listed its
 * voices, and on a device with none for the article's language; the last is
 * `unavailable`, known once mounted (no speech at all, or voices listed and
 * none of the language).
 */
export function useArticleSpeech(options: {
  /** The elements read, in order. */
  parts: () => (HTMLElement | null)[];
  /** The language the article is written in. */
  language: () => string;
}) {
  const synthesis = isClient && 'speechSynthesis' in window ? window.speechSynthesis : undefined;
  const voices = signal<SpeechSynthesisVoice[]>([]);
  const voice = computed(() => voiceFor(voices(), options.language()));
  const state = signal<'idle' | 'playing' | 'paused'>('idle');
  const mounted = useMounted();
  const unavailable = computed(() => mounted() && !voice() && (!synthesis || voices().length > 0));

  let sentences: string[] = [];
  let position = 0;
  // Held while it is spoken: Chrome can drop an utterance nothing refers to,
  // and with it the end that queues the next sentence.
  let speaking: SpeechSynthesisUtterance | undefined;
  // Cancelled speech still reports that it ended: only the newest run counts.
  let run = 0;

  function say(current: number) {
    const sentence = sentences[position];
    if (!synthesis || !voice() || sentence === undefined) {
      state.set('idle');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(sentence);
    speaking = utterance;
    utterance.voice = voice()!;
    utterance.lang = voice()!.lang;
    utterance.onend = () => {
      if (current !== run) return;
      position += 1;
      say(current);
    };
    utterance.onerror = () => {
      if (current === run) state.set('idle');
    };
    synthesis.speak(speaking);
  }

  function cancel() {
    run += 1;
    synthesis?.cancel();
  }

  function play() {
    if (state() === 'idle') {
      const roots = options.parts().filter((part) => part !== null);
      sentences = articleSentences(roots, options.language());
      position = 0;
    }
    cancel();
    state.set('playing');
    say(run);
  }

  function pause() {
    cancel();
    state.set('paused');
  }

  function stop() {
    // Nothing of ours is queued: another reader of this tab keeps speaking.
    if (state() === 'idle') return;
    cancel();
    state.set('idle');
  }

  const list = () => {
    voices.set(synthesis?.getVoices() ?? []);
  };
  onMounted(list);
  useEventListener(synthesis, 'voiceschanged', list);
  useEventListener('pagehide', stop);
  onDestroy(stop);
  watch(options.language, stop);

  return { voice, unavailable, state: asReadonly(state), play, pause, stop };
}
