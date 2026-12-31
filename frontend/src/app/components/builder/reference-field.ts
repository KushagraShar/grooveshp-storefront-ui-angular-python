import { booleanAttribute, Component, computed, input, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useEventListener } from '@core/browser';
import { nextRender, setup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiFileUpload } from '@ui/file-upload/file-upload';
import { UiIcon } from '@ui/icon/icon';
import { BUILDER_REFERENCE_CAPS } from '@shared/constants/builder-assistant';
import { BUILDER_REFERENCE_ACCEPT, useBuilderReference } from '@app/composables/use-builder-reference';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reference-field.i18n';

/**
 * A design for the assistant to plan a page from, as both places that take
 * one draw it (the assistant's panel, "New page"): the files, by button, drop
 * or paste, with what will not be sent said before anything is; whose texts
 * they are; and where they go. It draws nothing of a file, only its name.
 */
@Component({
  selector: 'app-builder-reference-field',
  imports: [UiAlert, UiButton, UiCheckbox, UiFileUpload, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './reference-field.html',
})
export class BuilderReferenceField {
  readonly reference = input.required<ReturnType<typeof useBuilderReference>>();
  readonly disabled = input(false, { transform: booleanAttribute });

  protected readonly BUILDER_REFERENCE_ACCEPT = BUILDER_REFERENCE_ACCEPT;

  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('rootRef');
  private readonly root = computed(() => this.rootRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const { t, n } = useStoreI18n('components/Builder/ReferenceField', MESSAGES);
    const { items, problems, busy, textsAreMine } = this.reference();
    const off = computed(() => this.disabled() || busy());
    const add = (files: readonly unknown[] | null | undefined): void => {
      void this.reference().add((files ?? []).filter((file) => file instanceof File));
    };
    /** Whether the person can get to this field: not under an open dialog (`aria-hidden`), nor in the pane a phone hides and draws again in its drawer. */
    const reachable = () => Boolean(this.root()?.checkVisibility() && !this.root()!.closest('[aria-hidden="true"]'));
    // Wherever on the page it is pasted; in a text field only when the clipboard holds no text of its own.
    useEventListener('paste', (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (off() || files.length === 0 || !reachable()) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, [contenteditable]') &&
        event.clipboardData?.getData('text/plain')
      )
        return;
      event.preventDefault();
      add(files);
    });
    /** Takes a file out, the keyboard going to the next one, or to where files are added. */
    const remove = async (id: string): Promise<void> => {
      const next = items()[items().findIndex((item) => item.id === id) + 1];
      this.reference().remove(id);
      await nextRender();
      this.root()
        ?.querySelector<HTMLElement>(next ? `[data-file="${next.id}"] button` : '[role="button"]')
        ?.focus();
    };
    const percent = (share: number) => n(share, { style: 'percent' });
    /** At most 99%, so that a sliver left out never reads as all of it sent. */
    const sent = (shown: number) => Math.min(Math.floor(shown * 100), 99) / 100;
    /** What each problem's sentence names. */
    const LIMITS = {
      images: BUILDER_REFERENCE_CAPS.images,
      kilobytes: BUILDER_REFERENCE_CAPS.htmlBytes / 1024,
    };
    return { t, items, problems, textsAreMine, off, add, remove, percent, sent, LIMITS };
  });
}
