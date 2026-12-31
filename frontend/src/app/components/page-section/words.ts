import { Component, input } from '@angular/core';
import type { SettingsPointer } from '@shared/types/builder';
import { useBuilderMark } from '@app/composables/use-builder-mark';

/**
 * Words of a setting that stand bare among others: plain text on the store's
 * pages, and on the editor's preview an element that carries their mark
 * (`useBuilderMark`), to be typed over. `after` is what follows them on the same
 * line: on a page both are one text.
 */
@Component({
  selector: 'app-page-section-words',
  host: { 'data-host': '' },
  // In one line: a break beside the words would be a space among them.
  template: `@if (mark.onCanvas && words()) {<span [attr.data-builder-text]="mark.text(pointer())">{{ words() }}</span><ng-container>{{ after() }}</ng-container>} @else {<ng-container>{{ words() ?? '' }}{{ after() }}</ng-container>}`,
})
export class PageSectionWords {
  readonly words = input<string>();
  readonly pointer = input.required<SettingsPointer>();
  readonly after = input('');

  protected readonly mark = useBuilderMark();
}
