import { NgTemplateOutlet } from '@angular/common';
import { Component, Injectable, computed, effect, inject, input, signal } from '@angular/core';
import type { OnInit, TemplateRef, Type } from '@angular/core';
import { LAYOUTS } from '@app/layouts/layout-table';
import { UiDynamic } from '../../ui/core/dynamic';
import { LoadScope } from '../suspense';
import { AppRouter, PAGE_ROUTE } from './router';
import type { RouteLocation } from './route-location';

/** The name of what is around a page that has no layout. */
const NONE = '';

/** The layout of a page: the one it names, else the default one. */
function layoutOf(route: RouteLocation): string {
  const { layout = 'default' } = route.meta;
  return layout === false ? NONE : layout;
}

/** The layouts whose scripts are there, and which of them are drawn. */
@Injectable({ providedIn: 'root' })
export class Layouts {
  private readonly router = inject(AppRouter);
  private readonly loaded = signal<Readonly<Record<string, Type<unknown>>>>({});
  private readonly shown = computed(() => layoutOf(this.router.shownRoute()));
  /** The layout that is made out of sight for the page that comes next. */
  private readonly coming = signal<{ name: string; tellReady: () => void } | undefined>(undefined);

  readonly drawn = computed(() => [...new Set([this.shown(), this.coming()?.name ?? this.shown()])]);

  isShown(name: string): boolean {
    return name === this.shown();
  }

  component(name: string): Type<unknown> | undefined {
    return this.loaded()[name];
  }

  /** Fetches the layout of a page, so that both can be shown at once. */
  async load(route: RouteLocation): Promise<void> {
    const name = layoutOf(route);
    if (name === NONE || this.loaded()[name]) return;
    const load = LAYOUTS[name];
    if (!load) throw new Error(`There is no layout ${name}`);
    const component = await load();
    this.loaded.update(all => ({ ...all, [name]: component }));
  }

  /** Makes the layout of `route` out of sight, unless it is the one on screen. Resolves once it is complete. */
  async prepare(route: RouteLocation): Promise<void> {
    const name = layoutOf(route);
    this.coming()?.tellReady();
    if (name === NONE || this.isShown(name)) this.coming.set(undefined);
    else await new Promise<void>(tellReady => this.coming.set({ name, tellReady }));
  }

  ready(name: string): void {
    if (this.coming()?.name === name) this.coming()?.tellReady();
  }
}

/** A layout around the page, or without the page while it is still made out of sight. */
@Component({
  selector: 'app-layout-frame',
  imports: [NgTemplateOutlet, UiDynamic],
  host: { 'data-host': '', '[attr.data-out-of-sight]': 'isShown() ? null : ""' },
  providers: [LoadScope, { provide: PAGE_ROUTE, useFactory: () => inject(LayoutFrame).route }],
  template: `
    @if (layout(); as component) {
      <ng-container [uiDynamic]="component" [uiDynamicSlots]="isShown() ? { default: page() } : {}" />
    }
    @else {
      <ng-container [ngTemplateOutlet]="page()" />
    }
  `,
})
export class LayoutFrame implements OnInit {
  readonly name = input.required<string>();
  readonly page = input.required<TemplateRef<unknown>>();

  private readonly router = inject(AppRouter);
  private readonly layouts = inject(Layouts);
  private readonly scope = inject(LoadScope);
  protected readonly layout = computed(() => this.layouts.component(this.name()));
  protected readonly isShown = computed(() => this.layouts.isShown(this.name()));
  /** The address the layout is drawn for. */
  readonly route = computed(() => (this.isShown() ? this.router.shownRoute() : this.router.currentRoute()));

  constructor() {
    effect(() => { if (this.isShown()) this.scope.show(); });
  }

  ngOnInit(): void {
    if (this.isShown()) return;
    this.scope.hold();
    void this.scope.settled().then(() => this.layouts.ready(this.name()));
  }
}

/** Draws the layout of the page on screen around it. */
@Component({
  selector: 'app-layout-outlet',
  imports: [LayoutFrame],
  host: { 'data-host': '' },
  template: `
    <ng-template #page><ng-content /></ng-template>
    @for (name of layouts.drawn(); track name) {
      <app-layout-frame [name]="name" [page]="page" />
    }
  `,
})
export class LayoutOutlet {
  protected readonly layouts = inject(Layouts);
}
