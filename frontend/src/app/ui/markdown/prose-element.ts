import {
  ChangeDetectionStrategy, Component, DOCUMENT, Directive, EnvironmentInjector, ViewContainerRef, computed, createComponent, effect, forwardRef, inject,
  input, untracked,
} from '@angular/core';
import type { ComponentRef, Type } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import type { ComponentProps } from '../core/dynamic';
import { setInputs } from '../core/set-inputs';
import { LinkTo } from '../link/link-to';

/** A piece of a text ready to be drawn: words, an element with what it holds, or one of our components. */
export interface ProseNode {
  /** What it keeps between two versions of a text that is still being written. */
  key: string;
  text?: string;
  tag?: string;
  attrs?: RootAttrs;
  children?: readonly ProseNode[];
  component?: Type<unknown>;
  props?: ComponentProps;
}

const CHILDREN = `
  @for (child of children(); track child.key) {
    @if (child.component) {
      <ng-container [uiDynamic]="child.component" [uiDynamicProps]="child.props" />
    } @else if (child.tag) {
      <ng-container [uiProseElement]="child" />
    } @else {
      <ng-container>{{ child.text }}</ng-container>
    }
  }
`;

/** An element of a text. The component is drawn on the element itself, so nothing stands between it and its parent. */
@Component({
  selector: 'ui-prose-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiDynamic, forwardRef(() => ProseElement)],
  hostDirectives: [{ directive: UiAttrs, inputs: ['uiAttrs: attrs'] }],
  template: CHILDREN,
})
class ProseBlock {
  readonly children = input<readonly ProseNode[]>([]);
}

/** A link of a text, which navigates inside the application when it leads to one of its pages. */
@Component({
  selector: 'a[uiProseLink]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiDynamic, forwardRef(() => ProseElement)],
  hostDirectives: [
    { directive: UiAttrs, inputs: ['uiAttrs: attrs'] },
    { directive: LinkTo, inputs: ['uiLinkTo: href', 'target', 'ariaCurrentValue'] },
  ],
  template: CHILDREN,
})
class ProseLink {
  readonly children = input<readonly ProseNode[]>([]);
}

/** Whether two sets of attributes say the same: a text that grows gives each of its elements a new set at every step. */
function areSame(one: RootAttrs = {}, other: RootAttrs = {}): boolean {
  const names = Object.keys(one);
  return names.length === Object.keys(other).length && names.every(name => Object.is(one[name], other[name]));
}

/** Draws the element of a {@link ProseNode}, whose tag is known only as the text is read, in the place of its container. */
@Directive({ selector: 'ng-container[uiProseElement]' })
export class ProseElement {
  readonly node = input.required<ProseNode>({ alias: 'uiProseElement' });

  constructor() {
    const container = inject(ViewContainerRef);
    const environmentInjector = inject(EnvironmentInjector);
    const document = inject(DOCUMENT);
    const tag = computed(() => this.node().tag!);
    const attrs = computed(() => this.node().attrs, { equal: areSame });
    let drawn: ComponentRef<unknown> | undefined;

    effect((onCleanup) => {
      const hostElement = document.createElement(tag());
      const component: Type<unknown> = tag() === 'a' ? ProseLink : ProseBlock;
      untracked(() => {
        drawn = createComponent(component, { environmentInjector, elementInjector: container.injector, hostElement });
        container.insert(drawn.hostView);
      });
      // Angular signs the host of what it takes for an application.
      hostElement.removeAttribute('ng-version');
      onCleanup(() => container.clear());
    });
    effect(() => {
      const { href, target, ...rest } = attrs() ?? {};
      setInputs(drawn!, tag() === 'a' ? { href, target, ariaCurrentValue: null, attrs: rest } : { attrs: attrs() });
    });
    effect(() => {
      tag();
      setInputs(drawn!, { children: this.node().children ?? [] });
    });
  }
}
