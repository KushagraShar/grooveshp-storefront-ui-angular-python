import { Component, input } from '@angular/core';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

@Component({
  selector: 'app-page-title',
  host: { 'data-host': '' },
  templateUrl: './title.html',
})
export class PageTitle {
  readonly text = input<string, string | undefined>('', { transform: orDefault<string>('') });
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
}
