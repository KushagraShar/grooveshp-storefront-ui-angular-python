import { Component, computed, input } from '@angular/core';
import { useState } from '@core/app-context';
import { useId } from '@core/id';
import { UiButton } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './read-more.i18n';

@Component({
  selector: 'app-webside-read-more',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './read-more.html',
})
export class WebsideReadMore {
  readonly text = input.required<string>();
  readonly maxChars = input<number, number | undefined>(100, { transform: orDefault<number>(100) });

  protected readonly i18n = useStoreI18n('components/variants/webside/ReadMore', MESSAGES);
  private readonly uuid = useId();
  protected readonly showFullText = useState<boolean>(`${this.uuid}-read-more`, () => false);

  protected readonly toggleFullText = () => {
    this.showFullText.set(!this.showFullText());
  };

  protected readonly trimmedText = computed(() => {
    return this.text() && this.text().length > this.maxChars()
      ? this.text().substring(0, this.maxChars()) + '...'
      : this.text();
  });
}
