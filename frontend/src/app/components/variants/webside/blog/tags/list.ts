import { Component, computed, signal } from '@angular/core';
import { useI18n } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { useBlogTags } from '@app/composables/use-blog-tags';
import { extractTranslated } from '@app/utils/translate';

@Component({
  selector: 'app-webside-blog-tags-list',
  imports: [UiButton, UiIcon, UiInput],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideBlogTagsList {
  protected readonly extractTranslated = extractTranslated;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useI18n();
    const { data: blogTags } = await useBlogTags();
    const searchQuery = signal('');
    const filteredTags = computed(() => {
      return blogTags?.()?.results?.filter((tag) => {
        return extractTranslated(tag, 'name', locale())?.toLowerCase().includes(searchQuery().toLowerCase());
      });
    });
    return { t, locale, blogTags, searchQuery, filteredTags };
  });
}
