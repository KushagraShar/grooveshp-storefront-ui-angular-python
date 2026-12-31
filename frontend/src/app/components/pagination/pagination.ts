import { booleanAttribute, Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { PaginationCursor } from './cursor';
import type { CursorKey, CursorLinks } from './cursor';
import { PaginationPageNumber } from './page-number';

/** The pages of a list as numbers, or, for a list read by a cursor, as a button or a scroll that loads more. */
@Component({
  selector: 'app-pagination',
  imports: [PaginationCursor, PaginationPageNumber],
  host: { 'data-host': '' },
  template: `
    @if (paginationType() === PaginationTypeEnum.CURSOR) {
      @if (cursorKey(); as key) {
        <app-pagination-cursor
          [cursorKey]="key"
          [links]="links()"
          [loading]="loading()"
          [strategy]="strategy()"
          [totalPages]="totalPages()"
          [rootClass]="rootClass()"
          [rootAttrs]="rootAttrs()"
        />
      }
    } @else {
      <app-pagination-page-number
        [count]="count()"
        [pageSize]="pageSize()"
        [page]="page()"
        [loading]="loading()"
        [rootClass]="rootClass()"
        [rootAttrs]="rootAttrs()"
      />
    }
  `,
})
export class Pagination {
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.PAGE_NUMBER, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.PAGE_NUMBER),
  });
  readonly loading = input(false, { transform: booleanAttribute });

  readonly count = input<number>();
  readonly page = input<number>();
  readonly pageSize = input<number>();
  readonly totalPages = input<number>();

  /** Under which name the place in the list is kept. A list read by a cursor needs one. */
  readonly cursorKey = input<CursorKey>();
  readonly links = input<CursorLinks>();
  readonly strategy = input<'button' | 'scroll'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly PaginationTypeEnum = PaginationTypeEnum;
}
