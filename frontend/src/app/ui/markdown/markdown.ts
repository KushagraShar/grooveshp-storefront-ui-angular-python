import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { createSerializedMarkdownParser } from 'comark';
import type { Node } from 'comark';
import { orDefault } from '../core/theme';
import { cx } from '../core/tv';
import type { ClassValue } from '../core/tv';
import { useProse } from './prose';
import { ProseElement } from './prose-element';
import type { ProseNode } from './prose-element';

/**
 * A Markdown text in the store's own look. While `streaming`, what is still open (a link, a table, `**bold`) is drawn as if it
 * were closed, and each new version of the text changes only what is new in it.
 */
@Component({
  selector: 'ui-markdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ProseElement],
  host: { 'data-host': '' },
  template: `
    @if (root(); as root) {
      <ng-container [uiProseElement]="root" />
    }
  `,
})
export class UiMarkdown {
  readonly value = input<string>();
  readonly streaming = input(false, { transform: orDefault(false) });
  readonly rootClass = input<ClassValue>();

  private readonly prose = useProse();
  private readonly nodes = signal<readonly Node[] | undefined>(undefined);
  protected readonly root = computed((): ProseNode | undefined => {
    const nodes = this.nodes();
    return nodes && {
      key: 'root',
      tag: 'div',
      attrs: { class: cx('comark-content', this.streaming() && 'comark-stream', this.rootClass()) },
      children: this.prose(nodes),
    };
  });

  constructor() {
    // Parses one version of the text after the other, and reuses what they have in common.
    const parse = createSerializedMarkdownParser();
    effect(() => {
      const text = (this.value() ?? '').trim();
      void parse(text, { streaming: this.streaming() }).then(document => this.nodes.set(document.nodes));
    });
  }
}
