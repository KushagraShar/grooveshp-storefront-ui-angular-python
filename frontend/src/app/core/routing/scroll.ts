import { Injectable, inject } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { isClient } from '../platform';
import type { RouteLocation } from './route-location';
import { AppRouter } from './router';

type Place = [left: number, top: number];

function goToElement(hash: string, behavior: ScrollBehavior): void {
  const element = document.getElementById(hash.slice(1));
  element?.scrollIntoView({ behavior, block: 'start' });
}

/** Where a page is scrolled to: its top, the heading its address names, or where the visitor left it. */
@Injectable({ providedIn: 'root' })
export class ScrollPlaces {
  /** How far each entry of the browser's history was scrolled when the visitor left it. */
  private readonly left = new Map<number, Place>();
  private entry = 0;
  private returnTo: Place | undefined;

  constructor() {
    if (!isClient) return;
    const router = inject(Router);
    const pages = inject(AppRouter);
    let first = true;
    router.events.subscribe((event) => {
      if (!(event instanceof NavigationStart)) return;
      // The browser's own way of going back would scroll the page that is still on screen.
      if (!first) window.history.scrollRestoration = 'manual';
      first = false;
      this.left.set(this.entry, [window.scrollX, window.scrollY]);
      const back = event.restoredState?.navigationId;
      this.returnTo = back === undefined ? undefined : this.left.get(back);
      this.entry = event.id;
    });
    pages.afterEach((to, from, failure) => {
      if (failure || to.path !== from.path) return;
      if (to.hash) goToElement(to.hash, 'auto');
      else if (from.hash) this.goTo(this.returnTo ?? [0, 0]);
    });
  }

  /** Another page is on screen. */
  arrive({ hash }: RouteLocation): void {
    requestAnimationFrame(() => {
      if (this.returnTo) this.goTo(this.returnTo);
      else if (hash) goToElement(hash, 'auto');
      else this.goTo([0, 0]);
    });
  }

  private goTo([left, top]: Place): void {
    window.scrollTo({ left, top, behavior: 'instant' });
  }
}
