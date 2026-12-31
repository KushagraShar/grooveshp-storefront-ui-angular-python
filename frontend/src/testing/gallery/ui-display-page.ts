import { Component } from '@angular/core';
import { UiBlogPost } from '../../app/ui/blog-post/blog-post';
import { UiBlogPosts } from '../../app/ui/blog-posts/blog-posts';
import { UiButton } from '../../app/ui/button/button';
import { UiContentToc } from '../../app/ui/content-toc/content-toc';
import { UiSlot } from '../../app/ui/core/slot';
import { UiFooter } from '../../app/ui/footer/footer';
import { UiFooterColumns } from '../../app/ui/footer-columns/footer-columns';
import { UiPageCard } from '../../app/ui/page-card/page-card';
import { UiPageColumns } from '../../app/ui/page-columns/page-columns';
import { UiPageFeature } from '../../app/ui/page-feature/page-feature';
import { UiPageGrid } from '../../app/ui/page-grid/page-grid';
import { UiPageHeader } from '../../app/ui/page-header/page-header';
import { UiPageList } from '../../app/ui/page-list/page-list';
import { UiPageLogos } from '../../app/ui/page-logos/page-logos';
import { UiPageSection } from '../../app/ui/page-section/page-section';
import { UiPricingPlan } from '../../app/ui/pricing-plan/pricing-plan';
import { UiPricingPlans } from '../../app/ui/pricing-plans/pricing-plans';
import { UiScrollArea } from '../../app/ui/scroll-area/scroll-area';
import { UiTable } from '../../app/ui/table/table';
import { UiTimeline } from '../../app/ui/timeline/timeline';
import { showGallery } from './harness';

/** The parts a page is put together from. */
@Component({
  selector: 'gallery-display-page',
  imports: [
    UiBlogPost, UiBlogPosts, UiButton, UiContentToc, UiFooter, UiFooterColumns, UiPageCard, UiPageColumns, UiPageFeature, UiPageGrid, UiPageHeader, UiPageList,
    UiPageLogos, UiPageSection, UiPricingPlan, UiPricingPlans, UiScrollArea, UiSlot, UiTable, UiTimeline,
  ],
  host: { 'data-host': '' },
  template: `
    <main class="mx-auto flex max-w-5xl flex-col gap-10 p-6">
      <ui-page-header headline="Help" title="Returns" description="How to send something back" [links]="[{ label: 'Contact', to: '/contact' }]" />
      <ui-page-grid>
        <ui-page-card title="Card" description="With a link" icon="i-lucide-star" to="/products" [rootAttrs]="{ id: 'card-link' }" />
        <ui-page-card title="Soft" description="No link" variant="soft" [highlight]="true" highlightColor="error"><ng-template uiSlot="footer">Foot</ng-template></ui-page-card>
        <ui-page-card variant="subtle" orientation="horizontal" title="Across"><p>Beside</p></ui-page-card>
      </ui-page-grid>
      <ui-page-section title="A section" headline="New" description="What it is about" icon="i-lucide-zap" orientation="horizontal" [ui]="{ container: 'lg:py-8' }">
        <ul>
          <ui-page-feature as="li" icon="i-lucide-truck" title="Fast" description="Next day" to="/shipping" />
          <ui-page-feature as="li" icon="i-lucide-shield" title="Safe" orientation="vertical" />
        </ul>
      </ui-page-section>
      <ui-page-columns><ui-page-card title="One" /><ui-page-card title="Two" description="Taller than the others, by a line or by two." /><ui-page-card title="Three" /></ui-page-columns>
      <ui-page-list [divide]="true" [rootAttrs]="{ id: 'list' }"><ui-page-card variant="ghost" title="Item one" /><ui-page-card variant="ghost" title="Item two" /></ui-page-list>
      <ui-page-logos title="Trusted by" [marquee]="true"><ng-template uiSlot="default"><span>Logo A</span><span>Logo B</span></ng-template></ui-page-logos>
      <ui-pricing-plans [rootAttrs]="{ id: 'plans' }">
        @for (plan of ['Free', 'Pro']; track plan) {
          <ui-pricing-plan
            [title]="plan" description="A plan" badge="New" price="€9" billingPeriod="per month" billingCycle="yearly" [features]="['One thing', 'Another']" tagline="Pay once"
            terms="No refunds" [highlight]="plan === 'Pro'"
          >
            <ng-template uiSlot="button"><ui-button label="Take it" [block]="true" size="lg" /></ng-template>
          </ui-pricing-plan>
        }
      </ui-pricing-plans>
      <ui-blog-posts>
        @for (title of ['A post', 'Another post']; track title) {
          <ui-blog-post [title]="title" description="About it" date="2026-03-05T10:00:00Z" to="/blog">
            <ng-template uiSlot="header" let-ui="ui"><div class="size-full bg-accented"></div></ng-template>
          </ui-blog-post>
        }
      </ui-blog-posts>
      <ui-table [data]="orders" [columns]="columns" caption="Orders">
        <ng-template uiSlot="total-cell" let-row="row"><strong>{{ row.original.total }} €</strong></ng-template>
      </ui-table>
      <ui-table [data]="[]" [columns]="columns" [loading]="true" />
      <div class="grid gap-6 sm:grid-cols-2">
        <ui-timeline [items]="events" modelValue="sent" />
        <ui-timeline [items]="events" [defaultValue]="0" color="secondary" size="xs" orientation="horizontal" />
      </div>
      <ui-scroll-area rootClass="max-h-24 border border-default" [rootAttrs]="{ id: 'scroll' }">
        @for (line of lines; track line) { <p>Line {{ line }}</p> }
      </ui-scroll-area>
      <div class="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <ui-content-toc [links]="headings" [highlight]="true" color="neutral" highlightColor="secondary" [rootAttrs]="{ id: 'toc' }" />
        <article>
          @for (heading of ['intro', 'middle', 'detail', 'end']; track heading) { <h2 [id]="heading" class="mt-4 text-xl">{{ heading }}</h2><p class="h-[60vh]">Text</p> }
        </article>
      </div>
    </main>
    <ui-footer>
      <ng-template uiSlot="top">
        <ui-footer-columns [as]="{ label: 'h2' }" [columns]="footer"><ng-template uiSlot="right">Newsletter</ng-template></ui-footer-columns>
      </ng-template>
      <ng-template uiSlot="left">© Store</ng-template>
      <ng-template uiSlot="right">Cards</ng-template>
      Middle
    </ui-footer>
  `,
})
class DisplayPagePage {
  protected readonly orders = [{ id: 1, total: 12, customer: { name: 'Anna' } }, { id: 2, total: 30, customer: { name: '' } }];
  protected readonly columns = [
    { accessorKey: 'id', header: 'No' },
    { accessorKey: 'customer.name', header: 'Name' },
    { accessorKey: 'total', header: 'Total', meta: { class: { th: 'text-end', td: 'text-end' } } },
  ];

  protected readonly events = [
    { title: 'Ordered', date: 'Monday', description: 'We have it', icon: 'i-lucide-shopping-cart', value: 'ordered' },
    { title: 'Sent', date: 'Tuesday', icon: 'i-lucide-truck', value: 'sent' },
    { title: 'Delivered', icon: 'i-lucide-check', value: 'delivered' },
  ];

  protected readonly lines = Array.from({ length: 20 }, (_, index) => index + 1);
  protected readonly headings = [
    { id: 'intro', depth: 2, text: 'Intro' },
    { id: 'middle', depth: 2, text: 'Middle', children: [{ id: 'detail', depth: 3, text: 'Detail' }] },
    { id: 'end', depth: 2, text: 'End' },
  ];
  protected readonly footer = [
    { label: 'Shop', children: [{ label: 'Shoes', to: '/products' }, { label: 'Status page', to: 'https://example.com', target: '_blank' }] },
    { label: 'Help', children: [{ label: 'Returns', to: '/returns' }, { label: 'Cookies', onClick: () => document.title = 'cookies' }] },
  ];
}

showGallery(DisplayPagePage);
