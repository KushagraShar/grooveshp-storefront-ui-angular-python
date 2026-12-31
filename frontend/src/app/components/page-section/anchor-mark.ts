import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '@shared/constants/builder-editor';
import type { BuilderSection } from '@shared/types/builder';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';

/**
 * Marks the anchor a page draws in its own markup (`useSectionsAroundAnchor`)
 * on the editor's canvas, as `PageSection/Renderer` marks a section: a click on
 * it selects it. Nothing off the canvas.
 */
@Component({
  selector: 'app-page-section-anchor-mark',
  imports: [NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './anchor-mark.html',
})
export class PageSectionAnchorMark {
  readonly section = input.required<BuilderSection | undefined>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  protected readonly mark = computed(() => ({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: this.section()?.id }));
}
