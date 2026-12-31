import { signal, untracked } from '@angular/core';

/** Counts the time of a toast down, and stands still while it is held. */
export class CloseTimer {
  private readonly remaining = signal(0);
  /** Milliseconds left, for a bar that shows them. */
  readonly left = this.remaining.asReadonly();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private frame = 0;

  constructor(private readonly onEnd: () => void) {}

  /** Starts from the beginning. With 0 there is nothing to count: the toast stays. */
  set(duration: number): void {
    this.hold();
    this.remaining.set(duration);
  }

  run(): void {
    this.hold();
    const left = untracked(this.remaining);
    if (left <= 0) return;
    const end = Date.now() + left;
    this.timer = setTimeout(() => {
      this.hold();
      this.onEnd();
    }, left);
    const count = () => {
      this.remaining.set(Math.max(end - Date.now(), 0));
      this.frame = requestAnimationFrame(count);
    };
    this.frame = requestAnimationFrame(count);
  }

  hold(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
  }
}
