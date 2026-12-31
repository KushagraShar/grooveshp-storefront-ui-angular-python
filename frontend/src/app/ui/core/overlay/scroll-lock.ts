import { listen } from './dom';

/** How many open overlays keep the page from scrolling. */
let locks = 0;
let restore: (() => void) | undefined;

/** Keeps the page behind an overlay from scrolling, without the jump its scrollbar would leave. Returns what releases it. */
export function lockScroll(): () => void {
  if (locks++ === 0) restore = holdPage();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0) restore?.();
  };
}

function holdPage(): () => void {
  const { body, documentElement: html } = document;
  const { overflow } = body.style;
  const scrollbar = window.innerWidth - html.clientWidth;
  if (scrollbar > 0) {
    body.style.paddingRight = `${scrollbar}px`;
    body.style.marginRight = '0px';
    html.style.setProperty('--scrollbar-width', `${scrollbar}px`);
  }
  body.style.overflow = 'hidden';
  // iOS scrolls the page under a touch even when `<body>` may not overflow.
  const stopTouch = isIOS() ? listen(document, 'touchmove', preventPageScroll, { passive: false }) : undefined;

  return () => {
    body.style.paddingRight = '';
    body.style.marginRight = '';
    html.style.removeProperty('--scrollbar-width');
    body.style.overflow = overflow;
    stopTouch?.();
  };
}

function isIOS(): boolean {
  return /iP(?:ad|hone|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 2 && /Macintosh/.test(navigator.userAgent));
}

function preventPageScroll(event: TouchEvent): void {
  if (event.target instanceof Element && scrollsItself(event.target)) return;
  if (event.touches.length === 1 && event.cancelable) event.preventDefault();
}

function scrollsItself(element: Element | null): boolean {
  if (!element || element === document.body) return false;
  const { overflowX, overflowY } = getComputedStyle(element);
  return overflowX === 'scroll' || overflowY === 'scroll'
    || (overflowX === 'auto' && element.clientWidth < element.scrollWidth)
    || (overflowY === 'auto' && element.clientHeight < element.scrollHeight)
    || scrollsItself(element.parentElement);
}
