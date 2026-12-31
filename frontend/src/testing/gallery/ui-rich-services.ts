import { ChangeDetectionStrategy, Component, DestroyRef, EnvironmentInjector, createEnvironmentInjector, inject, runInInjectionContext, signal } from '@angular/core';
import { useIntervalFn } from '@core/browser';
import { useDevice } from '@core/device';
import {
  useScriptClarity, useScriptGoogleAnalytics, useScriptMetaPixel, useScriptStripe, useScriptTikTokPixel, useScriptTriggerConsent,
} from '@core/scripts';
import { STOREFRONT_CONTEXT } from '@core/storefront-context';
import { useWebSocket } from '@core/web-socket';
import { showGallery } from './harness';

type Services = ReturnType<ServicesPage['make']>;

/** The scripts of third parties and the socket, made on demand: whoever tests them first takes over their addresses. */
@Component({
  selector: 'gallery-services',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-host': '' },
  template: `
    <main class="flex flex-col gap-2 p-6">
      <button id="start" (click)="start()">Start</button>
      <button id="consent" (click)="consent.set(true)">Consent</button>
      <button id="leave" (click)="leave()">Leave</button>
      @if (services(); as services) {
        <p id="google">{{ services.google.status() }}</p>
        <p id="meta">{{ services.meta.status() }}</p>
        <p id="stripe">{{ services.stripe.status() }}</p>
        <p id="socket">{{ services.socket.status() }}</p>
        <button id="send" (click)="services.socket.send('hello')">Send</button>
        <button id="track" (click)="track(services)">Track</button>
      }
      <pre id="log">{{ log().join('\n') }}</pre>
      <p id="device">{{ device.isMobile() }} {{ device.isMobileOrTablet() }} {{ device.isDesktop() }}</p>
    </main>
  `,
})
class ServicesPage {
  protected readonly device = useDevice();
  protected readonly consent = signal(false);
  protected readonly log = signal<readonly string[]>([]);
  protected readonly services = signal<Services | undefined>(undefined);
  /** Stands for a page that is left while the application goes on. */
  private readonly page = createEnvironmentInjector([], inject(EnvironmentInjector));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.page.destroy());
  }

  private note(line: string): void {
    this.log.update(lines => [...lines, line]);
  }

  make() {
    const trigger = useScriptTriggerConsent({ consent: this.consent });
    const scriptOptions = { trigger, warmupStrategy: false } as const;
    const stripe = useScriptStripe();
    stripe.onLoaded(({ Stripe }) => this.note(`stripe loaded ${typeof Stripe}`));
    return {
      google: useScriptGoogleAnalytics({ id: 'G-1', scriptOptions, defaultConsent: { ad_storage: 'denied' } }),
      meta: useScriptMetaPixel({ id: '42', scriptOptions }),
      tiktok: useScriptTikTokPixel({ id: 'TT', scriptOptions }),
      clarity: useScriptClarity({ id: 'cl', scriptOptions }),
      stripe,
      socket: useWebSocket('ws://socket.example/ws/?ticket=1', {
        heartbeat: { message: 'ping', responseMessage: 'pong', scheduler: beat => useIntervalFn(beat, 200, { immediate: false }), pongTimeout: 150 },
        onConnected: () => this.note('connected'),
        onDisconnected: (_, event) => this.note(`disconnected ${event.code}`),
        onMessage: (_, event) => this.note(`message ${event.data}`),
      }),
    };
  }

  protected start(): void {
    this.services.set(runInInjectionContext(this.page, () => this.make()));
  }

  protected leave(): void {
    this.page.destroy();
  }

  protected track({ google, meta, tiktok, clarity }: Services): void {
    google.consent.update({ ad_storage: 'granted' });
    google.proxy.gtag('event', 'purchase');
    meta.proxy.fbq('track', 'Purchase');
    tiktok.proxy.ttq.track('Purchase');
    clarity.proxy.clarity('event', 'purchase');
  }
}

showGallery(ServicesPage, [{ provide: STOREFRONT_CONTEXT, useValue: { deviceClass: 'desktop', publicConfig: {} } }]);
