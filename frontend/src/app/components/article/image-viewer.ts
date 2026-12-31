import { Component, input } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiModal } from '@ui/modal/modal';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './image-viewer.i18n';

@Component({
  selector: 'app-article-image-viewer',
  imports: [UiButton, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './image-viewer.html',
})
export class ArticleImageViewer {
  readonly src = input.required<string>();
  readonly alt = input.required<string>();

  protected readonly i18n = useStoreI18n('components/Article/ImageViewer', MESSAGES);
}
