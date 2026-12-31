import { NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, computed, input } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { usePageTrail } from '@app/composables/use-page-trail';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementEmptyNote } from './empty-note';

/**
 * The `page_trail` element: the page's own trail, as its design draws it, in
 * the place the store gave it. One the server did not mark (`withPlacedTrail`)
 * draws nothing: it stands where not everyone sees it, the page has no trail or
 * shows it in another; the editor's preview says which.
 */
@Component({
  selector: 'app-page-section-element-page-trail',
  imports: [NgTemplateOutlet, PageSectionElementEmptyNote, UiAttrs, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './page-trail.html',
})
export class PageSectionElementPageTrail {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useI18n();
  protected readonly mark = useBuilderMark();
  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  protected readonly trail = usePageTrail();
  protected readonly crumbs = computed(() => (this.part()?.placed === true ? this.trail?.crumbs() : undefined));

  /** The trail of the page's design is a template of the page, or a component. */
  private readonly drawing = computed(() => this.crumbs()?.());
  protected readonly template = computed(() => {
    const drawing = this.drawing();
    return drawing instanceof TemplateRef ? drawing : null;
  });
  protected readonly drawn = computed(() => {
    const drawing = this.drawing();
    return drawing instanceof TemplateRef ? undefined : drawing;
  });
}
