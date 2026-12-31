import { Component, computed, input, output, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { nextRender } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { trustedHtml } from '@core/trusted-html';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiEmpty } from '@ui/empty/empty';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiModal } from '@ui/modal/modal';
import { UiTooltip } from '@ui/tooltip/tooltip';
import { BUILDER_USUAL_ICONS, useBuilderLabels } from '@app/composables/use-builder-labels';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { loadBuilderIcons, searchBuilderIcons } from '@app/utils/builder-icons';
import type { BuilderIconChoice } from '@app/utils/builder-icons';
import { gridCellFor } from '@app/utils/grid-focus';
import { MESSAGES } from './icon-picker.i18n';

/** How many icons are drawn at first, and how many more each time the end of the list comes near. */
const STEP = 180;

/** How near the end is, in pixels. */
const NEAR_END = 600;

@Component({
  selector: 'app-builder-icon-picker',
  imports: [UiButton, UiEmpty, UiIcon, UiInput, UiModal, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './icon-picker.html',
})
export class BuilderIconPicker {
  /** The icon chosen, as a setting stores it, or none. */
  readonly value = input.required<string | undefined>();

  /** The setting's name, for the controls' accessible names. */
  readonly label = input.required<string>();

  /** Whether the icon may be cleared: a setting that may be left empty. */
  readonly clearable = input.required<boolean>();

  readonly disabled = input.required<boolean>();

  /** The icon chosen, or `undefined` once it is cleared. */
  readonly update = output<string | undefined>();

  protected readonly trustedHtml = trustedHtml;

  private readonly listRef = viewChild<ElementRef<HTMLElement>>('listRef');
  private readonly list = computed(() => this.listRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Builder/IconPicker', MESSAGES);
  private readonly builderLabels = useBuilderLabels();
  protected readonly appConfig = useAppConfig();

  // On a phone the picker takes the whole screen, as the library does.
  protected readonly device = useDevice();

  protected readonly open = signal(false);
  protected readonly icons = signal<readonly BuilderIconChoice[] | undefined>(undefined);
  protected readonly failed = signal(false);
  protected readonly query = signal('');
  protected readonly chosen = computed(() =>
    this.value() === undefined ? undefined : this.builderLabels.iconLabel(this.value()!),
  );

  /** The icon of the set that is chosen, also where the setting holds a name it had before. */
  protected readonly picked = computed(
    () => this.icons()?.find(({ icon, older }) => icon === this.value() || older.includes(this.value() ?? ''))?.icon,
  );

  protected readonly found = computed(() => searchBuilderIcons(this.icons() ?? [], this.query()));
  private readonly limit = signal(STEP);
  protected readonly drawn = computed(() =>
    this.found()
      .slice(0, this.limit())
      .map((choice, index) => ({ ...choice, ...this.builderLabels.iconLabel(choice.icon), place: index + 1 })),
  );

  /** The usual ones apart from the rest while nothing is searched for; what a search finds is one list, the best first. */
  protected readonly groups = computed(() =>
    this.query().trim() !== ''
      ? [{ name: 'found' as const, choices: this.drawn() }]
      : [
          { name: 'usual' as const, choices: this.drawn().filter(({ usual }) => usual) },
          { name: 'all' as const, choices: this.drawn().filter(({ usual }) => !usual) },
        ].filter(({ choices }) => choices.length > 0),
  );

  /** The one icon the Tab key stops at: the last one the keyboard was on, else the chosen one, else the first. */
  protected readonly current = signal<string | undefined>(undefined);

  protected readonly stop = computed(
    () =>
      [this.current(), this.picked()].find((icon) => this.drawn().some((choice) => choice.icon === icon)) ??
      this.drawn()[0]?.icon,
  );
  private readonly options = () => [...(this.list()?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];

  constructor() {
    watch(this.query, () => {
      this.limit.set(STEP);
      this.current.set(undefined);
      if (this.list()) this.list()!.scrollTop = 0;
    });
    /** Opens on the icon chosen, wherever in the set it is: draws up to it and brings it into view. */
    watch(this.list, async (opened) => {
      const at = this.query() === '' ? this.found().findIndex(({ icon }) => icon === this.picked()) : -1;
      if (!opened || at < 0) return;
      this.limit.set(Math.max(this.limit(), at + 1));
      await nextRender();
      opened.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
    });
  }

  /**
   * Draws more as the end comes near. By hand: a scroll library would go into the script every page of a store loads.
   */
  protected drawMore(): void {
    const { scrollTop, clientHeight, scrollHeight } = this.list()!;
    if (this.limit() < this.found().length && scrollHeight - scrollTop - clientHeight < NEAR_END)
      this.limit.update((current) => current + STEP);
  }

  protected async load(): Promise<void> {
    this.failed.set(false);
    try {
      this.icons.set(await loadBuilderIcons(BUILDER_USUAL_ICONS, this.builderLabels.iconNames));
    } catch {
      this.failed.set(true);
    }
  }

  protected show(): void {
    this.query.set('');
    this.limit.set(STEP);
    this.current.set(undefined);
    this.open.set(true);
    if (!this.icons()) void this.load();
  }

  protected choose(icon: string | undefined): void {
    this.update.emit(icon);
    this.open.set(false);
  }

  protected moveFocus(event: KeyboardEvent): void {
    const next = gridCellFor(event.key, this.options(), document.activeElement);
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  /** From the search field the down arrow goes to the icons. */
  protected enterList(): void {
    this.options()
      .find((option) => option.tabIndex === 0)
      ?.focus();
  }
}
