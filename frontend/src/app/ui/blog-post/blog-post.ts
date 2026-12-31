import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { coverLinkAttrs } from '../link/cover-link';
import { LinkTo } from '../link/link-to';
import { localizedTarget } from '../link/localized-target';
import theme from '../theme/blog-post';

/** One post: its picture (the `header` slot), when it was written, its title and a line about it. All of it is the link. */
@Component({
  selector: 'ui-blog-post',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './blog-post.html',
})
export class UiBlogPost {
  private readonly router = useRouter();
  private readonly language = useLocale().code;

  readonly as = input<AsValue>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly date = input<string | Date>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly variant = input<string>();
  readonly to = input<RouteLocationRaw | null>();
  readonly target = input<string | null>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the link when there is one, else for the root. */
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  /** The day in UTC, as the server and every visitor see it. */
  private readonly formatter = computed(() => new Intl.DateTimeFormat(this.language(), { dateStyle: 'medium', timeZone: 'UTC' }));
  private readonly moment = computed(() => {
    const date = this.date();
    const moment = date ? new Date(date) : undefined;
    return moment && !Number.isNaN(moment.getTime()) ? moment : undefined;
  });
  /** A date that cannot be read is shown as it was given. */
  protected readonly shownDate = computed(() => {
    const moment = this.moment();
    return moment ? this.formatter().format(moment) : this.date();
  });
  protected readonly datetime = computed(() => this.moment()?.toISOString() ?? null);

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'article', title: 'h2' }));
  protected readonly destination = computed(() => localizedTarget(this.router, this.to()));
  protected readonly outerAttrs = computed(() => ({
    'data-orientation': this.orientation(),
    ...(!this.to() && this.rootAttrs()),
    'data-slot': this.rootAttrs()?.['data-slot'] ?? 'root',
  }));
  protected readonly linkAttrs = computed(() => coverLinkAttrs(this.title() || 'Post link', this.rootAttrs()));
  protected readonly styles = componentTheme('blogPost', theme, () => ({
    orientation: this.orientation(), variant: this.variant(), to: !!this.to(),
  }));
}
