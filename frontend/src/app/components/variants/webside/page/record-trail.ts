import { Component, computed, input } from '@angular/core';
import { useI18n, useLocalePath } from '@core/i18n';
import { useRoute } from '@core/routing/router';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiSlot } from '@ui/core/slot';
import type { BreadcrumbTrailItem } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { pathLocation } from '@app/utils/route';

@Component({
  selector: 'app-webside-page-record-trail',
  imports: [PageTrail, UiBreadcrumb, UiSlot],
  host: { 'data-host': '' },
  template: `
    <app-page-trail rootClass="mx-auto mt-2 max-w-7xl sm:px-6 md:mt-4 lg:px-8">
      <ng-template uiSlot="default">
        <ui-breadcrumb
          [items]="items()"
          [ui]="{ item: 'text-primary-950 dark:text-primary-50', root: 'text-xs md:text-base' }"
          rootClass="mb-5"
        />
      </ng-template>
    </app-page-trail>
  `,
})
export class WebsidePageRecordTrail {
  readonly trail = input.required<BreadcrumbTrailItem[]>();

  private readonly i18n = useI18n();
  private readonly localePath = useLocalePath();
  private readonly route = useRoute();

  protected readonly items = computed(() => [
    {
      to: this.localePath('index'),
      label: this.i18n.t('breadcrumb.items.index.label'),
      icon: this.i18n.t('breadcrumb.items.index.icon'),
    },
    ...this.trail().map(({ label, to }) => ({ label, to: to ? this.localePath(pathLocation(to)) : this.route.path })),
  ]);
}
