import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { UiSlot } from '../../app/ui/core/slot';
import { UiDropdownMenu } from '../../app/ui/dropdown-menu/dropdown-menu';
import type { DropdownMenuItem } from '../../app/ui/dropdown-menu/dropdown-menu';
import { UiModal } from '../../app/ui/modal/modal';
import { showGallery } from './harness';

@Component({
  selector: 'gallery-menus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiDropdownMenu, UiModal, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="min-h-[200vh] space-y-10 p-6">
      <div class="flex flex-wrap gap-2">
        <ui-dropdown-menu [items]="account" [ui]="{ content: 'w-72' }" (openChange)="note('open ' + $event)">
          <ui-button label="Account" trailingIcon="i-lucide-chevron-down" [rootAttrs]="{ id: 'account' }" />
          <ng-template uiSlot="account" let-item="item"><span id="card" class="p-2">Card of {{ item.label }}</span></ng-template>
        </ui-dropdown-menu>
        <ui-dropdown-menu [items]="kinds" [arrow]="true" [content]="{ align: 'start' }"><button id="kinds" type="button" class="underline">Kinds</button>
          <ng-template uiSlot="content-top"><p id="top" class="p-2 text-xs">On top</p></ng-template>
        </ui-dropdown-menu>
        <ui-dropdown-menu [items]="kinds" [modal]="false" [open]="open()" (openChange)="open.set($event)"><ui-button label="Beside the page" [rootAttrs]="{ id: 'beside' }" /></ui-dropdown-menu>
        <ui-dropdown-menu [items]="boxes()"><ui-button label="Boxes" [rootAttrs]="{ id: 'boxes' }" /></ui-dropdown-menu>
        <ui-dropdown-menu size="xs" [items]="sized"><ui-button label="xs" size="xs" [rootAttrs]="{ id: 'xs' }" /></ui-dropdown-menu>
        <ui-dropdown-menu size="xl" [items]="sized"><ui-button label="xl" size="xl" [rootAttrs]="{ id: 'xl' }" /></ui-dropdown-menu>
        <ui-modal title="With a menu">
          <ui-button label="In a modal" [rootAttrs]="{ id: 'modal' }" />
          <ng-template uiSlot="body"><ui-dropdown-menu [items]="kinds"><ui-button label="Inner" [rootAttrs]="{ id: 'inner' }" /></ui-dropdown-menu></ng-template>
        </ui-modal>
      </div>
      <output id="log">{{ log() }}</output>
    </main>
  `,
})
class MenusPage {
  protected readonly log = signal('');
  protected readonly open = signal(false);
  protected readonly note = (words: string) => this.log.update(log => `${log} ${words}`.trim());

  protected readonly account: DropdownMenuItem[][] = [
    [{ label: 'Maria', type: 'label', slot: 'account' }],
    [{ label: 'My account', icon: 'i-lucide-user', to: '/account' }, { label: 'Orders', icon: 'i-lucide-package', to: '/account/orders' }, { label: 'Offers', icon: 'i-lucide-gift', to: '/offers' }],
    [{ label: 'Sign out', icon: 'i-lucide-log-out', onSelect: () => this.note('signed out') }],
  ];
  protected readonly kinds: DropdownMenuItem[] = [
    { label: 'Pages', type: 'label' },
    { label: 'Guide', description: 'How it is done', to: 'https://example.com/guide', target: '_blank' },
    { label: 'Disabled', icon: 'i-lucide-ban', disabled: true, onSelect: () => this.note('never') },
    { type: 'separator' },
    { label: 'Stays', icon: 'i-lucide-pin', color: 'primary', onSelect: (event) => { event.preventDefault(); this.note('stays'); } },
    { label: 'Delete', icon: 'i-lucide-trash', color: 'error', onSelect: () => this.note('deleted') },
    { label: 'Avatar', avatar: { alt: 'Zoe Doe' } },
  ];
  private readonly header = signal(true);
  protected readonly boxes = computed((): DropdownMenuItem[] => [
    { type: 'checkbox', label: 'Header row', icon: 'i-lucide-table-2', checked: this.header(), onUpdateChecked: checked => this.header.set(checked) },
    { type: 'checkbox', label: 'Not now', checked: true, disabled: true, onUpdateChecked: () => this.note('never') },
  ]);
  protected readonly sized: DropdownMenuItem[] = [{ label: 'One', icon: 'i-lucide-user' }, { label: 'Two', description: 'More' }];
}

showGallery(MenusPage);
