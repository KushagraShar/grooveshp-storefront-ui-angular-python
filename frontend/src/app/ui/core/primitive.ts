import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, input, viewChild } from '@angular/core';
import type { Type } from '@angular/core';
import { UiAttrs } from './attrs';
import type { RootAttrs } from './attrs';
import { cx } from './tv';
import type { ClassValue } from './tv';

/** The tag an element is drawn as, with attributes of its own when the caller marks that very element. */
export type ElementTag = string | { tag: string; attrs?: RootAttrs };

/** The `as` input of a component: the tag of its root, or a tag for each of its parts that may have another. */
export type AsValue = ElementTag | Readonly<Record<string, ElementTag | Type<unknown> | undefined>>;

const isTag = (value: unknown): value is ElementTag =>
  typeof value === 'string' || (typeof value === 'object' && value !== null && typeof (value as { tag?: unknown }).tag === 'string');

/** The tag of each part: what `as` says of it, else the component's own. */
export function resolveAs<P extends string>(as: AsValue | undefined, defaults: Record<P, ElementTag>): Record<P, ElementTag> {
  if (as === undefined) return defaults;
  if (isTag(as)) return { ...defaults, root: as };
  const chosen = Object.entries(as).filter((entry): entry is [string, ElementTag] => isTag(entry[1]));
  return { ...defaults, ...Object.fromEntries(chosen) };
}

/** The tags of a page's own structure. Angular's templates have no element with a dynamic name, so each is written out. */
@Component({
  selector: 'ui-primitive',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <ng-template #content><ng-content /></ng-template>
    @switch (tag()) {
      @case ('a') { <a #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></a> }
      @case ('button') { <button #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></button> }
      @case ('span') { <span #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></span> }
      @case ('section') { <section #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></section> }
      @case ('article') { <article #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></article> }
      @case ('aside') { <aside #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></aside> }
      @case ('nav') { <nav #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></nav> }
      @case ('main') { <main #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></main> }
      @case ('header') { <header #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></header> }
      @case ('footer') { <footer #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></footer> }
      @case ('form') { <form #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></form> }
      @case ('fieldset') { <fieldset #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></fieldset> }
      @case ('figure') { <figure #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></figure> }
      @case ('ul') { <ul #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></ul> }
      @case ('ol') { <ol #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></ol> }
      @case ('li') { <li #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></li> }
      @case ('dl') { <dl #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></dl> }
      @case ('p') { <p #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></p> }
      @case ('h1') { <h1 #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></h1> }
      @case ('h2') { <h2 #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></h2> }
      @case ('h3') { <h3 #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></h3> }
      @case ('h4') { <h4 #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></h4> }
      @case ('h5') { <h5 #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></h5> }
      @case ('h6') { <h6 #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></h6> }
      @case ('kbd') { <kbd #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></kbd> }
      @default { <div #root [class]="classes()" [uiAttrs]="attrs()"><ng-container [ngTemplateOutlet]="content" /></div> }
    }
  `,
})
export class UiPrimitive {
  readonly as = input<ElementTag | undefined>('div');
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly root = viewChild<ElementRef<HTMLElement>>('root');
  /** The element drawn. */
  readonly element = computed(() => this.root()?.nativeElement);

  protected readonly tag = computed(() => {
    const as = this.as();
    return typeof as === 'object' ? as.tag : as;
  });
  protected readonly classes = computed(() => cx(this.rootClass()));
  protected readonly attrs = computed(() => {
    const as = this.as();
    return typeof as === 'object' && as.attrs ? { ...as.attrs, ...this.rootAttrs() } : this.rootAttrs();
  });
}
