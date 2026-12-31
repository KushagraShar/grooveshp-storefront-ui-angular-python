import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiSlot } from '../../app/ui/core/slot';
import { UiNavigationMenu } from '../../app/ui/navigation-menu/navigation-menu';
import type { NavigationMenuItem } from '../../app/ui/navigation-menu/navigation-menu';
import { showGallery } from './harness';

const TOPICS = [
  { label: 'All articles', description: 'Everything we wrote', to: '/blog', active: false },
  { label: 'Recipes', to: '/blog/recipes', active: true },
];

@Component({
  selector: 'gallery-navigation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiNavigationMenu, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="space-y-60 p-6">
      <div class="relative">
        <button id="before">Before</button>
        <ui-navigation-menu
          color="neutral" [items]="shop()" [(modelValue)]="open" [content]="{ onEscapeKeyDown: escaped }"
          [rootAttrs]="{ id: 'shop', 'aria-label': 'Shop' }" [ui]="{ link: 'h-10 px-3', linkTrailingIcon: 'size-4' }"
        >
          <ng-template uiSlot="shop-content" let-item="item">
            <div class="p-4" [style.height.px]="tall() ? 300 : 120">
              <a id="first" href="/products/1">First of {{ item.label }}</a> <a id="second" href="/products/2">Second</a>
              <button id="grow" (click)="tall.set(true)">Grow</button>
            </div>
          </ng-template>
        </ui-navigation-menu>
        <button id="after">After</button>
      </div>

      <div class="relative" (pointermove)="hovered($event)">
        <ui-navigation-menu
          variant="link" [highlight]="true" [items]="hover" [(modelValue)]="hoverOpen" [rootAttrs]="{ id: 'hover' }"
        />
      </div>

      <ui-navigation-menu
        [items]="dock" [rootAttrs]="{ id: 'dock' }" [ui]="{ list: 'w-80 justify-between', link: 'flex-col', linkLeadingIcon: 'size-6' }"
      >
        <ng-template uiSlot="item-label" let-item="item" let-active="active"><b [class.lit]="active">{{ item.label }}</b></ng-template>
      </ui-navigation-menu>

      <ui-navigation-menu
        class="block w-64" orientation="vertical" variant="pill" [highlight]="true" [items]="settings" [rootAttrs]="{ id: 'settings' }"
      />
      <output id="log">{{ log() }}</output> <output id="open">{{ open() }}</output>
    </main>
  `,
})
class NavigationPage {
  protected readonly open = signal('');
  protected readonly hoverOpen = signal('');
  protected readonly tall = signal(false);
  protected readonly log = signal('');
  private readonly note = (words: string) => this.log.update(log => `${log} ${words}`.trim());
  protected readonly escaped = () => this.note('escape');

  protected readonly shop = computed((): NavigationMenuItem[] => [
    { 'label': 'Home', 'to': '/', 'active': true, 'aria-current': 'location' },
    { label: 'Shop', to: '/products' },
    { label: 'Open shop', value: 'shop', slot: 'shop', children: [{ label: 'x' }], ui: { linkLabel: 'sr-only', linkTrailing: 'ms-0' } },
    { label: 'Blog', value: 'blog', children: TOPICS, ui: { childList: 'max-w-md' } },
    { label: 'Elsewhere', to: 'https://example.com', target: '_blank' },
  ]);

  protected readonly hover: NavigationMenuItem[] = [
    { 'label': 'Products', 'value': 'products', 'children': TOPICS, 'data-section': 'products' },
    { 'label': 'Journal', 'value': 'journal', 'children': TOPICS.slice(0, 1), 'data-section': 'journal', 'active': true },
  ];

  protected hovered(event: PointerEvent): void {
    const section = (event.target as Element).closest('[data-section]')?.getAttribute('data-section');
    if (section) this.hoverOpen.set(section);
  }

  protected readonly dock: NavigationMenuItem[] = [
    { 'label': 'Home', 'icon': 'i-lucide-house', 'to': '/', 'active': true, 'data-dock': 'home' },
    { label: 'Cart', icon: 'i-lucide-shopping-cart', chip: { text: 3, color: 'error', size: '2xl' }, to: '/cart' },
    { label: 'Search', icon: 'i-lucide-search', onSelect: event => this.note(`search ${(event.detail.originalEvent.target as Element).tagName}`) },
    { label: 'Me', avatar: { alt: 'Maria Pappa' }, to: '/account' },
    { label: 'Off', icon: 'i-lucide-ban', disabled: true, onSelect: () => this.note('off') },
  ];

  protected readonly settings: NavigationMenuItem[] = [
    { label: 'Profile', icon: 'i-lucide-user', to: '/account/profile', active: true },
    { label: 'Security', icon: 'i-lucide-lock', to: '/account/security', onSelect: event => event.preventDefault() },
    { label: 'Leave', icon: 'i-lucide-log-out', onSelect: () => this.note('leave') },
  ];
}

showGallery(NavigationPage);
