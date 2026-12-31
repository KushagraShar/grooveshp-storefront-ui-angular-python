import { Component, ViewEncapsulation } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { showGallery } from './harness';

@Component({ selector: 'gallery-item', host: { 'data-host': '' }, template: `<div class="first:font-bold last:italic only:underline"><ng-content /></div>` })
class Item {}

@Component({ selector: 'gallery-band', host: { 'data-host': '' }, template: `<section class="band-ruled py-2"><ng-content /></section>` })
class Band {}

@Component({ selector: 'gallery-nothing', host: { 'data-host': '' }, template: '' })
class Nothing {}

/** How the utility classes read a page whose components have host elements. */
@Component({
  selector: 'gallery-hosts',
  imports: [Band, Item, Nothing, UiButton],
  host: { 'data-host': '' },
  encapsulation: ViewEncapsulation.None,
  template: `
    <main class="max-w-md space-y-6 p-6">
      <div id="spaced" class="divide-y divide-default space-y-4">
        <gallery-nothing /><gallery-item>First: bold</gallery-item><gallery-item>Middle</gallery-item><div>Plain</div><gallery-item>Last: italic</gallery-item><gallery-nothing />
      </div>
      <div id="only"><gallery-nothing /><gallery-item>Only: underlined</gallery-item></div>
      <div id="bands"><gallery-band>One</gallery-band><gallery-nothing /><gallery-band>Two</gallery-band><gallery-band>Three</gallery-band></div>
      <ui-button to="/cart" icon="i-lucide-shopping-cart" label="A button" />
    </main>
  `,
})
class HostsPage {}

showGallery(HostsPage);
