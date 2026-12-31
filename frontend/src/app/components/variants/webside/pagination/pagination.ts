import { booleanAttribute, Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import type { CursorKey, CursorLinks } from '@app/components/pagination/cursor';
import { WebsidePaginationCursor } from './cursor';
import { WebsidePaginationPageNumber } from './page-number';

@Component({
  selector: 'app-webside-pagination',
  imports: [WebsidePaginationCursor, WebsidePaginationPageNumber],
  host: { 'data-host': '' },
  template: `
    @if (paginationType() === PaginationTypeEnum.CURSOR) {
      <app-webside-pagination-cursor
        [cursorKey]="cursorKey()!"
        [links]="links()"
        [loading]="loading()"
        [strategy]="strategy()"
        [totalPages]="totalPages()"
        [rootClass]="rootClass()"
        [rootAttrs]="rootAttrs()"
      />
    } @else {
      <app-webside-pagination-page-number
        [count]="count()"
        [page]="page()"
        [pageSize]="pageSize()"
        [loading]="loading()"
        [rootClass]="rootClass()"
        [rootAttrs]="rootAttrs()"
      />
    }
  `,
})
export class WebsidePagination {
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.PAGE_NUMBER, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.PAGE_NUMBER),
  });
  readonly loading = input(false, { transform: booleanAttribute });
  /** The answer's own count, links and pages. */
  readonly count = input<number>();
  readonly links = input.required<CursorLinks | undefined>();
  readonly page = input<number>();
  readonly pageSize = input<number>();
  readonly totalPages = input<number>();
  /** Where a list read by its cursor keeps its place. Such a list names it. */
  readonly cursorKey = input<CursorKey>();
  readonly strategy = input<'button' | 'scroll'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly PaginationTypeEnum = PaginationTypeEnum;
}
