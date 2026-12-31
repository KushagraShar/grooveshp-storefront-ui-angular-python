import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { updateAppConfig } from '@core/app-config';
import { useHead } from '@core/head';
import { AnnouncerText } from '@core/routing/route-announcer';
import { APP_CONFIG } from '@app/ui.config';
import type { SlotMap } from '@ui/core/slot';

/**
 * The page editor's frame. The editor is drawn in its own palette (`APP_CONFIG.builder`), not the store's: on a store's host
 * `primary` is the store's brand colour, and the editor's controls must look the same on every store and stand apart from
 * the store's preview. The store's own tokens are not sent to this page at all (`isBuilderEditorPath`). Staff leave the
 * editor by a full page load, which gives the storefront its palette back.
 */
@Component({
  selector: 'app-builder-layout',
  imports: [NgTemplateOutlet, AnnouncerText],
  host: { 'data-host': '' },
  template: `
    <div class="fixed inset-0 flex flex-col bg-default text-default">
      <ng-container [ngTemplateOutlet]="slotTemplates().default" />
      <app-announcer />
    </div>
  `,
})
export class BuilderLayout {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();

  constructor() {
    updateAppConfig({ ui: { colors: APP_CONFIG.builder.colors } });
    useHead({ htmlAttrs: { 'data-builder-editor': '' } });
  }
}
