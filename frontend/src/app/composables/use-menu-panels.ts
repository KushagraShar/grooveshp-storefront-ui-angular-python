import type { WritableSignal } from '@angular/core';
import { onDestroy } from '@core/lifecycle';
import { watch } from '@core/reactivity';

/** How long a panel stays open after the mouse left it. */
const CLOSE_DELAY_MS = 150;

/**
 * A tap's own `click` arrives within this of its `pointerup`; a click
 * later than that is a new activation.
 */
const TAP_CLICK_WINDOW_MS = 800;

/**
 * How long after the mouse opened a panel a click on its button leaves it open.
 */
const HOVER_OPEN_CLICK_GUARD_MS = 300;

/**
 * Who opens and closes a header menu's panels, for every design: one state,
 * the menu's open value, driven by handlers on an element AROUND the menu.
 *
 * Each section is its link plus a button that opens its panel
 * (`withDropdownToggles`, which marks both `data-menu-section` and the
 * button `data-menu-toggle`).
 *
 * - The mouse: hovering the name or the button opens the section's panel; the
 *   panel stays open while the mouse is on the name, the button or the panel,
 *   and closes a moment after it left all three. The menu has no hover of its
 *   own. The section (name and button) stands for the trigger: a click on the
 *   button within 300ms of the mouse opening the panel leaves it open, and a
 *   panel a click or Escape closed is not reopened by the mouse until it has
 *   left the section and come back. Without this a click on the arrow would
 *   close the panel and the next pixel of movement reopen it. Only the movement
 *   that opens a panel starts the 300ms, never a later one over the panel
 *   already open.
 * - A tap, a click or Enter/Space on the button toggles its panel here, and the
 *   menu's own click on the trigger is kept from toggling it back
 *   (`onClickCapture` stops the click before the trigger sees it). The wrapper
 *   hydrates with the page and the lazy menu may not, so the menu cannot own
 *   the click: the first tap after a page load would only hydrate it. A touch
 *   toggles on its `pointerup`, which arrives whatever hydration did to the
 *   button under the finger, and its own `click`, if one follows, is swallowed.
 * - Escape on a panel the mouse opened closes it where the focus is; the menu's
 *   way, focus back on the button, stays for a panel a click or the keyboard
 *   opened. A click outside is the menu's.
 *
 * Bind `onPointermove`, `onPointerleave`, `onPointerdown`, `onPointerup` and
 * `onClickCapture` on that element, which holds the names, the buttons and the
 * panel's viewport, and `onEscapeKeyDown` as the menu's `content` handler.
 */
export function useMenuPanels(open: WritableSignal<string | undefined>) {
  let closing: ReturnType<typeof setTimeout> | undefined;
  // The panel the mouse opened, until it closes or something else opens one.
  let openedByMouse: string | undefined;
  // The button a touch went down on, and the tap a click may still follow.
  let pressed: string | undefined;
  let tapped: { section: string; at: number } | undefined;
  // The section under the mouse; the one whose panel the mouse opened less
  // than 300ms ago; the one a click or Escape closed while the mouse may
  // still be on it.
  let hovered: string | undefined;
  let hoverOpened: string | undefined;
  let hoverOpenedTimer: ReturnType<typeof setTimeout> | undefined;
  let closedByVisitor: string | undefined;

  watch(open, (value) => {
    if (value !== openedByMouse) openedByMouse = undefined;
  });

  const cancelClose = () => {
    clearTimeout(closing);
    closing = undefined;
  };
  const closeSoon = () => {
    if (closing || !open()) return;
    closing = setTimeout(() => {
      closing = undefined;
      open.set('');
    }, CLOSE_DELAY_MS);
  };

  /** The section a target is in, and whether it is the section's button. */
  const sectionOf = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return undefined;
    const element = target.closest('[data-menu-section]');
    const section = element?.getAttribute('data-menu-section');
    if (!element || !section) return undefined;
    return { section, button: element.hasAttribute('data-menu-toggle') };
  };

  const toggle = (section: string) => {
    cancelClose();
    open.set(open() === section ? '' : section);
  };

  const disarmHoverOpened = () => {
    clearTimeout(hoverOpenedTimer);
    hoverOpenedTimer = undefined;
    hoverOpened = undefined;
  };
  const armHoverOpened = (section: string) => {
    disarmHoverOpened();
    hoverOpened = section;
    hoverOpenedTimer = setTimeout(disarmHoverOpened, HOVER_OPEN_CLICK_GUARD_MS);
  };

  /**
   * The mouse moved onto `section` (or off every section): leaving one ends its
   * click guard, and entering one lets the mouse open it again.
   */
  const hover = (section: string | undefined) => {
    if (section === hovered) return;
    if (hovered !== undefined) disarmHoverOpened();
    hovered = section;
    if (section !== undefined && section === closedByVisitor) closedByVisitor = undefined;
  };

  function onPointermove(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const hit = sectionOf(event.target);
    hover(hit?.section);
    if (hit) {
      cancelClose();
      if (hit.section === closedByVisitor) return;
      // Only the movement that opens a panel (or switches to it) starts the
      // click window: re-armed on any later movement, a click soon after the
      // mouse moved over a panel already open would do nothing, and people move
      // the mouse before they click.
      const opens = open() !== hit.section;
      openedByMouse = hit.section;
      open.set(hit.section);
      if (opens) armHoverOpened(hit.section);
    } else if (event.target.closest('[data-slot="viewport"]')) {
      cancelClose();
    } else {
      closeSoon();
    }
  }

  function onPointerleave(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    hover(undefined);
    closeSoon();
  }

  function onPointerdown(event: PointerEvent) {
    tapped = undefined;
    const hit = sectionOf(event.target);
    pressed = event.pointerType !== 'mouse' && hit?.button ? hit.section : undefined;
  }

  function onPointerup(event: PointerEvent) {
    const hit = sectionOf(event.target);
    if (!pressed || event.pointerType === 'mouse' || !hit?.button || hit.section !== pressed) return;
    pressed = undefined;
    tapped = { section: hit.section, at: event.timeStamp };
    toggle(hit.section);
  }

  function onClickCapture(event: MouseEvent) {
    const hit = sectionOf(event.target);
    if (!hit?.button) return;
    // The menu's trigger would toggle it too: one toggle per activation.
    event.stopPropagation();
    if (tapped && tapped.section === hit.section && event.timeStamp - tapped.at < TAP_CLICK_WINDOW_MS) {
      // The tap's own click: the tap already toggled.
      tapped = undefined;
      return;
    }
    tapped = undefined;
    // The pointer click that follows the hover which just opened it does
    // nothing. A key's click (Enter, Space: `detail` 0) always acts: the
    // keyboard did not hover, and a panel it cannot close is out of reach.
    if (hit.section === hoverOpened && event.detail > 0) return;
    const closesIt = open() === hit.section;
    toggle(hit.section);
    if (closesIt) closedByVisitor = hit.section;
    else if (closedByVisitor === hit.section) closedByVisitor = undefined;
  }

  /**
   * Escape on a panel the MOUSE opened closes it where the focus is: the menu
   * would move the focus to the panel's button, which the visitor never
   * touched. A panel the keyboard or a click opened keeps the menu's way, focus
   * back on its button. Bound as the menu's `content` handler.
   */
  function onEscapeKeyDown(event: KeyboardEvent) {
    // Whoever opened it, the mouse does not reopen what Escape closed.
    if (open()) closedByVisitor = open()!;
    if (!open() || open()! !== openedByMouse) return;
    event.preventDefault();
    cancelClose();
    open.set('');
  }

  onDestroy(() => {
    cancelClose();
    disarmHoverOpened();
  });

  return { onPointermove, onPointerleave, onPointerdown, onPointerup, onClickCapture, onEscapeKeyDown };
}
