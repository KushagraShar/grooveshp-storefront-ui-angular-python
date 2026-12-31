import { icons as lucide } from '@iconify-json/lucide';
import { describe, expect, it } from 'vitest';
import { builderFormerIcons, builderIconSets } from '@tests/helpers/builder-icons';
import { BUILDER_ICONS, BUILDER_ICON_PATTERN } from '@shared/builder/icons';

describe('builderIconSets', () => {
  it("lists the whole of the builder's set, its retired and its older names too, so an update takes no icon off a saved page", () => {
    const { lucide: names } = builderIconSets;
    expect(names).toEqual([...Object.keys(lucide.icons), ...Object.keys(lucide.aliases!)].toSorted());
    expect(names!.length).toBeGreaterThan(2000);
    // A retired one, and an older name of another.
    expect(names).toEqual(expect.arrayContaining(['chrome', 'home']));
  });

  it('lists of the other sets the icons the stores use', () => {
    const others = BUILDER_ICONS.filter((icon) => !icon.startsWith('i-lucide-'));
    expect(
      Object.entries(builderIconSets).flatMap(([set, names]) =>
        set === 'lucide' ? [] : names.map((name) => `i-${set}-${name}`),
      ),
    ).toEqual(others);
  });

  it('lists no name an icon setting would refuse', () => {
    const names = Object.entries(builderIconSets).flatMap(([set, own]) => own.map((name) => `i-${set}-${name}`));
    expect(names.filter((name) => !BUILDER_ICON_PATTERN.test(name) || name.length > 64)).toEqual([]);
  });
});

describe('builderFormerIcons', () => {
  const former = builderFormerIcons.lucide!;

  it('says of an older name which icon it stands for, and of a retired one that there is none', () => {
    expect(former).toMatchObject({ stars: 'sparkles', home: 'house', facebook: null });
    expect(former).not.toHaveProperty('sparkles');
  });

  it('has every older and every retired name of the set and no other, all of them names a setting may hold', () => {
    const retired = Object.keys(lucide.icons).filter((name) => lucide.icons[name]!.hidden);
    expect(Object.keys(former)).toEqual([...Object.keys(lucide.aliases!), ...retired].toSorted());
    expect(retired.length).toBeGreaterThan(0);
    expect(Object.keys(former).filter((name) => !builderIconSets.lucide!.includes(name))).toEqual([]);
  });

  it('names in place of an older one an icon the set still offers', () => {
    expect(
      Object.values(former).filter(
        (name) => name !== null && (!Object.hasOwn(lucide.icons, name) || lucide.icons[name]!.hidden),
      ),
    ).toEqual([]);
  });
});
