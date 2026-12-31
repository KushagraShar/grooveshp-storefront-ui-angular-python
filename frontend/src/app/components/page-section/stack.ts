import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BuilderSection } from '@shared/types/builder';
import type { PageSectionPlacement } from '@app/composables/use-page-section-placement';
import { PageSectionRenderer } from './renderer';

/** The store's sections one under the other inside a page's own markup: above or below its working part, or inside an article's text. */
@Component({
  selector: 'app-page-section-stack',
  imports: [PageSectionRenderer, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div class="grid grid-cols-1 gap-6 md:gap-10" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      @for (section of sections(); track section.id; let position = $index) {
        <app-page-section-renderer [section]="section" [position]="position" [placement]="placement()" />
      }
    </div>
  `,
})
export class PageSectionStack {
  readonly sections = input.required<readonly BuilderSection[]>();
  readonly placement = input.required<PageSectionPlacement>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
