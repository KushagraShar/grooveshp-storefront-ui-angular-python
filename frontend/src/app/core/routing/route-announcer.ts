import { DOCUMENT } from '@angular/common';
import { Component, Injectable, computed, inject, input, signal } from '@angular/core';
import { injectHead } from '../head';
import { onDestroy, useMounted } from '../lifecycle';
import { isClient } from '../platform';

const UNSEEN = {
  border: '0', clip: 'rect(0 0 0 0)', clipPath: 'inset(50%)', height: '1px', width: '1px', overflow: 'hidden', position: 'absolute',
  whiteSpace: 'nowrap', wordWrap: 'normal', margin: '-1px', padding: '0',
};
/** How long the text is away before the same words are said again. */
const REPEAT_AFTER = 100;
type Politeness = 'polite' | 'assertive' | 'off';

/** What a screen reader is told that the page does not show. */
@Injectable({ providedIn: 'root' })
export class Announcer {
  readonly message = signal('');
  readonly politeness = signal<Politeness>('polite');
  private repeat: ReturnType<typeof setTimeout> | undefined;
  private pending: string | undefined;

  set(message: string, politeness: Politeness = 'polite'): void {
    clearTimeout(this.repeat);
    this.politeness.set(politeness);
    const now = this.message();
    // The same words twice would not be a change, and nobody would hear the second.
    if (message && (now === message || (now === '' && this.pending === message))) {
      this.pending = message;
      this.message.set('');
      this.repeat = setTimeout(() => {
        this.pending = undefined;
        this.message.set(message);
      }, REPEAT_AFTER);
      return;
    }
    this.pending = undefined;
    this.message.set(message);
  }

  readonly polite = (message: string): void => this.set(message, 'polite');
  readonly assertive = (message: string): void => this.set(message, 'assertive');
}

export const useAnnouncer = (): Announcer => inject(Announcer);

const ROLES: Readonly<Record<Politeness, string | null>> = { polite: 'status', assertive: 'alert', off: null };

/** Words a screen reader says as they change. */
@Component({
  selector: 'app-live-text',
  host: { 'data-host': '' },
  template: `
    <span [class]="name()" style="position:absolute">
      <span [attr.role]="role()" [attr.aria-live]="politeness()" aria-atomic="false" [style]="unseen">{{ message() }}</span>
    </span>
  `,
})
export class LiveText {
  readonly name = input.required<string>();
  readonly message = input.required<string>();
  readonly politeness = input<Politeness>('polite');

  protected readonly unseen = UNSEEN;
  protected readonly role = computed(() => ROLES[this.politeness()]);
}

/** Draws what {@link Announcer} says. */
@Component({
  selector: 'app-announcer',
  imports: [LiveText],
  host: { 'data-host': '' },
  template: '<app-live-text name="nuxt-announcer" [message]="announcer.message()" [politeness]="announcer.politeness()" />',
})
export class AnnouncerText {
  protected readonly announcer = useAnnouncer();
}

/** Tells a screen reader the title of the page that was opened. */
@Component({
  selector: 'app-route-announcer',
  imports: [LiveText],
  host: { 'data-host': '' },
  template: '@if (mounted()) { <app-live-text name="nuxt-route-announcer" [message]="announcer.message()" /> }',
})
export class RouteAnnouncer {
  protected readonly mounted = useMounted();
  protected readonly announcer = new Announcer();

  constructor() {
    if (!isClient) return;
    const document = inject(DOCUMENT);
    const announce = () => {
      const title = document.title.trim();
      if (title !== this.announcer.message() || title === '') this.announcer.set(title);
    };
    announce();
    onDestroy(injectHead().hooks?.hook('dom:rendered' as never, announce as never) ?? (() => {}));
  }
}
