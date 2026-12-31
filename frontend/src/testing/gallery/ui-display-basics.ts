import { Component, signal } from '@angular/core';
import { STOREFRONT_CONTEXT } from '@core/storefront-context';
import { UiAlert } from '../../app/ui/alert/alert';
import { UiAvatar } from '../../app/ui/avatar/avatar';
import { UiAvatarGroup } from '../../app/ui/avatar-group/avatar-group';
import { UiBadge } from '../../app/ui/badge/badge';
import { UiBreadcrumb } from '../../app/ui/breadcrumb/breadcrumb';
import { UiButton } from '../../app/ui/button/button';
import { UiCard } from '../../app/ui/card/card';
import { UiChip } from '../../app/ui/chip/chip';
import { UiColorModeAvatar } from '../../app/ui/color-mode-avatar/color-mode-avatar';
import { UiColorModeImage } from '../../app/ui/color-mode-image/color-mode-image';
import { UiContainer } from '../../app/ui/container/container';
import { UiSlot } from '../../app/ui/core/slot';
import { UiEmpty } from '../../app/ui/empty/empty';
import { UiKbd } from '../../app/ui/kbd/kbd';
import { UiMain } from '../../app/ui/main/main';
import { UiProgress } from '../../app/ui/progress/progress';
import { UiProgressGroup } from '../../app/ui/progress-group/progress-group';
import { UiSeparator } from '../../app/ui/separator/separator';
import { UiSkeleton } from '../../app/ui/skeleton/skeleton';
import { UiUser } from '../../app/ui/user/user';
import { showGallery } from './harness';

const picture = (color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><rect width='80' height='80' fill='${color}'/></svg>`)}`;

/** What only shows something, and does little or nothing when it is pressed. */
@Component({
  selector: 'gallery-display-basics',
  imports: [
    UiAlert, UiAvatar, UiAvatarGroup, UiBadge, UiBreadcrumb, UiButton, UiCard, UiChip, UiColorModeAvatar, UiColorModeImage, UiContainer, UiEmpty, UiKbd, UiMain,
    UiProgress, UiProgressGroup, UiSeparator, UiSkeleton, UiSlot, UiUser,
  ],
  host: { 'data-host': '' },
  template: `
    <main class="mx-auto flex max-w-4xl flex-col gap-6 p-6">
      <section id="badges" class="flex flex-wrap items-center gap-2">
        @for (variant of ['solid', 'outline', 'soft', 'subtle']; track variant) {
          <ui-badge [label]="variant" [variant]="variant" /><ui-badge [label]="variant" [variant]="variant" color="error" size="sm" />
        }
        <ui-badge icon="i-lucide-star" color="warning" variant="subtle">Rated</ui-badge>
        <ui-badge icon="i-lucide-star" />
        <ui-badge label="Anna" [avatar]="{ src: red }" color="neutral" variant="outline" size="lg" />
      </section>

      <section id="avatars" class="flex flex-wrap items-center gap-3">
        <ui-avatar [src]="red" alt="Anna Pappa" size="xl" />
        <ui-avatar alt="Anna Pappa" />
        <ui-avatar src="/missing.png" alt="Nikos Dimou" />
        <ui-avatar icon="i-lucide-user" size="lg" />
        <ui-avatar text="+5" size="2xl" />
        <ui-avatar [src]="blue" alt="Chip" [chip]="{ color: 'success' }" />
        <ui-avatar-group [max]="2" size="lg" id="group">
          @for (color of colors; track color) {
            <ng-template uiSlot="default"><ui-avatar [src]="pictureOf(color)" [alt]="color" /></ng-template>
          }
        </ui-avatar-group>
        <ui-chip text="3" size="2xl"><ui-button icon="i-lucide-mail" color="neutral" variant="subtle" /></ui-chip>
        <ui-color-mode-avatar [light]="red" [dark]="blue" alt="Mode" />
        <ui-button label="With avatar" [avatar]="{ src: blue }" color="neutral" variant="outline" />
        <ui-user name="Anna Pappa" description="Customer" [avatar]="{ src: red }" to="/account" />
      </section>

      <section id="alerts" class="flex flex-col gap-3">
        @if (alertOpen()) {
          <ui-alert title="Saved" description="Your order was saved." icon="i-lucide-check" color="success" variant="subtle" [close]="true" (openChange)="alertOpen.set($event)" />
        }
        <ui-alert title="Careful" color="warning" variant="soft" orientation="horizontal" [actions]="[{ label: 'Undo', color: 'neutral' }]" />
      </section>

      <section id="cards" class="grid gap-4 sm:grid-cols-2">
        <ui-card title="Title" description="Description">
          Body
          <ng-template uiSlot="footer">Footer</ng-template>
        </ui-card>
        <ui-card variant="soft"><ng-template uiSlot="header">Header</ng-template></ui-card>
        <ui-empty icon="i-lucide-inbox" title="Nothing here" description="Come back later." [actions]="[{ label: 'Reload', icon: 'i-lucide-refresh-cw' }]" />
        <div class="flex flex-col gap-3"><ui-skeleton rootClass="h-4 w-32" /><ui-skeleton rootClass="size-12 rounded-full" /></div>
      </section>

      <section id="lines" class="flex flex-col gap-4">
        <ui-separator /><ui-separator label="or" /><ui-separator icon="i-lucide-star" type="dashed" />
        <div class="flex h-8 gap-3"><span>A</span><ui-separator orientation="vertical" /><span>B</span></div>
      </section>

      <section id="progress" class="flex flex-col gap-4">
        <ui-progress [modelValue]="40" [status]="true" />
        <ui-progress [modelValue]="null" />
        <ui-progress [modelValue]="1" [max]="['Cart', 'Payment', 'Done']" color="secondary" size="sm" />
        <ui-progress-group [items]="[{ label: 'Free', value: 20, color: 'success' }, { label: 'Used', value: 50, color: 'error' }]" />
      </section>

      <section id="breadcrumb">
        <ui-breadcrumb [items]="[{ label: 'Home', icon: 'i-lucide-house', to: '/' }, { label: 'Shoes', to: '/products' }, { label: 'Trainers' }]" />
      </section>
      <section id="keys" class="flex gap-1"><ui-kbd value="meta" /><ui-kbd value="K" /><ui-kbd value="enter" variant="solid" /></section>
    </main>
    <ui-main><ui-container [rootAttrs]="{ id: 'container' }"><ui-color-mode-image [light]="red" [dark]="blue" [rootAttrs]="{ alt: 'By mode' }" /></ui-container></ui-main>
  `,
})
class DisplayBasicsPage {
  protected readonly colors = ['tomato', 'teal', 'gold', 'navy'];
  protected readonly pictureOf = picture;
  protected readonly red = picture('crimson');
  protected readonly blue = picture('royalblue');
  protected readonly alertOpen = signal(true);
}

// The picture by colour mode goes through the app's image service, which reads the device and the media address.
showGallery(DisplayBasicsPage, [{ provide: STOREFRONT_CONTEXT, useValue: { deviceClass: 'desktop', colorMode: 'system', publicConfig: {} } }]);
