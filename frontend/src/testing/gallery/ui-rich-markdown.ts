import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { STOREFRONT_CONTEXT } from '@core/storefront-context';
import { UiMarkdown } from '../../app/ui/markdown/markdown';
import { showGallery } from './harness';

const TEXT = `# Title

Hello **bold** and *em* with \`code\`, ~~gone~~, a [page](/cart), a [site](https://example.com/x) and <kbd>Ctrl</kbd>.<br>Next line

## Second
### Third
#### Fourth

- one
- two
  1. inner
- [x] done
- [ ] open

> A quote

> [!NOTE]
> A note with \`code\`

> [!WARNING]
> First
>
> Second

| Left | Centre | Right |
|---|:-:|--:|
| 1 | 2 | \`3\` |
| 4 | 5 | 6 |

\`\`\`js [cart.js]
const total = 1 + 1;
\`\`\`

\`\`\`
plain
\`\`\`

![A chair](/img/logo-navbar.svg)

---

The end <script>window.hacked = true</script>.`;

/** A text of every kind the assistant may write, and the same text as it arrives. */
@Component({
  selector: 'gallery-markdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiMarkdown],
  host: { 'data-host': '' },
  template: `
    <main class="grid max-w-5xl grid-cols-2 gap-10 p-6">
      <section id="whole"><ui-markdown [value]="text" rootClass="*:first:mt-0 *:last:mb-0" /></section>
      <section id="arriving"><ui-markdown [value]="arrived()" [streaming]="length() < text.length" rootClass="*:first:mt-0 *:last:mb-0" /></section>
    </main>
    <button id="more" class="fixed end-2 bottom-2 border bg-default p-2" (click)="length.set(length() + 7)">More</button>
  `,
})
class MarkdownPage {
  protected readonly text = TEXT;
  protected readonly length = signal(0);
  protected readonly arrived = computed(() => TEXT.slice(0, this.length()));
}

showGallery(MarkdownPage, [{ provide: STOREFRONT_CONTEXT, useValue: { publicConfig: { mediaStreamPath: 'https://assets.example/media_stream-image' } } }]);
