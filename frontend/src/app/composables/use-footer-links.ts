import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { footerLinkOf, unlinkedFooterPages } from '@shared/utils/footer-links';
import type { FooterLinkColumn } from '@shared/utils/footer-links';
import { useFooterContentPages } from './use-footer-content-pages';
import { useNavigation } from './use-navigation';
import { useLegalLinks, useStandardFooter } from './use-standard-footer';

/**
 * The footer's columns in webside's design: the store's own (`group:footer`),
 * else the standard ones (`useStandardFooter`), and under "Pages" every
 * published content page they do not link already, a legal text of the store
 * they leave out among them (`useLegalLinks`).
 */
export function useFooterLinks() {
  const { $i18n } = useApp();
  const t = $i18n.t.bind($i18n);
  const { footerColumns } = useNavigation();
  const standard = useStandardFooter('webside');
  const legal = useLegalLinks();

  // Published ContentPages (per-tenant CMS pages, e.g. FAQ/shipping info)
  // are always safe to link unconditionally — see useFooterContentPages.
  const { links: contentPageLinks } = useFooterContentPages();

  const columns = computed<FooterLinkColumn[]>(() => {
    const base =
      footerColumns()?.map((column) => ({
        nodeId: column.nodeId,
        label: column.label,
        showsMerchantIdentity: column.showsMerchantIdentity,
        children: column.children.map(footerLinkOf),
      })) ?? standard().filter(({ children }) => children.length > 0);

    // Drop a ContentPage from the Pages column when the base column set
    // ALREADY links its route, so one destination gets one footer link
    // and the operator's own label and placement win. See
    // dedupeFooterContentPages for why this is conditional on the base
    // carrying the link, and why it compares locale-stripped paths.
    const children = unlinkedFooterPages(base, contentPageLinks(), legal());
    return children.length ? [...base, { label: t('footer.pages'), children }] : base;
  });

  // The column the operator marked to carry the seller details (webside draws
  // them under it). -1 when none is marked, and the details keep the bottom bar.
  const merchantIdentityColumnIndex = computed(() => columns().findIndex((column) => column.showsMerchantIdentity));

  return { columns, merchantIdentityColumnIndex };
}
