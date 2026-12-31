import type { SlotMap } from './slot';

/** The parts of an item that a caller may draw. */
export type ItemPart = 'leading' | 'label' | 'description' | 'trailing' | 'content';

/** The template given for an item or a part of it: by the name of its own slot (`product-label`), else the one for all (`item-label`). */
export const itemTemplate = (slots: SlotMap, part: ItemPart | undefined, slot: string | undefined) => {
  const name = slot || 'item';
  return slots[part ? `${name}-${part}` : name];
};
