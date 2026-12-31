import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, ElementRef, afterRenderEffect, computed, inject, input, signal, untracked, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useRouter } from '@core/routing/router';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiCollapse } from '../core/collapse';
import { useLocale } from '../core/locale';
import { uniqueId } from '../core/overlay/dom';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/content/content-toc';
import { useActiveHeadings } from './active-headings';
import { useScrollShadow } from './scroll-shadow';

/** A heading of the page: its id, how deep it is and what it says. */
export interface ContentTocLink {
  id: string;
  depth: number;
  text: string;
  children?: ContentTocLink[];
}

/** The height of a line of the list, which the mark beside the headings on screen is measured in. */
const LINE_REM = 1.75;

const flatten = (links: readonly ContentTocLink[]): ContentTocLink[] => links.flatMap(link => [link, ...flatten(link.children ?? [])]);

/** The headings of a page, those on screen marked. Below `lg` the list folds away under its title. */
@Component({
  selector: 'ui-content-toc',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiCollapse, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './content-toc.html',
})
export class UiContentToc {
  private readonly router = useRouter();
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly t = useLocale().t;

  readonly links = input<readonly ContentTocLink[]>();
  readonly title = input<string>();
  readonly color = input<string>();
  /** Draws a line along the list, and a mark on it beside the headings on screen. */
  readonly highlight = input<boolean>();
  readonly highlightColor = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly styles = componentTheme('contentToc', theme, () => ({
    color: this.color(), highlight: this.highlight(), highlightColor: this.highlightColor() ?? this.color(),
  }));

  protected readonly isOpen = signal(false);
  protected readonly contentId = uniqueId('content-toc');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly listElement = computed(() => this.list()?.nativeElement);
  protected readonly shadow = useScrollShadow(this.listElement);

  private readonly lines = computed(() => flatten(this.links() ?? []));
  protected readonly listHeight = computed(() => `${this.lines().length * LINE_REM}rem`);
  private readonly headings = useActiveHeadings();
  protected readonly active = this.headings.active;
  private readonly activeIndex = computed(() => this.lines().findIndex(({ id }) => this.active().includes(id)));
  /** Where the mark stands and how long it is, once a heading has been on screen. */
  protected readonly mark = computed(() => {
    const { length } = this.active();
    return length ? { position: `${Math.max(this.activeIndex(), 0) * LINE_REM}rem`, size: `${length * LINE_REM}rem` } : undefined;
  });

  constructor() {
    const document = inject(DOCUMENT);
    afterRenderEffect(() => {
      const found = this.lines().map(({ id }) => document.getElementById(id));
      untracked(() => this.headings.watch(found.filter(heading => heading !== null)));
    });
    afterRenderEffect(() => {
      const index = this.activeIndex();
      if (index >= 0) untracked(() => this.centre(index));
    });
  }

  protected goTo(event: Event, { id }: ContentTocLink): void {
    event.preventDefault();
    void this.router.push({ hash: `#${encodeURIComponent(id)}` });
  }

  /** Scrolls the list so that a line of it stands in the middle. */
  private centre(index: number): void {
    const list = this.listElement();
    const link = list?.querySelectorAll('a[data-slot="link"]')[index];
    if (!list || !link) return;
    const line = link.getBoundingClientRect();
    const top = line.top - list.getBoundingClientRect().top + list.scrollTop;
    list.scrollTo({ top: top - list.clientHeight / 2 + line.height / 2, behavior: 'smooth' });
  }
}
