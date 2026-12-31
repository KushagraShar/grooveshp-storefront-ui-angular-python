import { Component, input } from '@angular/core';
import { ContextNode } from '@core/context';
import type { BuilderSection } from '@shared/types/builder';
import { PageSectionRenderer } from '@app/components/page-section/renderer';
import { provideBandFlow } from '@app/composables/use-band-flow';
import { sectionPlacement } from '@app/utils/section-placement';
import { WebsidePageBandRunItem } from './band-run-item';

/**
 * A run of sections that each draw their own full-width band, laid edge to
 * edge on the page's ground with no rule between them (`provideBandFlow`).
 * Each section learns whether a band of the run is right above it
 * (`WebsidePageBandRunItem`).
 */
@Component({
  selector: 'app-webside-page-band-run',
  imports: [PageSectionRenderer, WebsidePageBandRunItem],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './band-run.html',
})
export class WebsidePageBandRun {
  readonly sections = input.required<BuilderSection[]>();
  readonly pageSections = input.required<BuilderSection[]>();

  protected readonly sectionPlacement = sectionPlacement;

  constructor() {
    provideBandFlow('open');
  }
}
