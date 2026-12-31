import { booleanAttribute, Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '@shared/constants/builder-editor';
import { isPrivateUrl } from '@shared/utils/private-urls';
import type { AnchoredGroup } from '@shared/utils/section-groups';
import { useBuilderCanvasPreview, useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useNavigation } from '@app/composables/use-navigation';
import { useTenantStore } from '@app/stores/tenant';
import { providePageSections } from '@app/utils/page-sections';
import { resolveChrome } from '@app/utils/variant-registry';
import type { ChromeKey } from '@app/utils/variant-registry';
import { ChromeGroupSections } from './group-sections';

const CHROME = { header: 'navbar', footer: 'footer' } as const satisfies Record<AnchoredGroup, ChromeKey>;

/**
 * The store's header or footer region (`group:header`, `group:footer`): the
 * header or the footer itself, drawn by its design (`resolveChrome`), and the
 * sections of the store's own above and below it. It is the group's working
 * part (`groupAnchor`), so it is here once whatever the store saved, and with
 * nothing saved, or nothing readable, it is the design's standard one.
 *
 * Only a store that added sections loads what draws them. They stay off a page
 * a mail or a payment opens, which takes no section that may load another site
 * or sell: every address that holds a secret (`isPrivateUrl`), and a page that
 * says so itself (`groupSections: false`). The checkout and the
 * sign-in have layouts of their own, with neither region.
 */
@Component({
  selector: 'app-chrome-section-group',
  imports: [ChromeGroupSections, UiAttrs, UiDynamic],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './section-group.html',
})
export class ChromeSectionGroup {
  readonly group = input.required<AnchoredGroup>();

  /** The header or the footer alone, without the store's sections: an error that is not a 404. */
  readonly alone = input(false, { transform: booleanAttribute });

  protected readonly vm = setup(() => {
    const { settings, above: sectionsAbove, below: sectionsBelow } = useNavigation().regions[this.group()];
    const tenantStore = useTenantStore();
    const route = useRoute();
    // A plain object of its own: what the store saved, as the inputs of whichever design draws the part.
    const partProps = computed(() => ({ ...settings() }));
    const part = computed(() => resolveChrome(CHROME[this.group()], tenantStore.schemaName()));
    const takesSections = computed(
      () => !this.alone() && route.meta.groupSections !== false && !isPrivateUrl(route.fullPath),
    );
    const above = computed(() => (takesSections() ? sectionsAbove() : []));
    const below = computed(() => (takesSections() ? sectionsBelow() : []));
    // One document, over and under the header or the footer: a button in one opens a window of another (`usePageWindows`), and a menu of the store is read for them.
    providePageSections(() => [...above(), ...below()]);
    // On the editor's preview a click on the header or the footer picks it; the sections beside it mark themselves.
    // The mark has no box of its own (`contents`): a header that follows the page is held by the page, and a design's may be more than one element.
    const surface = useBuilderSurface();
    const preview = useBuilderCanvasPreview();
    const mark = computed(() => {
      const node = preview()?.navigation.nodes?.[this.group()];
      return surface === 'canvas' && node ? { [BUILDER_CANVAS_NODE_ATTRIBUTE]: node } : undefined;
    });
    return { partProps, part, above, below, mark };
  });
}
