import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, computed, contentChildren, effect, input, output, signal, viewChild,
} from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiAvatar } from '../avatar/avatar';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { hiddenFormField, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/file-upload';
import { isFileAccepted } from './accepted-files';

/** What is chosen: a file, or a list of them for `multiple`. (In a pair, a template that leaves `multiple` out means one file.) */
type Chosen<Multiple extends boolean> = [Multiple] extends [false] ? File : File[];

/**
 * Takes files, by a press or dropped on it. The default slot draws something of the caller's in its place, with `open` to
 * choose files by: `<ng-template uiSlot="default" let-open="open">`. It does not list the files it took: its caller does.
 */
@Component({
  selector: 'ui-file-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiAvatar, UiHiddenInput],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './file-upload.html',
})
export class UiFileUpload<Multiple extends boolean = false> {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly icon = input<string>();
  readonly label = input<string>();
  readonly description = input<string>();
  readonly color = input<string>();
  readonly size = input<string>();
  /** The kinds of file to choose from, as in the attribute: `image/*,.pdf`. Others that are dropped are `reject`ed. */
  readonly accept = input('*', { transform: orDefault('*') });
  readonly multiple = input<Multiple>();
  /** Forgets the files at the next choice, so that the same one can be chosen again. */
  readonly reset = input<boolean>();
  /** Whether a press on it asks for files. */
  readonly interactive = input(true, { transform: orDefault(true) });
  readonly required = input<boolean>();
  readonly disabled = input<boolean>();
  readonly modelValue = input<Chosen<Multiple> | null>();
  readonly modelValueChange = output<Chosen<Multiple>>();
  /** Files that were dropped and are not of a kind in `accept`. */
  readonly reject = output<readonly File[]>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the file input, but for `data-slot`. */
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly icons = useAppConfig().ui.icons;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  private readonly control = viewChild<ElementRef<HTMLInputElement>>('control');
  private readonly model = controlValue<File | readonly File[] | null | undefined>(this.modelValue, this.modelValueChange, () => undefined);

  protected readonly canPress = computed(() => this.interactive() && !this.field.disabled());
  protected readonly isDragging = signal(false);
  /** How many of the elements in it the dragged files are over: each says so for itself. */
  private dragDepth = 0;

  protected readonly controlAttrs = computed(() => {
    const { 'data-slot': _onRoot, ...attrs } = this.rootAttrs() ?? {};
    return { ...attrs, ...this.field.ariaAttrs() };
  });
  protected readonly styles = componentTheme('fileUpload', theme, () => ({
    dropzone: true,
    interactive: this.interactive(),
    color: this.field.color(),
    size: this.field.size(),
    variant: 'area',
    layout: 'grid',
    position: this.multiple() ? 'inside' : 'outside',
    multiple: this.multiple() ?? false,
    highlight: this.field.highlight(),
    disabled: this.field.disabled(),
  }));

  constructor() {
    // A model that was emptied empties the input too, or it would not say when the same file is chosen again.
    effect(() => {
      const value = this.model();
      const control = this.control()?.nativeElement;
      if (control && (Array.isArray(value) ? !value.length : !value)) control.value = '';
    });
  }

  /** Asks the visitor for files. */
  readonly open = (): void => {
    const control = this.control()?.nativeElement;
    if (!control) return;
    if (this.reset()) control.value = '';
    control.click();
  };

  protected press(): void {
    if (this.canPress()) this.open();
  }

  protected take(event: Event): void {
    this.add([...(event.target as HTMLInputElement).files ?? []]);
  }

  /** Files only: a text can still be dragged over it. */
  protected onDrag(event: DragEvent, depth: 1 | 0 | -1): void {
    const { dataTransfer } = event;
    if (!dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    dataTransfer.dropEffect = 'copy';
    this.dragDepth += depth;
    this.isDragging.set(this.dragDepth > 0);
  }

  protected onDrop(event: DragEvent): void {
    const files = [...event.dataTransfer?.files ?? []];
    this.dragDepth = 0;
    this.isDragging.set(false);
    if (!files.length) return;
    event.preventDefault();
    const accepted = files.filter(file => isFileAccepted(file, this.accept()));
    if (accepted.length < files.length && !this.field.disabled()) this.reject.emit(files.filter(file => !accepted.includes(file)));
    this.add(accepted);
  }

  private add(files: readonly File[]): void {
    if (!files.length || this.field.disabled()) return;
    const held = this.model();
    this.model.set(this.multiple() ? [...(Array.isArray(held) ? held : []), ...files] : files[0]);
    this.field.emitFormChange();
    this.field.emitFormInput();
  }
}
