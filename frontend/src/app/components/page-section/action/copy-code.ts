import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useToast } from '@ui/toast/use-toast';
import { useCopy } from '@app/composables/use-copy';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CodeButtonAction } from '@app/utils/button-action';
import { MESSAGES } from './copy-code.i18n';

/**
 * A section's button that copies the code of one of the store's offers. The
 * code is on the button, to read, and the toast says it was copied, which
 * assistive technology reads out; where the browser refuses, the toast says so
 * and gives the code (`useCopy`). It draws nothing itself
 * (`PageSection/Button`).
 */
@Component({
  selector: 'app-page-section-action-copy-code',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <ng-template #content>
      <ng-content />
    </ng-template>
    <ng-container
      [ngTemplateOutlet]="defaultSlot()"
      [ngTemplateOutletContext]="{
        label: label() || i18n.t('label'),
        code: action().code,
        control: { onClick: copyCode },
      }"
    />
  `,
})
export class PageSectionActionCopyCode {
  readonly action = input.required<CodeButtonAction>();

  /** The merchant's words, or none. */
  readonly label = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);
  protected readonly i18n = useStoreI18n('components/PageSection/Action/CopyCode', MESSAGES);
  private readonly toast = useToast();
  private readonly copy = useCopy();

  protected readonly copyCode = async () => {
    const { code } = this.action();
    if (!(await this.copy.copy(code, { reveal: true }))) return;
    this.toast.add({
      title: this.i18n.t('copied'),
      description: code,
      color: 'success',
      icon: 'i-lucide-circle-check',
    });
  };
}
