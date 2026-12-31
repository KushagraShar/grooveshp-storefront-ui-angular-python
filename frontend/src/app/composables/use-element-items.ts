import { computed, signal } from '@angular/core';
import { useI18n } from '@core/i18n';
import { watch } from '@core/reactivity';
import type { SettingsPointer } from '@shared/types/builder';
import { UI_BINDINGS } from '@app/utils/ui-components';
import { hasContent, holdsNode } from '@app/utils/ui-element';
import type { ElementItem, UiPart } from '@app/utils/ui-element';
import { useBuilderCanvasSelection, useBuilderSurface } from './use-builder-canvas';
import { useBuilderMark } from './use-builder-mark';
import { useElementDraws } from './use-element-draws';

/** What an item holds: its text, then its elements. */
interface HeldContent {
  text?: string;
  elements: readonly ElementItem[];
  /** It needs something and has nothing: the editor's preview says so. */
  lacking: boolean;
}

/** An item as its component takes it, as the merchant left it, and what it holds. */
export type DrawnItem = Record<string, unknown> & { value: string; source: UiPart; held: HeldContent };

const holdsAnything = ({ text, elements, lacking }: HeldContent) =>
  text !== undefined || elements.length > 0 || lacking;

/** The setting that names an item, by its element. */
const NAMED_BY: Readonly<Record<string, 'label' | 'title'>> = {
  accordion: 'label',
  stepper: 'title',
  tabs: 'label',
  timeline: 'title',
};

/** Whether an element is drawn from a list of items that open or stand along a line. */
export const hasItems = (type: string): boolean => NAMED_BY[type] !== undefined;

/** What holds the panels of the elements that show one at a time: a panel of tabs is the component's, one of a step `Element/Items`' own. */
const PANELS: Readonly<Record<string, string>> = { stepper: '[data-held]', tabs: '[role="tabpanel"]' };
/** What closes: those panels, and each title of an accordion with what is under it. */
const PLACES: Readonly<Record<string, string>> = { ...PANELS, accordion: '[data-slot="item"]' };
/** Which of the places of an element, given by the event's own, holds what was found: of its own places, not of one inside it. */
const placeOf = ({ target, currentTarget }: Event, places: string): number => {
  const root = currentTarget as Element;
  return [...root.querySelectorAll(places)]
    .filter((place) => place.closest('[data-slot="root"]') === root)
    .findIndex((place) => place.contains(target as Element));
};

/** The slot of an item that holds something, or of a part of one: the component asks for it by the item's own `slot`. */
export const heldSlot = (part?: string): string => (part ? `held-${part}` : 'held');

/**
 * The items of an element that opens one of them (tabs, an accordion, steps)
 * or shows them along a line (a timeline): what each is called, what it holds,
 * and which is open. One with nothing to show is left out; on the editor's
 * preview it is a note in its place, and the one that holds what is being
 * edited is open. What is closed stays in the page, hidden.
 */
export function useElementItems(
  type: () => string,
  part: () => UiPart,
  settingsOf: (item: UiPart) => Record<string, unknown>,
) {
  const { t } = useI18n();
  const mark = useBuilderMark();
  const draws = useElementDraws();
  const onCanvas = useBuilderSurface() === 'canvas';

  const list = computed(() => UI_BINDINGS[type()]!.lists![0]!);
  const all = computed(() => (part()[list().prop] as UiPart[] | undefined) ?? []);
  const shown = computed(() => all().filter((item) => onCanvas || draws.item(list(), item)));

  /** The one open before the visitor opens another: the one the merchant chose, else, where one is always open, the first that opens. */
  const first = computed(() => {
    const named = all()[((part().defaultValue as number | undefined) ?? 0) - 1];
    if (named && shown().includes(named)) return named;
    return ['tabs', 'stepper'].includes(type())
      ? (shown().find(({ disabled }) => !disabled) ?? shown()[0])
      : undefined;
  });
  /** What the visitor opened, once they have. */
  const chosen = signal<string[] | undefined>(undefined);
  const open = computed(() => {
    const kept = chosen()?.filter((id) => shown().some(({ nodeId }) => nodeId === id));
    // Of tabs and steps one is open, whatever became of the last one; an accordion may be closed whole.
    return kept?.length || (kept && type() === 'accordion') ? kept : first() ? [first()!.nodeId!] : [];
  });
  /** Several are open at a time. */
  const multiple = () => type() === 'accordion' && part().type === 'multiple';

  if (onCanvas) {
    const selected = useBuilderCanvasSelection();
    watch(
      [selected, shown],
      ([pick]) => {
        const holder = pick ? shown().find((item) => holdsNode(item, pick.node)) : undefined;
        if (holder)
          chosen.set(
            part().type === 'multiple' ? [...new Set([...open(), holder.nodeId!])] : [holder.nodeId!],
          );
      },
      { immediate: true },
    );
  }

  /** Nothing for one that holds neither, but on the editor's preview a note for one that needs it. */
  function heldBy(item: UiPart): HeldContent {
    const { main, needs } = list();
    const text = item[main === 'description' ? main : 'content'] as string | undefined;
    const elements = (item.elements ?? []).filter((element) => onCanvas || draws(element));
    const written = hasContent(text) ? text : undefined;
    return {
      text: written,
      elements,
      lacking: written === undefined && elements.length === 0 && onCanvas && needs.includes('content'),
    };
  }

  const name = computed(() => NAMED_BY[type()]!);
  const held = computed(() => new Map(shown().map((item) => [item, heldBy(item)])));
  /** Whether any of them holds something. */
  const any = computed(() => [...held().values()].some(holdsAnything));
  /** The moment a timeline is at. */
  const current = computed(() =>
    type() === 'timeline' ? shown().find(({ nodeId }) => nodeId === open()[0]) : undefined,
  );
  /** The setting by which that moment says so to a screen reader too: its title, or its date without one. */
  const saidBy = computed(() => {
    const at = current();
    return at && (hasContent(at[name()]) ? name() : hasContent(at.date) ? 'date' : undefined);
  });

  const items = computed(() =>
    shown().map((item): DrawnItem => {
      const own = type();
      const { content: _, ...settings } = settingsOf(item);
      const inside = held().get(item)!;
      return {
        ...settings,
        ...(own === 'tabs' &&
          mark.onCanvas &&
          hasContent(settings.badge) && { badge: { label: settings.badge, ...mark.textOf(item, '/badge') } }),
        // The text of a timeline's moment is drawn with its elements.
        ...(list().main === 'description' && holdsAnything(inside) && { description: undefined }),
        ...(!hasContent(item[name()]) && !draws.item(list(), item) && { [name()]: t('builder_canvas.unnamed') }),
        // The component asks for a slot of this name, for the items that have something in it.
        ...((holdsAnything(inside) || onCanvas || own === 'stepper' || item === current()) && { slot: heldSlot() }),
        value: item.nodeId!,
        source: item,
        held: inside,
      };
    }),
  );

  const onChosen = (value: unknown) => {
    chosen.set([value].flat().filter((id) => typeof id === 'string'));
  };
  /**
   * What the browser found is in one of these: it opens, and so does each place around it, whichever of them the browser
   * asked (a link to a text asks the innermost alone). The one asked is this element's own: then nothing further is told,
   * or an accordion would turn once more.
   */
  const openFound = (event: Event) => {
    const id = shown()[placeOf(event, PLACES[type()]!)]?.nodeId;
    if (id && !open().includes(id)) chosen.set(multiple() ? [...open(), id] : [id]);
    if ((event.target as Element).parentElement?.closest('[data-slot="root"]') === event.currentTarget)
      event.stopPropagation();
  };
  /** The circle of a step is its button, and small: a press on its words is one on it. */
  const pressStep = (event: MouseEvent) => {
    const target = event.target as Element;
    const step = target.closest('[data-slot="item"]');
    const button = step?.querySelector<HTMLButtonElement>('[data-slot="trigger"]');
    if (
      !step ||
      !button ||
      button.disabled ||
      button.contains(target) ||
      step.closest('[data-slot="root"]') !== event.currentTarget
    )
      return;
    button.focus();
    chosen.set([shown()[[...step.parentElement!.children].indexOf(step)]!.nodeId!]);
  };
  /** Steps that stand in a column for want of room are still across to the library, which then takes Left and Right alone. */
  const moveInColumn = ({ key, target, currentTarget }: KeyboardEvent) => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[key];
    const button = (target as Element).closest<HTMLElement>('[data-slot="trigger"][data-orientation="horizontal"]');
    const header = button?.closest('[data-slot="header"]');
    if (
      !by ||
      !button ||
      header?.parentElement !== currentTarget ||
      getComputedStyle(header!).flexDirection !== 'column'
    )
      return;
    const buttons = [...header!.querySelectorAll<HTMLElement>('[data-slot="trigger"]:enabled')];
    buttons[buttons.indexOf(button) + by]?.focus();
  };

  const props = computed((): Record<string, unknown> => {
    const own = type();
    return {
      items: items(),
      defaultValue: undefined,
      modelValue: multiple() ? open() : (open()[0] ?? ''),
      ...(own !== 'timeline' && { 'onUpdate:modelValue': onChosen }),
      ...(['accordion', 'tabs'].includes(own) && { unmountOnHide: false }),
      // Steps that hold nothing have nothing to open: their circles are no buttons.
      ...(own === 'stepper' && !any() && { disabled: true }),
      ...(['accordion', 'timeline'].includes(own) && mark.items(shown())),
      ...(PLACES[own] && { onBeforematchCapture: openFound }),
      ...(own === 'stepper' && any() && { onClick: pressStep }),
      ...(own === 'stepper' && { onKeydown: moveInColumn }),
    };
  });

  /** What a screen reader is told when another step opens. */
  const status = computed(() => {
    const step = items().findIndex(({ value }) => value === open()[0]);
    return type() === 'stepper' && any() && step >= 0
      ? t('elements.step', { step: step + 1, total: items().length, name: items()[step]!.title as string })
      : undefined;
  });

  return {
    items,
    count: computed(() => shown().length),
    /** The setting that names an item, and its place in the settings. */
    name,
    namePointer: computed((): SettingsPointer => `/${name()}`),
    /** The slot that draws what each holds. */
    main: computed(() => list().main!),
    any,
    /** The id of the one that is open, or of the first of several. */
    at: computed(() => open()[0]),
    saidBy,
    /** Whether it shows one panel at a time. */
    hasPanels: computed(() => PANELS[type()] !== undefined),
    props,
    status,
  };
}
