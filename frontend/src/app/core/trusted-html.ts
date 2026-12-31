import { Injectable, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import type { SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { injectApp } from './injector';

const MOST_KEPT = 500;

/** `make`, which gives the same object for the same text, of the texts asked for last. */
function kept<T>(make: (text: string) => T): (text: string) => T {
  const made = new Map<string, T>();
  return (text) => {
    const known = made.get(text);
    if (known !== undefined) return known;
    const value = make(text);
    made.set(text, value);
    if (made.size > MOST_KEPT) made.delete(made.keys().next().value!);
    return value;
  };
}

/**
 * Angular compares what a template binds by identity: with a new object at every check it would put the same HTML in the
 * page again, or load the same frame again, each time anything beside it changed.
 */
@Injectable({ providedIn: 'root' })
class TrustedValues {
  private readonly sanitizer = inject(DomSanitizer);
  readonly html = kept(text => this.sanitizer.bypassSecurityTrustHtml(text));
  readonly url = kept(text => this.sanitizer.bypassSecurityTrustResourceUrl(text));
}

/**
 * HTML the application made or cleaned itself, put in the page as it is. Never for what a visitor or a third party wrote:
 * that goes through the sanitiser first (`shared/utils/sanitize*`), as in every caller here.
 */
export const trustedHtml = (html: string | null | undefined): SafeHtml => injectApp(TrustedValues).html(html ?? '');

/** The address of a frame that the application chose itself. */
export const trustedUrl = (url: string | null | undefined): SafeResourceUrl => injectApp(TrustedValues).url(url ?? '');
