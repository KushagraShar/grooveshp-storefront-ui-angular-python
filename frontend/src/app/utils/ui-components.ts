import type { Type } from '@angular/core';
import { asyncComponent } from '@core/lazy-component';
import type { ComponentLoader } from '@core/lazy-component';

/** One list of a component: the prop that takes it, what an item needs to be drawn, and the slot its own elements go in. */
export interface UiListBinding {
  prop: string;
  needs: readonly string[] | 'always';
  requires?: readonly string[];
  main?: string;
  /** The prop of an item that takes items of its own kind. */
  inner?: string;
}

/** How a page fills a UI library component: what the block's settings do not say. */
export interface UiBinding {
  /** The settings without which it draws nothing, or `always`. */
  needs: readonly string[] | 'always';
  /** The settings it cannot be drawn without, every one of them. */
  requires?: readonly string[];
  /** The lists it is drawn from, each item by the same rule as an element: one that draws in every list. */
  lists?: readonly UiListBinding[];
  /** The slot its own elements go in. */
  main?: string;
  /** Its other slots that take elements: the block's part to the component's slot. */
  slots?: Readonly<Record<string, string>>;
  /** It places what it holds itself. */
  holds?: 'cells' | 'list' | 'copies' | 'slides';
  /** It takes the whole width of its place. */
  wide?: true;
  /** Its button (the part `trigger`) opens it: over the page, or where it stands. */
  opens?: 'window' | 'place';
  /** Its title is a heading. */
  heading?: true;
}

/** Asks for the script of each element's component. */
export const UI_LOADERS: Readonly<Record<string, ComponentLoader>> = {
  alert: () => import('@ui/alert/alert').then((m) => m.UiAlert),
  avatar: () => import('@ui/avatar/avatar').then((m) => m.UiAvatar),
  avatar_group: () => import('@ui/avatar-group/avatar-group').then((m) => m.UiAvatarGroup),
  badge: () => import('@ui/badge/badge').then((m) => m.UiBadge),
  button: () => import('@ui/button/button').then((m) => m.UiButton),
  card: () => import('@ui/card/card').then((m) => m.UiCard),
  chat_message: () => import('@ui/chat-message/chat-message').then((m) => m.UiChatMessage),
  chat_shimmer: () => import('@ui/chat-shimmer/chat-shimmer').then((m) => m.UiChatShimmer),
  chip: () => import('@ui/chip/chip').then((m) => m.UiChip),
  container: () => import('@ui/container/container').then((m) => m.UiContainer),
  empty: () => import('@ui/empty/empty').then((m) => m.UiEmpty),
  field_group: () => import('@ui/field-group/field-group').then((m) => m.UiFieldGroup),
  icon: () => import('@ui/icon/icon').then((m) => m.UiIcon),
  kbd: () => import('@ui/kbd/kbd').then((m) => m.UiKbd),
  link: () => import('@ui/link/link').then((m) => m.UiLink),
  page_columns: () => import('@ui/page-columns/page-columns').then((m) => m.UiPageColumns),
  page_grid: () => import('@ui/page-grid/page-grid').then((m) => m.UiPageGrid),
  page_list: () => import('@ui/page-list/page-list').then((m) => m.UiPageList),
  page_logos: () => import('@ui/page-logos/page-logos').then((m) => m.UiPageLogos),
  page_section: () => import('@ui/page-section/page-section').then((m) => m.UiPageSection),
  page_feature: () => import('@ui/page-feature/page-feature').then((m) => m.UiPageFeature),
  pricing_plans: () => import('@ui/pricing-plans/pricing-plans').then((m) => m.UiPricingPlans),
  separator: () => import('@ui/separator/separator').then((m) => m.UiSeparator),
  user: () => import('@ui/user/user').then((m) => m.UiUser),
  color_mode_avatar: () => import('@ui/color-mode-avatar/color-mode-avatar').then((m) => m.UiColorModeAvatar),
  color_mode_image: () => import('@ui/color-mode-image/color-mode-image').then((m) => m.UiColorModeImage),
  accordion: () => import('@ui/accordion/accordion').then((m) => m.UiAccordion),
  carousel: () => import('@ui/carousel/carousel').then((m) => m.UiCarousel),
  chart: () => import('@ui/chart/chart').then((m) => m.UiChart),
  marquee: () => import('@ui/marquee/marquee').then((m) => m.UiMarquee),
  progress: () => import('@ui/progress/progress').then((m) => m.UiProgress),
  progress_group: () => import('@ui/progress-group/progress-group').then((m) => m.UiProgressGroup),
  stepper: () => import('@ui/stepper/stepper').then((m) => m.UiStepper),
  table: () => import('@ui/table/table').then((m) => m.UiTable),
  tabs: () => import('@ui/tabs/tabs').then((m) => m.UiTabs),
  tree: () => import('@ui/tree/tree').then((m) => m.UiTree),
  timeline: () => import('@ui/timeline/timeline').then((m) => m.UiTimeline),
  modal: () => import('@ui/modal/modal').then((m) => m.UiModal),
  slideover: () => import('@ui/slideover/slideover').then((m) => m.UiSlideover),
  popover: () => import('@ui/popover/popover').then((m) => m.UiPopover),
  dropdown_menu: () => import('@ui/dropdown-menu/dropdown-menu').then((m) => m.UiDropdownMenu),
  collapsible: () => import('@ui/collapsible/collapsible').then((m) => m.UiCollapsible),
};

/** The component of each element, a script of its own, loaded by the pages that have one. */
export const UI_COMPONENTS: Readonly<Record<string, Type<unknown>>> = Object.fromEntries(
  Object.entries(UI_LOADERS).map(([type, load]) => [type, asyncComponent(load)]),
);

export const UI_BINDINGS: Readonly<Record<string, UiBinding>> = {
  alert: { needs: ['title', 'description'], main: 'actions', wide: true },
  avatar: { needs: ['alt', 'icon', 'src', 'text'] },
  avatar_group: { needs: [], main: 'default', holds: 'cells' },
  badge: { needs: ['label', 'icon', 'trailingIcon', 'avatar'] },
  button: { needs: ['avatar', 'icon', 'label', 'trailingIcon'] },
  card: { needs: ['description', 'title'], main: 'default', slots: { footer: 'footer' }, wide: true, heading: true },
  chat_message: { needs: ['parts'], main: 'actions', wide: true },
  chat_shimmer: { needs: ['text'] },
  chip: { needs: [], main: 'default', holds: 'cells' },
  container: { needs: [], main: 'default', wide: true },
  empty: {
    needs: ['title', 'description', 'icon', 'avatar'],
    main: 'actions',
    slots: { footer: 'footer' },
    wide: true,
    heading: true,
  },
  field_group: { needs: [], main: 'default', holds: 'cells' },
  icon: { needs: ['name'] },
  kbd: { needs: ['value'] },
  link: { needs: ['label'], requires: ['label', 'to'], main: 'default' },
  page_columns: { needs: [], main: 'default', holds: 'cells', wide: true },
  page_grid: { needs: [], main: 'default', holds: 'cells', wide: true },
  page_list: { needs: [], main: 'default', holds: 'list', wide: true },
  page_logos: { needs: [], lists: [{ prop: 'items', needs: ['src', 'icon'] }], wide: true, heading: true },
  page_section: {
    needs: ['title', 'description', 'headline'],
    main: 'default',
    slots: { body: 'body' },
    wide: true,
    heading: true,
  },
  page_feature: { needs: ['title'], requires: ['title'], wide: true, heading: true },
  pricing_plans: {
    needs: [],
    lists: [{ prop: 'plans', needs: ['price', 'description', 'features'], requires: ['title'], main: 'button' }],
    wide: true,
  },
  separator: { needs: 'always' },
  user: { needs: ['name', 'description', 'avatar'] },
  color_mode_avatar: { needs: ['light', 'dark'] },
  color_mode_image: { needs: ['light', 'dark'] },
  accordion: {
    needs: [],
    lists: [{ prop: 'items', needs: ['content'], requires: ['label'], main: 'body' }],
    wide: true,
  },
  carousel: { needs: [], main: 'default', holds: 'slides', wide: true },
  chart: {
    needs: [],
    lists: [
      { prop: 'categories', needs: ['label'], requires: ['label'] },
      { prop: 'data', needs: ['values'], requires: ['label'] },
    ],
    wide: true,
  },
  marquee: { needs: [], main: 'default', holds: 'copies', wide: true },
  progress: { needs: ['label'], requires: ['label', 'modelValue'], wide: true },
  progress_group: { needs: [], lists: [{ prop: 'items', needs: ['label'], requires: ['label', 'value'] }], wide: true },
  stepper: {
    needs: [],
    lists: [{ prop: 'items', needs: ['title'], requires: ['title'], main: 'content' }],
    wide: true,
  },
  table: {
    needs: [],
    lists: [
      { prop: 'columns', needs: ['label'], requires: ['label'] },
      { prop: 'data', needs: ['cells'] },
    ],
    wide: true,
  },
  tabs: { needs: [], lists: [{ prop: 'items', needs: ['content'], requires: ['label'], main: 'content' }], wide: true },
  tree: { needs: [], lists: [{ prop: 'items', needs: ['label'], requires: ['label'], inner: 'children' }], wide: true },
  timeline: {
    needs: [],
    lists: [{ prop: 'items', needs: ['date', 'title', 'description'], main: 'description' }],
    wide: true,
  },
  modal: { needs: ['description'], requires: ['title'], main: 'body', slots: { footer: 'footer' }, opens: 'window' },
  slideover: {
    needs: ['description'],
    requires: ['title'],
    main: 'body',
    slots: { footer: 'footer' },
    opens: 'window',
  },
  popover: { needs: [], main: 'content', opens: 'place' },
  dropdown_menu: { needs: [], lists: [{ prop: 'items', needs: ['label'], requires: ['label', 'to'] }], opens: 'place' },
  collapsible: { needs: [], main: 'content', wide: true, opens: 'place' },
};
