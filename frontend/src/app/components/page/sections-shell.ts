import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BuilderSection } from '@shared/types/builder';
import { PageSectionRenderer } from '@app/components/page-section/renderer';
import { provideHeadingSections } from '@app/composables/use-page-section-placement';
import { sectionPlacement } from '@app/utils/section-placement';

/**
 * The page-builder's section shell — the markup AROUND the sections.
 *
 * There is none. A page built from sections is a stack of full-width
 * BANDS, and each section carries its own (`PageSectionBand`):
 * its ground, its padding and the container that holds its measure.
 * Wrapping the stack in a container instead would make every band an
 * inset card floating in white space, and would stop any of them from
 * ever painting edge to edge.
 *
 * webside has its own shell — an `app-page-wrapper` with a gap between
 * sections — because its sections are cards on a page rather than bands.
 */
@Component({
  selector: 'app-page-sections-shell',
  imports: [NgTemplateOutlet, PageSectionRenderer, UiAttrs],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './sections-shell.html',
})
export class PageSectionsShell {
  readonly sections = input.required<BuilderSection[]>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly cx = cx;
  protected readonly sectionPlacement = sectionPlacement;

  protected readonly vm = setup(() => {
    provideHeadingSections(() => this.sections());
    return {};
  });
}
