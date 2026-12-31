import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { sectionDrawsBand } from '@shared/page-sections';
import type { BuilderSection } from '@shared/types/builder';
import { PageTrail } from '@app/components/page/trail';
import { WebsidePageBreadcrumb } from './breadcrumb';
import { WebsidePageSectionsShell } from './sections-shell';
import { WebsidePageTitle } from './title';

/** webside's frame of a page made of sections: the breadcrumb, then its sections in webside's shell. */
@Component({
  selector: 'app-webside-page-frame',
  imports: [NgTemplateOutlet, PageTrail, UiSlot, WebsidePageBreadcrumb, WebsidePageSectionsShell, WebsidePageTitle],
  host: { 'data-host': '' },
  templateUrl: './frame.html',
})
export class WebsidePageFrame {
  readonly sections = input.required<BuilderSection[]>();

  /** The page's h1, for a page whose sections draw none and whose body has it to say. */
  readonly heading = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  /** Over a section laid edge to edge the shell has no frame, so the breadcrumb brings the frame's room above it. */
  protected readonly overBand = computed(
    () => this.sections()[0] !== undefined && sectionDrawsBand(this.sections()[0]),
  );
}
