import { signal } from '@angular/core';
import { nextRender, onDestroy, onMounted } from '@core/lifecycle';
import { listen, runAll } from '../core/overlay/dom';

/** Away from the end by this many pixels, a button to get back to it shows. */
const FAR_FROM_END = 100;

function scrollParentOf(element: HTMLElement): HTMLElement {
  for (let node = element.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return document.documentElement;
}

const pixels = (value: string) => Number.parseFloat(value) || 0;

export interface ChatScrollOptions {
  /** The box around the messages. */
  log: () => HTMLElement;
  /** Whether the end is to stay in sight as an answer grows. */
  follows: () => boolean;
}

/** The scrolling of a conversation, in whichever element around it scrolls. */
export class ChatScroll {
  private view!: HTMLElement;
  private lastTop = 0;
  /** The reader went up to read: the end is not followed until they are back there. */
  private readerLeft = false;
  private frame: number | undefined;
  private question: () => HTMLElement | undefined = () => undefined;

  readonly farFromEnd = signal(false);
  /** The least height of the last message, so that a question just sent can stand at the top of the view. */
  readonly answerHeight = signal(0);

  constructor(private readonly options: ChatScrollOptions) {
    onMounted(() => this.start());
  }

  private start(): void {
    const { log } = this.options;
    this.view = scrollParentOf(log());
    this.jumpToEnd();
    // Pictures and fonts may have pushed the end away since.
    const late = setTimeout(() => this.jumpToEnd(), 100);

    const grown = new MutationObserver(() => {
      if (this.options.follows() && !this.readerLeft) this.jumpToEnd();
      this.checkSoon();
    });
    grown.observe(log(), { childList: true, subtree: true });
    const listeners = [
      listen(this.view === document.documentElement ? document : this.view, 'scroll', () => this.check()),
      listen(window, 'resize', () => this.measure()),
    ];
    onDestroy(() => {
      clearTimeout(late);
      grown.disconnect();
      runAll(listeners);
      if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    });
  }

  /** Looks where the reader is, once for all that changes in a frame. */
  checkSoon(): void {
    this.frame ??= requestAnimationFrame(() => {
      this.frame = undefined;
      this.check();
    });
  }

  private check(): void {
    const { scrollTop, clientHeight, scrollHeight } = this.view;
    const left = scrollHeight - (scrollTop + clientHeight);
    this.farFromEnd.set(left >= FAR_FROM_END);
    if (left <= 1) this.readerLeft = false;
    else if (scrollTop < this.lastTop) this.readerLeft = true;
    this.lastTop = scrollTop;
  }

  /** Back to the start, for a conversation without messages. */
  reset(): void {
    this.farFromEnd.set(false);
    this.readerLeft = false;
    this.lastTop = 0;
  }

  private jumpToEnd(): void {
    this.view.scrollTop = this.view.scrollHeight;
  }

  glideToEnd(): void {
    this.readerLeft = false;
    this.view.scrollTo({ top: this.view.scrollHeight, behavior: 'smooth' });
  }

  /** Brings a question just sent to the top of the view, with room for its answer below. */
  async showQuestion(question: () => HTMLElement | undefined): Promise<void> {
    this.readerLeft = false;
    this.question = question;
    await nextRender();
    requestAnimationFrame(async () => {
      this.measure();
      const element = question();
      if (!element) return;
      await nextRender();
      const { view } = this;
      const viewTop = view === document.documentElement ? 0 : view.getBoundingClientRect().top + view.clientTop;
      const margins = pixels(getComputedStyle(element).scrollMarginTop) + pixels(getComputedStyle(view).scrollPaddingTop);
      view.scrollTo({ top: view.scrollTop + element.getBoundingClientRect().top - viewTop - margins, behavior: 'smooth' });
    });
  }

  private measure(): void {
    const question = this.question();
    if (!question) return;
    const log = getComputedStyle(this.options.log());
    const view = getComputedStyle(this.view);
    const taken = question.offsetHeight + pixels(getComputedStyle(question).scrollMarginTop)
      + (pixels(log.rowGap) || pixels(log.gap)) + pixels(view.paddingBottom) + pixels(view.scrollPaddingTop);
    this.answerHeight.set(Math.max(this.view.getBoundingClientRect().height - taken, 0));
  }
}
