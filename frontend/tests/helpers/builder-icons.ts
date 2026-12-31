import { icons as lucide } from '@iconify-json/lucide';
import { BUILDER_ICONS, BUILDER_ICON_SET, BUILDER_ICON_SETS } from '@shared/builder/icons';

/** An older name of an icon draws the icon that took its place; the set keeps the retired ones too, so no saved page loses its icon to an update. */
const ALIASES = lucide.aliases ?? {};

/**
 * Every icon name a setting may hold, by set: the whole of the builder's own
 * (`BUILDER_ICON_SET`), read from the installed package, and of the others the
 * ones the stores use (`BUILDER_ICONS`). The catalogue's `iconSets`: the one
 * place that says whether a name exists, for the settings marked with
 * `BUILDER_ICON_FORMAT`.
 */
export const builderIconSets: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  BUILDER_ICON_SETS.map((set) => [
    set,
    (set === BUILDER_ICON_SET
      ? [...Object.keys(lucide.icons), ...Object.keys(ALIASES)]
      : BUILDER_ICONS.flatMap((icon) => (icon.startsWith(`i-${set}-`) ? [icon.slice(`i-${set}-`.length)] : []))
    ).toSorted(),
  ]),
);

/**
 * The names of `builderIconSets` to offer nobody, by set: an older name of an
 * icon with the one that took its place, and one of an icon the set has retired
 * (its package marks it `hidden`) with `null`. The editor's picker leaves them out
 * by itself; this is for who picks an icon from the catalogue.
 */
export const builderFormerIcons: Readonly<Record<string, Readonly<Record<string, string | null>>>> = {
  [BUILDER_ICON_SET]: Object.fromEntries(
    [
      ...Object.entries(ALIASES).map(
        ([name, { parent }]) => [name, lucide.icons[parent]!.hidden ? null : parent] as const,
      ),
      ...Object.entries(lucide.icons).flatMap(([name, { hidden }]) => (hidden ? [[name, null] as const] : [])),
    ].toSorted(([one], [other]) => (one < other ? -1 : 1)),
  ),
};
