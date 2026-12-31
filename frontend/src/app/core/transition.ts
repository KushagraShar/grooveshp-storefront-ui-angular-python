import { Component, ElementRef, afterRenderEffect, booleanAttribute, inject, input } from '@angular/core';
import type { Signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UiAttrs } from '../ui/core/attrs';
import type { RootAttrs } from '../ui/core/attrs';
import { cx } from '../ui/core/tv';
import type { ClassValue } from '../ui/core/tv';
import { onDestroy } from './lifecycle';

interface TransitionClasses {
  enterFrom: string[];
  enterActive: string[];
  enterTo: string[];
  leaveFrom: string[];
  leaveActive: string[];
  leaveTo: string[];
  move: string[];
}
type ClassInputs = Record<`${Exclude<keyof TransitionClasses, 'move'>}Class`, Signal<string | undefined>> & { name: Signal<string | undefined> };

const words = (text: string) => text.split(/\s+/).filter(Boolean);

/** The classes of each stage: those given, else the ones a name stands for (`fade` gives `fade-enter-from`). */
function classesOf(inputs: ClassInputs): TransitionClasses {
  const name = inputs.name() ?? 'v';
  return {
    enterFrom: words(inputs.enterFromClass() ?? `${name}-enter-from`), enterActive: words(inputs.enterActiveClass() ?? `${name}-enter-active`),
    enterTo: words(inputs.enterToClass() ?? `${name}-enter-to`), leaveFrom: words(inputs.leaveFromClass() ?? `${name}-leave-from`),
    leaveActive: words(inputs.leaveActiveClass() ?? `${name}-leave-active`), leaveTo: words(inputs.leaveToClass() ?? `${name}-leave-to`),
    move: [`${name}-move`],
  };
}

const longest = (text: string) => Math.max(0, ...text.split(',').map(part => (Number.parseFloat(part) || 0) * (part.includes('ms') ? 1 : 1000)));

/** How long the element's transition or animation runs. */
function durationOf(element: Element): number {
  const style = getComputedStyle(element);
  return Math.max(
    longest(style.transitionDuration) && longest(style.transitionDuration) + longest(style.transitionDelay),
    longest(style.animationDuration) && longest(style.animationDuration) + longest(style.animationDelay),
  );
}

const nextFrame = (run: () => void) => requestAnimationFrame(() => requestAnimationFrame(run));

/** Runs a stage: `from` and `active` at once, then `to` in place of `from`; `done` after the element's own transition. */
function play(element: Element, from: string[], active: string[], to: string[], done: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    element.classList.remove(...from, ...active, ...to);
    done();
  };
  element.classList.add(...from, ...active);
  nextFrame(() => {
    if (ended) return;
    element.classList.remove(...from);
    element.classList.add(...to);
    const duration = durationOf(element);
    if (duration === 0) end();
    else timer = setTimeout(end, duration + 1);
  });
  return end;
}

/** The elements drawn directly inside, seen through the hosts of components, which have no box of their own. */
function drawnChildren(parent: Element): HTMLElement[] {
  return [...parent.children].flatMap(child => (child.hasAttribute('data-host') ? drawnChildren(child) : [child as HTMLElement]));
}

/**
 * Follows the elements inside `parent`: one that comes plays `enter`; one that goes is put back, at its place, to play `leave`.
 * With `moves`, one that changes place glides there.
 */
function animateChildren(parent: () => Element, inputs: ClassInputs, options: { moves?: boolean; appear?: () => boolean; mode?: () => string | undefined }): void {
  let before: { element: HTMLElement; box: DOMRect; next: ChildNode | null; holder: Element }[] | undefined;
  const running = new Map<Element, () => void>();
  const leaving = new Set<Element>();

  const enter = (element: HTMLElement) => {
    running.get(element)?.();
    const { enterFrom, enterActive, enterTo } = classesOf(inputs);
    running.set(element, play(element, enterFrom, enterActive, enterTo, () => running.delete(element)));
  };
  const leave = (element: HTMLElement, holder: Element, next: ChildNode | null): Promise<void> => new Promise((resolve) => {
    running.get(element)?.();
    // Angular has taken the element out already. A copy stands in for it: nobody can use it any more.
    holder.insertBefore(element, next?.parentNode === holder ? next : null);
    leaving.add(element);
    element.inert = true;
    const { leaveFrom, leaveActive, leaveTo } = classesOf(inputs);
    running.set(element, play(element, leaveFrom, leaveActive, leaveTo, () => {
      running.delete(element);
      leaving.delete(element);
      element.remove();
      resolve();
    }));
  });

  const observe = () => {
    const now = drawnChildren(parent()).filter(element => !leaving.has(element));
    const known = before;
    if (known) {
      const came = now.filter(element => !known.some(one => one.element === element));
      const gone = known.filter(one => !now.includes(one.element) && !one.element.isConnected);
      const left = gone.map(({ element, holder, next }) => leave(element, holder, next));
      if (options.mode?.() === 'out-in' && left.length) {
        came.forEach((element) => { element.style.display = 'none'; });
        void Promise.all(left).then(() => came.forEach((element) => {
          element.style.display = '';
          enter(element);
        }));
      }
      else came.forEach(enter);
      if (options.moves) known.filter(one => now.includes(one.element)).forEach(({ element, box }) => glide(element, box));
    }
    else if (options.appear?.()) now.forEach(enter);
    before = now.map(element => ({ element, box: element.getBoundingClientRect(), next: element.nextSibling, holder: element.parentElement! }));
  };
  const glide = (element: HTMLElement, from: DOMRect) => {
    const to = element.getBoundingClientRect();
    const [x, y] = [from.left - to.left, from.top - to.top];
    if (!x && !y) return;
    const { move } = classesOf(inputs);
    element.style.transform = `translate(${x}px,${y}px)`;
    element.style.transitionDuration = '0s';
    void element.offsetHeight;
    element.classList.add(...move);
    element.style.transform = element.style.transitionDuration = '';
    setTimeout(() => element.classList.remove(...move), durationOf(element) + 1);
  };

  let observer: MutationObserver | undefined;
  afterRenderEffect(() => {
    if (observer) return;
    observe();
    observer = new MutationObserver((records) => {
      const ours = records.some(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes].some(node => !leaving.has(node as Element)));
      if (ours) observe();
    });
    observer.observe(parent(), { childList: true, subtree: true });
  });
  onDestroy(() => {
    observer?.disconnect();
    [...running.values()].forEach(end => end());
  });
}

/** Animates one element that comes and goes, by classes, which the stylesheets name. */
@Component({ selector: 'ui-transition', host: { 'data-host': '' }, template: '<ng-content />' })
export class UiTransition {
  readonly name = input<string>();
  readonly mode = input<'out-in' | 'in-out'>();
  readonly appear = input(false, { transform: booleanAttribute });
  readonly enterFromClass = input<string>();
  readonly enterActiveClass = input<string>();
  readonly enterToClass = input<string>();
  readonly leaveFromClass = input<string>();
  readonly leaveActiveClass = input<string>();
  readonly leaveToClass = input<string>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    animateChildren(() => host, this, { appear: this.appear, mode: this.mode });
  }
}

/** Animates the entries of a list: those that come, those that go, and those that change place. */
@Component({
  selector: 'ui-transition-group',
  imports: [NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <ng-template #content><ng-content /></ng-template>
    @switch (tag()) {
      @case ('ol') { <ol [class]="cx(rootClass())" [uiAttrs]="rootAttrs()"><ng-container [ngTemplateOutlet]="content" /></ol> }
      @case ('ul') { <ul [class]="cx(rootClass())" [uiAttrs]="rootAttrs()"><ng-container [ngTemplateOutlet]="content" /></ul> }
      @default { <div [class]="cx(rootClass())" [uiAttrs]="rootAttrs()"><ng-container [ngTemplateOutlet]="content" /></div> }
    }
  `,
})
export class UiTransitionGroup {
  readonly name = input<string>();
  readonly tag = input<'div' | 'ol' | 'ul'>('div');
  readonly appear = input(false, { transform: booleanAttribute });
  readonly enterFromClass = input<string>();
  readonly enterActiveClass = input<string>();
  readonly enterToClass = input<string>();
  readonly leaveFromClass = input<string>();
  readonly leaveActiveClass = input<string>();
  readonly leaveToClass = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  protected readonly cx = cx;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** The list drawn. */
  get element(): HTMLElement {
    return this.host.firstElementChild as HTMLElement;
  }

  constructor() {
    animateChildren(() => this.element, this, { moves: true, appear: this.appear });
  }
}
