import { Component, computed, input } from '@angular/core';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { BlogPost } from '@shared/openapi/types.gen';
import { WebsideBlogPostCardDesktop } from '@app/components/variants/webside/blog/post/card/desktop';
import { WebsideBlogPostCardMobile } from '@app/components/variants/webside/blog/post/card/mobile';
import { useDevice } from '@app/composables/use-device';

@Component({
  selector: 'app-webside-blog-posts-carousel',
  imports: [UiAttrs, UiCarousel, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './carousel.html',
})
export class WebsideBlogPostsCarousel {
  readonly posts = input.required<BlogPost[]>();
  readonly title = input<string>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly device = useDevice();

  protected readonly BlogPostCard = computed(() =>
    this.device.isMobileOrTablet() ? WebsideBlogPostCardMobile : WebsideBlogPostCardDesktop,
  );
}
