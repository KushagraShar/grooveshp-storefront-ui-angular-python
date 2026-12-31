import { Component, computed, input, model, viewChild, viewChildren } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { ContextNode } from '@core/context';
import { useI18n } from '@core/i18n';
import { UiDynamic } from '@ui/core/dynamic';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { staticChildId } from '@shared/builder/static-parts';
import { BUILDER_CANVAS_CLOSE_ATTRIBUTE } from '@shared/constants/builder-editor';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { PageSectionElementScroll } from '@app/components/page-section/element/scroll';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { provideClosedElements } from '@app/composables/use-closed-elements';
import { provideElementHeading } from '@app/composables/use-element-heading';
import { useLinkTo } from '@app/composables/use-link-to';
import { useLinksWithinPage } from '@app/composables/use-links-within-page';
import { usePageWindows } from '@app/composables/use-page-windows';
import { windowProps } from '@app/utils/opened-props';
import { UI_BINDINGS, UI_COMPONENTS } from '@app/utils/ui-components';
import { elementsGap, hasContent, settingProps, styleClasses } from '@app/utils/ui-element';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElements } from './elements';

const NO_PICTURE = { img: ImgWithFallback };

/**
 * A window a merchant fills, over the page: `UiModal` or `UiSlideover`, by the
 * type of its element, with its title, what it holds and its foot. Asked for
 * by the button that opens it (`Action/OpenWindow`), and on the editor's
 * preview by its place on the page, open for as long as something in it is
 * picked (`Element/Opener`). There it leaves the page behind it to be pressed
 * and takes no focus from the form, and its closing button picks the button
 * that opens it, so the window closes.
 */
@Component({
  selector: 'app-page-section-window',
  imports: [PageSectionElements, PageSectionElementScroll, UiDynamic],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './window.html',
})
export class PageSectionWindow {
  readonly type = input.required<string>();
  readonly part = input.required<UiPart>();

  /** What gets the focus back when it closes. */
  readonly opener = input<HTMLElement>();

  readonly open = model<boolean>(true);

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
  private readonly linkTo = useLinkTo();
  protected readonly i18n = useI18n();
  private readonly onCanvas = useBuilderSurface() === 'canvas';

  // What a visitor closes in it is closed here alone, or the window would go with it.
  private readonly pageWindows = usePageWindows(provideClosedElements());

  protected readonly component = computed(() => UI_COMPONENTS[this.type()]);
  protected readonly binding = computed(() => UI_BINDINGS[this.type()]!);
  protected readonly title = computed(() => (this.part().title as string | undefined) ?? '');
  protected readonly bodyClass = computed(() => styleClasses(this.part().style)?.['body']);

  /** Its places that hold something, by the slot of the component. */
  protected readonly places = computed(() => {
    const own = this.part();
    const { main, slots = {} } = this.binding();
    return [
      { slot: main!, part: own },
      ...Object.entries(slots).map(([name, slot]) => ({ slot, part: own[name] as UiPart | undefined })),
    ]
      .filter(({ part }) => part?.elements?.some((item) => this.onCanvas || this.pageWindows.draws(item)))
      .map(({ slot, part }) => ({
        slot,
        part,
        elements: part?.elements,
        gap: elementsGap(this.type(), slot, own.style),
      }));
  });

  private readonly titleTemplate = viewChild<TemplateRef<unknown>>('titleTemplate');
  private readonly descriptionTemplate = viewChild<TemplateRef<unknown>>('descriptionTemplate');
  private readonly placeTemplates = viewChildren<TemplateRef<unknown>>('placeTemplate');

  protected readonly slots = computed(
    (): SlotMap => ({
      ...(this.mark.onCanvas && {
        title: this.titleTemplate(),
        ...(hasContent(this.part().description) && { description: this.descriptionTemplate() }),
      }),
      ...Object.fromEntries(this.places().map(({ slot }, at) => [slot, this.placeTemplates()[at]])),
    }),
  );

  private readonly settings = computed(() =>
    windowProps(
      settingProps(this.type(), this.part(), {
        linkTo: this.linkTo,
        avatarPicture: NO_PICTURE,
        slots: new Set(['trigger', ...Object.keys(this.binding().slots ?? {})]),
      }),
      this.part().style,
    ),
  );

  private readonly keepFocus = (event: Event) => {
    event.preventDefault();
  };
  private readonly linksWithinPage = useLinksWithinPage(() => {
    this.open.set(false);
  });
  private readonly onOpen = (next: boolean) => {
    this.open.set(next);
  };
  /** What a visitor's window tells of the keyboard and of a press in it. */
  private readonly leaving = {
    onCloseAutoFocus: (event: Event) => this.linksWithinPage.giveBack(event, this.opener()),
    onClick: this.linksWithinPage.follow,
  };

  protected readonly drawn = computed((): Record<string, unknown> =>
    this.onCanvas
      ? {
          ...this.settings(),
          title: this.part().title || this.i18n.t('builder_canvas.unnamed'),
          open: true,
          modal: false,
          transition: false,
          content: { ...this.mark(this.part()), onOpenAutoFocus: this.keepFocus, onCloseAutoFocus: this.keepFocus },
          close: {
            ...this.mark({ nodeId: staticChildId(this.part().nodeId!, 'trigger') }),
            [BUILDER_CANVAS_CLOSE_ATTRIBUTE]: '',
          },
        }
      : { ...this.settings(), open: this.open(), content: this.leaving, 'onUpdate:open': this.onOpen },
  );

  constructor() {
    // Its title is the heading of all it holds, whatever stands around its button.
    provideElementHeading(() => 3);
  }
}
