import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ColorMode } from '@core/color-mode';
import { STOREFRONT_CONTEXT } from '@core/storefront-context';
import { UiApp } from '../../app/ui/app/app';
import { UiBanner } from '../../app/ui/banner/banner';
import { UiButton } from '../../app/ui/button/button';
import { UiColorModeButton } from '../../app/ui/color-mode-button/color-mode-button';
import { UiColorModeSelect } from '../../app/ui/color-mode-select/color-mode-select';
import { UiSlot } from '../../app/ui/core/slot';
import { UiLocaleSelect } from '../../app/ui/locale-select/locale-select';
import { UiModal } from '../../app/ui/modal/modal';
import { useToast } from '../../app/ui/toast/use-toast';
import { showGallery } from './harness';

const TOASTER = { position: new URLSearchParams(location.search).get('position') ?? 'top-right', duration: 1500, expand: !location.search.includes('pile') } as const;

@Component({
  selector: 'gallery-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiApp, UiBanner, UiButton, UiColorModeButton, UiColorModeSelect, UiLocaleSelect, UiModal, UiSlot],
  host: { 'data-host': '' },
  template: `
    <ui-app [toaster]="toaster">
      <ui-banner id="offer/1" icon="i-lucide-truck" title="Free shipping" to="/offers" color="neutral" [close]="true" [ui]="{ root: 'z-40' }" (closed)="log.set('closed')" />
      <ui-banner id="own" [close]="true"><ng-template uiSlot="title">Own <b>title</b></ng-template></ui-banner>
      <main class="space-y-6 p-6">
        <div class="flex flex-wrap gap-2">
          <ui-button label="Saved" [rootAttrs]="{ id: 'saved' }" (click)="toast.add({ title: 'Saved', color: 'success', icon: 'i-lucide-check', 'onUpdate:open': heard })" />
          <ui-button label="Long" [rootAttrs]="{ id: 'long' }" (click)="toast.add({ title: 'Not saved', description: 'The store did not answer. Try again in a moment.', color: 'error', duration: 0, actions: [{ label: 'Retry', variant: 'outline', onClick: retry }, { label: 'Details', color: 'neutral', variant: 'outline', onClick: details }] , id: 'long' })" />
          <ui-button label="Cart" [rootAttrs]="{ id: 'cart' }" (click)="toast.add({ id: 'cart', title: 'In the cart', duration: 0, progress: false })" />
          <ui-button label="Pending" [rootAttrs]="{ id: 'pending' }" (click)="toast.update('cart', { title: 'Adding', icon: 'i-lucide-loader-circle', ui: { icon: 'animate-spin' }, duration: 0 })" />
          <ui-button label="Clear" [rootAttrs]="{ id: 'clear' }" (click)="toast.clear()" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <ui-color-mode-button [rootAttrs]="{ id: 'mode' }" />
          <ui-color-mode-select color="neutral" size="sm" rootClass="w-40" [rootAttrs]="{ id: 'modes', 'aria-label': 'Look' }" />
          <ui-locale-select variant="ghost" [locales]="[{ code: 'el', name: 'Ελληνικά' }, { code: 'en', name: 'English' }]" [modelValue]="locale()" (modelValueChange)="locale.set($event)" [rootAttrs]="{ id: 'locale' }" rootClass="w-40" />
        </div>
        <ui-modal title="A modal"><ui-button label="Modal" [rootAttrs]="{ id: 'modal' }" /><ng-template uiSlot="body"><input id="inside" /></ng-template></ui-modal>
        <output id="log">{{ log() }}</output> <output id="scheme">{{ mode.preference() }} {{ mode.value() }}</output>
      </main>
    </ui-app>
  `,
})
class ToastsPage {
  protected readonly toaster = TOASTER as { position: 'top-right'; duration: number; expand: boolean };
  protected readonly toast = useToast();
  protected readonly mode = inject(ColorMode);
  protected readonly locale = signal('el');
  protected readonly log = signal('');
  protected readonly heard = (open: boolean) => this.log.set(`open ${open}`);
  protected readonly retry = () => this.log.set('retried');
  protected readonly details = () => this.toast.update('long', { description: 'Code 503. '.repeat(20), actions: [], duration: 0 });
}

showGallery(ToastsPage, [{ provide: STOREFRONT_CONTEXT, useValue: { colorMode: 'system' } }]);
