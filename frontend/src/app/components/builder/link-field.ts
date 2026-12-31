import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { UiInput } from '@ui/input/input';
import { UiSelect } from '@ui/select/select';
import { LINK_REF_KINDS, LINK_ROUTES } from '@shared/constants/builder';
import type { BuilderLink, BuilderRecordRef } from '@shared/types/builder';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { builderRecordRefOf, isBuilderLinkRef } from '@app/utils/builder-record-picker';
import { MESSAGES } from './link-field.i18n';
import { BuilderRecordPicker } from './record-picker';

type Mode = 'none' | 'route' | 'href' | 'ref';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

@Component({
  selector: 'app-builder-link-field',
  imports: [BuilderRecordPicker, UiInput, UiSelect],
  host: { 'data-host': '' },
  templateUrl: './link-field.html',
})
export class BuilderLinkField {
  /** The link setting's name, for the controls' accessible names. */
  readonly label = input.required<string>();

  readonly value = input.required<unknown>();

  /** A link the setting cannot be left without: "no link" is not offered. */
  readonly required = input.required<boolean>();

  readonly disabled = input.required<boolean>();

  /** The new link (`{ href }`, `{ route }`, `{ ref }`), or `undefined` for none. */
  readonly update = output<BuilderLink | undefined>();

  protected readonly LINK_REF_KINDS = LINK_REF_KINDS;

  protected readonly i18n = useStoreI18n('components/Builder/LinkField', MESSAGES);
  private readonly builderLabels = useBuilderLabels();
  private readonly stored = computed(() => {
    const value = this.value();
    return isRecord(value) ? value : undefined;
  });

  /** What the stored link points at, read off its shape. */
  private readonly storedMode = computed<Mode>(() => {
    const link = this.stored();
    if (!link) return 'none';
    if ('route' in link) return 'route';
    if ('href' in link) return 'href';
    return 'ref' in link ? 'ref' : 'none';
  });

  /** The record a link names, chosen with the record picker. */
  protected readonly recordLink = computed(() => {
    const stored = this.stored()?.['ref'];
    const ref = isRecord(stored) ? stored : undefined;
    const kind = LINK_REF_KINDS.find((known) => known === ref?.['kind']);
    const id = ref?.['id'];
    return kind && (typeof id === 'number' || typeof id === 'string') ? builderRecordRefOf(kind, id) : undefined;
  });

  protected readonly modeItems = computed(() => [
    ...(this.required() ? [] : [{ label: this.i18n.t('mode.none'), value: 'none' }]),
    { label: this.i18n.t('mode.route'), value: 'route' },
    { label: this.i18n.t('mode.href'), value: 'href' },
    { label: this.i18n.t('mode.ref'), value: 'ref' },
  ]);

  protected readonly routeItems = computed(() =>
    LINK_ROUTES.map((route) => ({ label: this.builderLabels.routeLabel(route), value: route })),
  );

  /**
   * The kind of link being written. An external address is chosen before one
   * is typed, and a record before one is picked: until then it is no link, so
   * only a whole address or a record is saved.
   */
  protected readonly mode = linkedSignal<Mode, Mode>({
    source: this.storedMode,
    computation: (next, last) => (next === 'none' && (last?.value === 'href' || last?.value === 'ref') ? last.value : next),
  });

  protected readonly route = computed(() => LINK_ROUTES.find((known) => this.stored()?.['route'] === known));
  protected readonly href = computed(() => {
    const href = this.stored()?.['href'];
    return typeof href === 'string' ? href : '';
  });

  protected setMode(next: unknown): void {
    if (next === this.mode()) return;
    if (next === 'route') {
      this.mode.set('route');
      this.update.emit({ route: LINK_ROUTES[0] });
    } else if (next === 'href' || next === 'ref') {
      this.mode.set(next);
      this.update.emit(undefined);
    } else if (next === 'none') {
      this.mode.set('none');
      this.update.emit(undefined);
    }
  }

  protected setHref(next: string): void {
    const value = next.trim();
    this.update.emit(value ? { href: value } : undefined);
  }

  /** The record picked, as a link: the picker is asked for the kinds a link may point at only. */
  protected setRecord(next: BuilderRecordRef | undefined): void {
    this.update.emit(next && isBuilderLinkRef(next) ? { ref: next } : undefined);
  }

  protected setRoute(next: unknown): void {
    const value = LINK_ROUTES.find((route) => route === next);
    if (value) this.update.emit({ route: value });
  }
}
