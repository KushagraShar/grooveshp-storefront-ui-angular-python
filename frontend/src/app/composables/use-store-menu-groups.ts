import type { NavColumn } from '@shared/types/navigation';
import type { UiPart } from '@app/utils/ui-element';
import { useNavigation } from './use-navigation';

/** The links a `store_menu` element draws, in their groups: the header's are one without a name, the footer's a column each. A group with no link left is none. */
export function useStoreMenuGroups(): (part: UiPart) => NavColumn[] {
  const { headerItems, footerColumns } = useNavigation();
  return (part) =>
    (part.menu === 'footer' ? (footerColumns() ?? []) : [{ label: '', children: headerItems() ?? [] }]).filter(
      ({ children }) => children.length > 0,
    );
}
