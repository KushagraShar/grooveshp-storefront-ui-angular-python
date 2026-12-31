import { DestroyRef, Directive, PLATFORM_ID, TemplateRef, ViewContainerRef, inject } from '@angular/core';
import type { OnInit } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Draws a template at the end of `<body>`, where no ancestor can clip it or cover it. The template still belongs to the
 * component it is written in. On the server it draws nothing.
 *
 * ```html
 * @if (presence.present()) { <ng-template uiPortal><div role="dialog">...</div></ng-template> }
 * ```
 */
@Directive({ selector: 'ng-template[uiPortal]' })
export class UiPortal implements OnInit {
  private readonly template = inject(TemplateRef);
  private readonly container = inject(ViewContainerRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Not earlier: as Angular puts the view around this template in the page, it takes the nodes of the template along. */
  ngOnInit(): void {
    if (!this.isBrowser) return;
    const view = this.container.createEmbeddedView(this.template);
    // What `@if` blocks add later lands beside their anchors, which are root nodes too.
    document.body.append(...view.rootNodes as Node[]);
    // Angular takes a component out by its host alone, which these nodes are not in.
    this.destroyRef.onDestroy(() => (view.rootNodes as ChildNode[]).forEach(node => node.remove()));
  }
}
