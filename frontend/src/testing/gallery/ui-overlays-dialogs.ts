import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { UiSlot } from '../../app/ui/core/slot';
import { useOverlay } from '../../app/ui/core/overlay/use-overlay';
import { UiModal } from '../../app/ui/modal/modal';
import { UiOverlayProvider } from '../../app/ui/overlay-provider/overlay-provider';
import { UiSlideover } from '../../app/ui/slideover/slideover';
import { showGallery } from './harness';

/** An overlay opened from code, as the image viewer of an article is. */
@Component({
  selector: 'gallery-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiModal, UiSlot],
  host: { 'data-host': '' },
  template: `
    <ui-modal [fullscreen]="true" [title]="alt()">
      <ng-template uiSlot="content" let-close="close">
        <div class="flex flex-1 items-center justify-center" id="viewer" (click)="close()">{{ alt() }}</div>
        <ui-modal title="Inner"><ui-button label="Open inner" rootClass="absolute" /></ui-modal>
      </ng-template>
    </ui-modal>
  `,
})
class ViewerPage {
  readonly alt = input('');
}

@Component({
  selector: 'gallery-dialogs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiModal, UiOverlayProvider, UiSlideover, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="min-h-[200vh] space-y-6 p-6">
      <div class="flex flex-wrap gap-2">
        <ui-modal title="Διαγραφή προϊόντος" description="Η ενέργεια δεν αναιρείται." (afterLeave)="left.set(left() + 1)">
          <ui-button label="Modal" [rootAttrs]="{ id: 'modal' }" />
          <ng-template uiSlot="body">
            <p>Σώμα του παραθύρου</p>
            <input id="first" class="border" />
            <ui-modal title="Second" description="Nested">
              <ui-button label="Nested" [rootAttrs]="{ id: 'nested' }" />
              <ng-template uiSlot="footer" let-close="close"><ui-button label="Done" [rootAttrs]="{ id: 'nested-done' }" (click)="close()" /></ng-template>
            </ui-modal>
          </ng-template>
          <ng-template uiSlot="footer" let-close="close">
            <ui-button label="Cancel" color="neutral" variant="outline" (click)="close()" />
            <ui-button label="Delete" color="error" [rootAttrs]="{ id: 'last' }" />
          </ng-template>
        </ui-modal>

        <ui-button label="Controlled" [rootAttrs]="{ id: 'controlled' }" (click)="open.set(true)" />
        <ui-modal [(open)]="open" title="Controlled" [content]="{ onCloseAutoFocus }" [dismissible]="dismissible()" (closePrevent)="refused.set(refused() + 1)" />
        <ui-button label="Toggle dismissible" [rootAttrs]="{ id: 'dismissible' }" (click)="dismissible.set(!dismissible())" />

        <ui-modal [fullscreen]="true" title="Everything" rootClass="ring-2 text-red-500"><ui-button label="Fullscreen" [rootAttrs]="{ id: 'fullscreen' }" /></ui-modal>

        @for (side of sides; track side) {
          <ui-slideover [side]="side" [title]="side" description="Slides" [inset]="side === 'bottom'" [close]="{ size: 'xl', 'data-mine': 'yes' }">
            <ui-button [label]="side" [rootAttrs]="{ id: side }" />
            <ng-template uiSlot="body"><a href="#x">A link</a></ng-template>
          </ui-slideover>
        }

        <ui-button label="Premounted" [rootAttrs]="{ id: 'premounted' }" (click)="menu.set(true)" />
        <ui-slideover [(open)]="menu" [unmountOnHide]="false" side="left" title="Menu"><ng-template uiSlot="body"><input id="kept" /></ng-template></ui-slideover>

        <ui-slideover [modal]="false" title="Beside"><ui-button label="Not modal" [rootAttrs]="{ id: 'beside' }" /></ui-slideover>

        <ui-button label="From code" [rootAttrs]="{ id: 'code' }" (click)="view()" />
      </div>
      <output id="log">left={{ left() }} refused={{ refused() }} returned={{ returned() }} code={{ code() }}</output>
      <ui-button label="Below the fold" rootClass="mt-[120vh]" />
    </main>
    <ui-overlay-provider />
  `,
})
class DialogsPage {
  protected readonly sides = ['top', 'right', 'bottom', 'left'] as const;
  protected readonly open = signal(false);
  protected readonly menu = signal(false);
  protected readonly dismissible = signal(true);
  protected readonly left = signal(0);
  protected readonly refused = signal(0);
  protected readonly returned = signal(0);
  protected readonly code = signal('');
  protected readonly onCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    this.returned.update(count => count + 1);
  };

  private readonly viewer = useOverlay().create(() => Promise.resolve(ViewerPage));

  protected async view(): Promise<void> {
    this.code.set('opened');
    await this.viewer.open({ alt: 'A picture' });
    this.code.set('closed');
  }
}

showGallery(DialogsPage);
