import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, inject, input, untracked } from '@angular/core';
import type { Type } from '@angular/core';
import { useApp } from '@core/app-context';
import { ErrorCapture, onErrorCaptured } from '@core/error-capture';
import { lazyOptionsOf, loadComponent } from '@core/lazy-component';
import { setup } from '@core/lifecycle';
import { isClient } from '@core/platform';
import { hasChanged } from '@core/reactivity';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import type { BuilderSection } from '@shared/types/builder';
import { useChunkFailureBoundary } from '@app/composables/use-chunk-failure-boundary';
import { leavesUndrawn } from '@app/utils/section-failure';

/**
 * A section of a page. One that the server drew goes live when its entry in the
 * registry says so (`utils/component-registry.ts`): with the page, as it comes
 * near the screen, or once the browser has nothing else to do, and in any case
 * when what it draws changes. Its script is fetched at once all the same, so
 * that it answers without a wait. A section that is first drawn in the browser
 * is live from the start.
 */
@Component({
  selector: 'app-page-section-body',
  imports: [NgTemplateOutlet, UiDynamic],
  host: { 'data-host': '' },
  providers: [ErrorCapture],
  template: `
    <ng-template #drawing>
      <ng-container
        [uiDynamic]="component()"
        [uiDynamicProps]="{ ...section().props, class: rootClass(), ...rootAttrs() }"
      />
    </ng-template>
    @if (vm(); as vm) {
      @switch (vm.goesLive) {
        @case ('visible') {
          @defer (on immediate; hydrate on viewport({ rootMargin: '250px' }); hydrate when changed()) {
            <ng-container [ngTemplateOutlet]="drawing" />
          }
        }
        @case ('idle') {
          @defer (on immediate; hydrate on idle; hydrate when changed()) {
            <ng-container [ngTemplateOutlet]="drawing" />
          }
        }
        @default {
          <ng-container [ngTemplateOutlet]="drawing" />
        }
      }
    }
  `,
})
export class PageSectionBody {
  readonly component = input.required<Type<unknown>>();
  readonly section = input.required<BuilderSection>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly changed = hasChanged(this.component, this.section, this.rootClass);

  /** The browser finds a component's element filled when the server drew it. */
  private readonly isServerDrawn = !isClient || inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.hasChildNodes();

  protected readonly vm = setup(() => {
    useChunkFailureBoundary();
    const component = untracked(this.component);
    const goesLive = this.isServerDrawn ? lazyOptionsOf(component)?.goesLive : undefined;
    // One that fails is asked for again when it is drawn, and fails there.
    if (isClient && goesLive) loadComponent(component).catch(() => undefined);
    if (isClient) {
      const app = useApp();
      onErrorCaptured((error, instance, place) => {
        if (leavesUndrawn(place)) return;
        void app.callHook('vue:error', error, instance, place);
        return false;
      });
    }
    return { goesLive };
  });
}
