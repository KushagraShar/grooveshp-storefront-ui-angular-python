import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import type { FooterLink, FooterLinkColumn } from '@shared/utils/footer-links';
import { blockedFeaturePaths, isFeaturePathBlocked } from '@shared/utils/gated-routes';
import { FOOTER_LEGAL_LINKS, standardFooterColumns, standardFooterPath } from '@shared/utils/standard-footer';
import { useTenantStore } from '@app/stores/tenant';
import { pathLocation } from '@app/utils/route';

/** The legal texts of the store as footer links, in the page's language, for every footer to have whatever the store's menu holds. */
export function useLegalLinks(): Signal<FooterLink[]> {
  const { $i18n } = useApp();
  const localePath = useLocalePath();
  return computed(() => FOOTER_LEGAL_LINKS.map((link) => ({ label: $i18n.t(link.label), to: localePath(link.legal) })));
}

/**
 * The columns of a footer nobody set (`standardFooterColumns`), in the page's
 * language, less every link whose page the store's features switch off. A
 * column left with none stays, empty, to keep the others in their place.
 */
export function useStandardFooter(design?: string): Signal<FooterLinkColumn[]> {
  const { $i18n } = useApp();
  const localePath = useLocalePath();
  const tenantStore = useTenantStore();
  const blocked = computed(() => blockedFeaturePaths(tenantStore.config()));
  return computed(() =>
    standardFooterColumns(design).map(({ label, links }) => ({
      label: $i18n.t(label),
      children: links
        .map((link) => ({ label: $i18n.t(link.label), path: standardFooterPath(link) }))
        .filter(({ path }) => !isFeaturePathBlocked(path, blocked()))
        .map(({ label, path }) => ({ label, to: localePath(pathLocation(path)) })),
    })),
  );
}
