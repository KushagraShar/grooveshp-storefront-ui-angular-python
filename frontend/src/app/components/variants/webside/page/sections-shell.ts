import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, inject, Injector, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { sectionRuns } from '@shared/page-sections';
import type { BuilderSection } from '@shared/types/builder';
import { PageSectionRenderer } from '@app/components/page-section/renderer';
import { provideHeadingSections } from '@app/composables/use-page-section-placement';
import { sectionPlacement } from '@app/utils/section-placement';
import { WebsidePageBandRun } from './band-run';
import { WebsidePageWrapper } from './wrapper';

/**
 * webside's page-builder section shell — the markup AROUND the sections:
 * an `app-page-wrapper` with a gap between sections, each band a card on
 * the page. The home page and the custom pages share it.
 *
 * A section that draws its own full-width band (`sectionDrawsBand`: the
 * hero, the promises, the product and post bands, the newsletter) is laid
 * out of that frame, edge to edge and with no gap, as the platform's shell
 * lays every section: its band holds the store's measure itself, and its
 * own padding is the space between it and the next. The others stay in the
 * frame.
 *
 * Both grids below `md` have ONE column that may shrink (`grid-cols-1` is
 * `minmax(0, 1fr)`): an `auto` column is as wide as the widest section's
 * min-content, and a section that scrolls a rail sideways (the blog posts, a
 * product slider) reports the rail's whole width as its min-content, so the
 * page scrolled sideways on a phone.
 */
@Component({
  selector: 'app-webside-page-sections-shell',
  imports: [NgTemplateOutlet, PageSectionRenderer, UiAttrs, UiContainer, WebsidePageBandRun, WebsidePageWrapper],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './sections-shell.html',
})
export class WebsidePageSectionsShell {
  readonly sections = input.required<BuilderSection[]>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  /** The title is written by the page and asks for the sections all the same (`provideHeadingSections`). */
  protected readonly injector = inject(Injector);

  protected readonly sectionPlacement = sectionPlacement;
  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    provideHeadingSections(() => this.sections());
    const runs = computed(() => sectionRuns(this.sections()));
    const hasBands = computed(() => runs().some((run) => run.bands));
    const opensWithBand = computed(() => runs()[0]?.bands === true);
    return { runs, hasBands, opensWithBand };
  });
}
