import { Component, computed, signal, viewChild } from '@angular/core';
import { UiAccordion } from '../../app/ui/accordion/accordion';
import { UiCarousel } from '../../app/ui/carousel/carousel';
import { UiSlot } from '../../app/ui/core/slot';
import { UiMarquee } from '../../app/ui/marquee/marquee';
import { UiPagination } from '../../app/ui/pagination/pagination';
import { UiStepper } from '../../app/ui/stepper/stepper';
import { UiTabs } from '../../app/ui/tabs/tabs';
import { UiTree } from '../../app/ui/tree/tree';
import type { TreeItem } from '../../app/ui/tree/tree-item';
import { showGallery } from './harness';

/** What opens, turns and scrolls. What each component said last is written under `#said`. */
@Component({
  selector: 'gallery-display-moving',
  imports: [UiAccordion, UiCarousel, UiMarquee, UiPagination, UiSlot, UiStepper, UiTabs, UiTree],
  host: { 'data-host': '' },
  template: `
    <main class="mx-auto flex max-w-3xl flex-col gap-10 p-6">
      <button id="before">Before</button>
      <ui-tabs id="tabs" [rootAttrs]="{ id: 'tabs' }" [items]="tabs" (modelValueChange)="say('tab ' + $event)">
        <ng-template uiSlot="own">Own slot</ng-template>
      </ui-tabs>
      <ui-tabs
        [rootAttrs]="{ id: 'tabs-link' }" [items]="tabs" variant="link" orientation="vertical" activationMode="manual" [unmountOnHide]="false" defaultValue="two" />
      <ui-accordion [rootAttrs]="{ id: 'accordion' }" [items]="questions" (modelValueChange)="say('accordion ' + $event)">
        <ng-template uiSlot="own-body"><a href="#inside">A link inside</a></ng-template>
      </ui-accordion>
      <ui-accordion [rootAttrs]="{ id: 'accordion-multiple' }" [items]="questions" type="multiple" [defaultValue]="['0']" [unmountOnHide]="false" />
      <div class="px-12">
        <ui-carousel
          #carousel
          [arrows]="true"
          [dots]="true"
          [rootAttrs]="{ id: 'carousel', 'aria-label': 'Pictures' }"
          [items]="slides()"
          [ui]="{ item: 'basis-1/3' }"
          (selected)="say('slide ' + $event)"
        >
          <ng-template uiSlot="default" let-item="item" let-index="index">
            <div class="rounded-md bg-elevated p-10 text-center">{{ item }} at {{ index }}</div>
          </ng-template>
        </ui-carousel>
        <button id="more" (click)="slideCount.set(9)">More slides</button>
        <button id="jump" (click)="carousel.emblaApi()?.scrollTo(3)">Jump</button>
      </div>
      <ui-carousel [rootAttrs]="{ id: 'fading' }" [fade]="true" [loop]="true" [autoplay]="{ delay: 400 }" [items]="['One', 'Two']">
        <ng-template uiSlot="default" let-item="item"><div class="bg-inverted p-6 text-center text-inverted">{{ item }}</div></ng-template>
      </ui-carousel>
      <ui-pagination [rootAttrs]="{ id: 'pagination' }" [total]="100" [showEdges]="true" [siblingCount]="1" (pageChange)="say('page ' + $event)" />
      <ui-stepper #stepper [rootAttrs]="{ id: 'stepper' }" [items]="steps" (modelValueChange)="say('step ' + $event)" />
      <button id="next-step" (click)="stepper.next()">Next step ({{ stepper.hasNext() }})</button>
      <ui-stepper [rootAttrs]="{ id: 'stepper-column' }" [items]="steps" orientation="vertical" size="sm" color="secondary" [linear]="false" [defaultValue]="1" />
      <ui-tree [rootAttrs]="{ id: 'tree', 'aria-label': 'Categories' }" [items]="tree" (modelValueChange)="say('tree ' + $event?.label)" />
      <ui-tree [rootAttrs]="{ id: 'tree-flat' }" [items]="tree" [nested]="false" size="sm" [getKey]="keyOf">
        <ng-template uiSlot="item-trailing" let-level="level">level {{ level }}</ng-template>
      </ui-tree>
      <ui-marquee [rootAttrs]="{ id: 'marquee' }" [pauseOnHover]="true" [repeat]="3">
        <ng-template uiSlot="default" let-index="index"><span class="text-xl" [attr.aria-hidden]="index > 0 || null">Moving {{ index }}</span></ng-template>
      </ui-marquee>
      <output id="said">{{ said() }}</output>
    </main>
  `,
})
class DisplayMovingPage {
  protected readonly said = signal('');
  protected readonly say = (words: string) => this.said.set(words);
  protected readonly carousel = viewChild<UiCarousel>('carousel');

  protected readonly tabs = [
    { label: 'First', content: 'First panel', icon: 'i-lucide-house' },
    { label: 'Second', content: 'Second panel', value: 'two', badge: 3 },
    { label: 'Off', content: 'Never', disabled: true },
    { label: 'Fourth', slot: 'own' },
  ];

  protected readonly questions = [
    { label: 'What is it?', content: 'A question and its answer. '.repeat(8) },
    { label: 'With a slot', slot: 'own' },
    { label: 'Closed for good', content: 'Never', disabled: true },
    { label: 'Last', content: 'The end.', icon: 'i-lucide-flag' },
  ];

  protected readonly slideCount = signal(5);
  protected readonly slides = computed(() => Array.from({ length: this.slideCount() }, (_, index) => `Slide ${index + 1}`));

  protected readonly steps = [
    { title: 'Address', description: 'Where to', icon: 'i-lucide-truck', content: 'The address' },
    { title: 'Payment', description: 'How', content: 'The payment' },
    { title: 'Done', content: 'Thank you' },
  ];

  protected readonly tree: TreeItem[] = [
    { label: 'Shoes', children: [{ label: 'Trainers' }, { label: 'Boots', children: [{ label: 'Winter' }] }] },
    { label: 'Shirts', icon: 'i-lucide-shirt' },
    { label: 'Hats', disabled: true },
    { label: 'Bags', defaultExpanded: true, children: [{ label: 'Travel', onSelect: event => event.preventDefault() }] },
  ];
  protected readonly keyOf = (item: TreeItem) => `key-${item.label}`;
}

showGallery(DisplayMovingPage);
