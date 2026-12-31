import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHeading } from '@shared/page-sections';
import type { BuilderSection } from '@shared/types/builder';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageSectionsShell } from '@app/components/page/sections-shell';
import { PageTitle } from '@app/components/page/title';
import { PageTrail } from '@app/components/page/trail';

/** The frame of a page made of sections: the breadcrumb, then the page's sections as full-width bands. */
@Component({
  selector: 'app-chrome-page-frame',
  imports: [NgTemplateOutlet, PageBreadcrumb, PageSectionsShell, PageTitle, PageTrail, UiContainer, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './page-frame.html',
})
export class ChromePageFrame {
  readonly sections = input.required<BuilderSection[]>();

  /** The page's h1, for a page whose sections draw none and whose body has it to say. */
  readonly heading = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly sectionsProvideHeading = sectionsProvideHeading;
}
