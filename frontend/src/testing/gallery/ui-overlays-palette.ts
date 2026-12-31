import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { UiCommandPalette } from '../../app/ui/command-palette/command-palette';
import type { CommandPaletteGroup } from '../../app/ui/command-palette/command-palette';
import { UiSlot } from '../../app/ui/core/slot';
import { UiModal } from '../../app/ui/modal/modal';
import { showGallery } from './harness';

@Component({
  selector: 'gallery-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiCommandPalette, UiModal, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="space-y-6 p-6">
      <ui-modal title="Search" description="Search the shop" [(open)]="open">
        <ui-button label="Search" [rootAttrs]="{ id: 'open' }" />
        <ng-template uiSlot="content">
          <ui-command-palette
            [(searchTerm)]="query" [groups]="groups()" [loading]="query() === 'wait'" placeholder="Search the shop" [close]="true"
            [rootAttrs]="{ id: 'palette', onKeydownCapture: heard }" (openChange)="open.set($event)"
          >
            <ng-template uiSlot="product-leading" let-item="item"><b class="price">{{ item.price }}</b></ng-template>
            <ng-template uiSlot="footer"><span id="footer">{{ query() || 'nothing' }}</span></ng-template>
          </ui-command-palette>
        </ng-template>
      </ui-modal>
      <ui-command-palette
        class="block" rootClass="max-h-80 rounded-lg border border-default" [autofocus]="false" [groups]="blocks" [resultLimit]="Infinity"
        [input]="{ icon: 'i-lucide-list', 'aria-label': 'Blocks' }" [ui]="{ itemLabel: 'font-medium' }" [rootAttrs]="{ id: 'blocks' }"
      >
        <ng-template uiSlot="item-description" let-item="item">{{ item.description }} <i class="refusal">{{ item.refusal }}</i></ng-template>
      </ui-command-palette>
      <ui-command-palette [autofocus]="false" [groups]="[]" [rootAttrs]="{ id: 'empty' }" />
      <output id="log">{{ log() }}</output>
    </main>
  `,
})
class PalettePage {
  protected readonly Infinity = Infinity;
  protected readonly open = signal(false);
  protected readonly query = signal('');
  protected readonly log = signal('');
  private readonly note = (words: string) => this.log.update(log => `${log} ${words}`.trim());
  protected readonly heard = (event: Event) => {
    if ((event as KeyboardEvent).key === 'Enter' && this.query() === 'all') {
      event.preventDefault();
      event.stopPropagation();
      this.note('all results');
    }
  };

  protected readonly groups = computed((): CommandPaletteGroup[] => [
    ...(this.query().length > 1
      ? [{
          id: 'products', label: 'Products', slot: 'product',
          items: Array.from({ length: 15 }, (_, index) => ({ label: `${this.query()} ${index}`, price: `${index} EUR`, to: `/products/${index}`, onSelect: () => { this.note(`product ${index}`); this.open.set(false); } })),
        }]
      : []),
    { id: 'none', label: 'Never shown', items: [] },
    { id: 'recent', label: 'Recent', items: ['oats', 'honey'].map(label => ({ label, icon: 'i-lucide-clock', onSelect: () => this.query.set(label) })) },
  ]);
  protected readonly blocks: CommandPaletteGroup[] = [{
    id: 'blocks',
    items: Array.from({ length: 20 }, (_, index) => ({
      label: `Block ${index}`, description: 'A part of a page', icon: 'i-lucide-box', ...(index === 1 && { 'refusal': 'full', 'aria-disabled': true }),
      onSelect: (event: Event) => { event.preventDefault(); this.note(`block ${index}`); },
    })),
  }];
}

showGallery(PalettePage);
