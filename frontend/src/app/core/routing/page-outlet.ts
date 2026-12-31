import {
  ApplicationRef, Component, EnvironmentInjector, Injector, ViewContainerRef, createComponent, effect, inject, signal, untracked,
} from '@angular/core';
import type { ComponentRef, OnDestroy, OnInit, Type, WritableSignal } from '@angular/core';
import { ChildrenOutletContexts } from '@angular/router';
import type { ActivatedRoute, Data, RouterOutletContract } from '@angular/router';
import { useApp } from '../app-context';
import { useFailureReport } from '../error-capture';
import { HeadTiming } from '../head';
import { isServer } from '../platform';
import { LoadScope } from '../suspense';
import { Layouts } from './layout-outlet';
import type { RouteLocation } from './route-location';
import { AppRouter, PAGE_ROUTE } from './router';
import { ScrollPlaces } from './scroll';

interface ShownPage {
  component: ComponentRef<unknown>;
  route: WritableSignal<RouteLocation>;
}

/**
 * Draws the page of the current address.
 *
 * Unlike Angular's own outlet it keeps the page on screen until the next one has everything it waits for, and then changes
 * them, their layout and the document's head at once. The page that leaves still sees its own address meanwhile.
 */
@Component({
  selector: 'app-page-outlet',
  host: { 'data-host': '' },
  template: '',
})
export class PageOutlet implements RouterOutletContract, OnInit, OnDestroy {
  /** Pages stand right behind this element. */
  private readonly place = inject(ViewContainerRef);
  private readonly injector = inject(Injector);
  private readonly environment = inject(EnvironmentInjector);
  private readonly application = inject(ApplicationRef);
  private readonly contexts = inject(ChildrenOutletContexts);
  private readonly router = inject(AppRouter);
  private readonly layouts = inject(Layouts);
  private readonly head = inject(HeadTiming);
  private readonly scroll = inject(ScrollPlaces);
  private readonly app = useApp();
  private readonly report = useFailureReport();

  private shown: ShownPage | undefined;
  private next: ShownPage | undefined;
  private route: ActivatedRoute | undefined;

  constructor() {
    // An address that differs in its query alone keeps the page: it is told.
    effect(() => {
      const now = this.router.currentRoute();
      untracked(() => {
        if (this.next || !this.shown || this.shown.route().name !== now.name || !sameParams(this.shown.route(), now)) return;
        this.shown.route.set(now);
        this.router.settle();
        void this.app.callHook('page:loading:end');
      });
    });
  }

  ngOnInit(): void {
    this.contexts.onChildOutletCreated('primary', this);
    const context = this.contexts.getContext('primary');
    if (context?.route) this.activateWith(context.route, context.injector);
  }

  ngOnDestroy(): void {
    this.contexts.onChildOutletDestroyed('primary');
    this.next?.component.destroy();
    this.next = undefined;
  }

  get isActivated(): boolean {
    return this.route !== undefined;
  }

  get component(): object | null {
    return (this.next ?? this.shown)?.component.instance ?? null;
  }

  get activatedRoute(): ActivatedRoute {
    return this.route!;
  }

  get activatedRouteData(): Data {
    return this.route?.snapshot.data ?? {};
  }

  /** The page stays until the next one can take its place. */
  deactivate(): void {
    this.route = undefined;
  }

  detach(): ComponentRef<unknown> {
    throw new Error('Pages are not kept: PageReuse never asks for it');
  }

  attach(): void {
    throw new Error('Pages are not kept: PageReuse never asks for it');
  }

  activateWith(activated: ActivatedRoute, environment = this.environment): void {
    this.route = activated;
    const address = this.router.currentHeading();
    this.router.arrive(address.fullPath);
    const component = activated.snapshot.component as Type<unknown>;
    if (isServer || !this.shown) this.drawInPlace(component, environment);
    else void this.changeTo(component, environment);
  }

  /** The first page: on the server, and in the browser over the server's HTML, which has to be there from the start. */
  private drawInPlace(component: Type<unknown>, environment: EnvironmentInjector): void {
    const route = signal(this.router.currentRoute());
    const injector = this.pageInjector(route);
    this.router.settle();
    try {
      this.shown = { component: untracked(() => this.place.createComponent(component, { environmentInjector: environment, injector })), route };
    }
    catch (error) {
      this.report(error, component, 'setup');
    }
  }

  private async changeTo(component: Type<unknown>, environment: EnvironmentInjector): Promise<void> {
    this.next?.component.destroy();
    const route = signal(this.router.currentRoute());
    const injector = this.pageInjector(route);
    const scope = injector.get(LoadScope);
    scope.hold();
    this.head.pause();
    let page: ShownPage;
    try {
      page = { component: untracked(() => createComponent(component, { environmentInjector: environment, elementInjector: injector })), route };
    }
    catch (error) {
      this.next = undefined;
      this.head.resume();
      this.report(error, component, 'setup');
      return void this.app.callHook('page:loading:end');
    }
    this.next = page;
    this.application.attachView(page.component.hostView);
    await Promise.all([scope.settled(), this.layouts.prepare(route())]);
    if (this.next !== page) return;
    this.next = undefined;

    const { shown } = this;
    this.application.detachView(page.component.hostView);
    shown?.component.destroy();
    this.place.insert(page.component.hostView);
    this.shown = page;
    this.router.settle();
    this.head.resume();
    this.application.tick();
    scope.show();
    await this.app.callHook('page:finish');
    await this.app.callHook('page:loading:end');
    this.scroll.arrive(route());
  }

  private pageInjector(route: WritableSignal<RouteLocation>): Injector {
    return Injector.create({
      parent: this.injector,
      providers: [{ provide: PAGE_ROUTE, useValue: route.asReadonly() }, { provide: LoadScope, useClass: LoadScope }],
    });
  }
}

const sameParams = (a: RouteLocation, b: RouteLocation) =>
  Object.keys({ ...a.params, ...b.params }).every(key => a.params[key] === b.params[key]);
