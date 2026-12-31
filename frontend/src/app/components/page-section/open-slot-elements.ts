import { Component, computed, input } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { BuilderSection } from '@shared/types/builder';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ElementGroupProps } from '@app/utils/element-types';
import { PageSectionBoundary } from './boundary';
import { PageSectionElementGroup } from './element-group';
import { PageSectionFailedNote } from './failed-note';

@Component({
  selector: 'app-page-section-open-slot-elements',
  imports: [PageSectionBoundary, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  template: `
    <app-page-section-boundary [component]="PageSectionElementGroup" [section]="section()">
      @if (onCanvas) {
        <ng-template uiSlot="error">
          <ng-container [uiDynamic]="PageSectionFailedNote" [uiDynamicProps]="mark(group())" />
        </ng-template>
      }
    </app-page-section-boundary>
  `,
})
export class PageSectionOpenSlotElements {
  readonly group = input.required<ElementGroupProps>();

  protected readonly PageSectionFailedNote = PageSectionFailedNote;
  protected readonly PageSectionElementGroup = PageSectionElementGroup;

  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  protected readonly mark = useBuilderMark();

  protected readonly section = computed<BuilderSection>(() => ({
    id: this.group().nodeId ?? '',
    componentType: 'element_group',
    props: { group: this.group() },
    embeddedVideos: [],
  }));
}
