import { NgTemplateOutlet } from '@angular/common';
import { Component, Injector, computed, contentChildren, inject, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useToast } from '@ui/toast/use-toast';
import { PageSectionWindow } from '@app/components/page-section/window';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { provideFormSource } from '@app/composables/use-form-source';
import { usePageWindows } from '@app/composables/use-page-windows';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWindowOpening } from '@app/composables/use-window-opening';
import type { WindowButtonAction } from '@app/utils/button-action';
import { showOrUpdateToast } from '@app/utils/toast';
import { MESSAGES } from './open-window.i18n';

/** The button of a window that is not there: it does nothing. */
const LOST_CONTROL = { onClick: async () => {}, icon: 'i-lucide-triangle-alert' };

/**
 * A button that opens a window of the page (`modal`, `slideover`), wherever on
 * it either stands: its own button and any other the merchant points at it.
 * The window itself is drawn here, over the page, once it is first asked for:
 * a page carries no more of it than what the merchant wrote. One that has
 * nothing to show is not opened, so its button is not there either; on the
 * editor's preview it says why.
 */
@Component({
  selector: 'app-page-section-action-open-window',
  imports: [NgTemplateOutlet, PageSectionWindow],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './open-window.html',
})
export class PageSectionActionOpenWindow {
  readonly action = input.required<WindowButtonAction>();

  /** The merchant's words, or none: then the title of the window. */
  readonly label = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly Boolean = Boolean;
  protected readonly LOST_CONTROL = LOST_CONTROL;
  /** The button drawn here stands inside this component, so it finds what is provided here. */
  protected readonly injector = inject(Injector);

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/PageSection/Action/OpenWindow', MESSAGES);
    const toast = useToast();
    const { windowOf, sourceOf } = usePageWindows();
    const onCanvas = useBuilderSurface() === 'canvas';
    const target = computed(() => (this.action().window === undefined ? undefined : windowOf(this.action().window!)));
    provideFormSource(() => (this.action().window === undefined ? undefined : sourceOf(this.action().window!)));
    const title = computed(() => target()?.part.title as string | undefined);
    const { opened, asked, loading, opener, ask } = useWindowOpening(
      () => target()?.type,
      () => {
        showOrUpdateToast(toast, 'window:failed', {
          title: t('failed.title'),
          description: t('failed.description'),
          color: 'error',
          icon: 'i-lucide-circle-alert',
        });
      },
    );
    return { t, onCanvas, target, title, opened, asked, loading, opener, ask };
  });
}
