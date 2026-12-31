import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { Type } from '@angular/core';
import { ErrorBoundary } from '@core/error-boundary';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { BuilderSection } from '@shared/types/builder';
import { useSectionFailure } from '@app/composables/use-section-failure';
import { PageSectionBody } from './body';

@Component({
  selector: 'app-page-section-boundary',
  imports: [ErrorBoundary, NgTemplateOutlet, PageSectionBody, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './boundary.html',
})
export class PageSectionBoundary {
  readonly component = input.required<Type<unknown>>();
  readonly section = input.required<BuilderSection>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs);
  private readonly boundary = viewChild<ErrorBoundary>('boundaryRef');

  protected readonly vm = setup(() => {
    const onFailed = useSectionFailure(() => this.section());
    watch(
      () => this.section(),
      () => this.boundary()?.clearError(),
    );
    return { onFailed };
  });
}
