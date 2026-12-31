import { computed, signal } from '@angular/core';
import { onDestroy } from '@core/lifecycle';
import { BUILDER_REFERENCE_CAPS } from '@shared/constants/builder-assistant';
import type { BuilderReference } from '@shared/schemas/builder-assistant';
import { cutReference } from '@app/utils/builder-reference';
import type { ReferenceSize } from '@app/utils/builder-reference';
import { drawReferenceTiles, measureReferenceImage } from '@app/utils/builder-reference-images';

/** The formats a picture of a design may come in: the browser draws each again in one the gateway reads. */
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const HTML_NAME = /\.html?$/i;

/** What the file dialog and the drop area take. */
export const BUILDER_REFERENCE_ACCEPT = [...IMAGE_TYPES, 'text/html', '.html', '.htm'].join(',');

/** The most bytes and pixels of a picture the browser is asked to open: past them a phone or an old laptop runs out of memory. */
const IMAGE_MOST_BYTES = 50 * 1024 * 1024;
const IMAGE_MOST_PIXELS = 64_000_000;

/** Why a file is not taken, or a picture not sent. */
export type BuilderReferenceProblem =
  | 'kind'
  | 'tooManyImages'
  | 'oneHtml'
  | 'imageTooLarge'
  | 'imageBroken'
  | 'htmlTooLarge'
  | 'htmlEncoding'
  | 'htmlEmpty';

interface Attached {
  id: string;
  name: string;
}

interface AttachedImage extends Attached, ReferenceSize {
  file: File;
}

/** One file of the design as the person sees it. */
export type BuilderReferenceItem = Attached &
  (
    | { kind: 'html' }
    | {
        kind: 'image';
        /** The share of its height that is sent, from its top. */
        shown: number;
      }
  );

/**
 * A design a person gives the assistant to plan a page from: up to
 * `BUILDER_REFERENCE_CAPS.images` pictures of it and one HTML file. Both
 * places that take one (the assistant's panel, "New page") hold it here and
 * draw it with `components/builder/reference-field.ts`.
 *
 * A file is checked as it is added, so the person knows before anything is
 * sent what will not be: a file that is refused, with why, and the bottom of
 * a picture too tall for the caps. The pictures are drawn only by `prepare`.
 * The HTML is text from start to end: nothing of it is ever drawn.
 */
export function useBuilderReference() {
  const images = signal<AttachedImage[]>([]);
  const html = signal<(Attached & { text: string }) | undefined>(undefined);
  const textsAreMine = signal(false);
  const problems = signal<{ name: string; problem: BuilderReferenceProblem }[]>([]);
  const drawing = signal(false);
  /** How many times files were given that are not all looked at yet. */
  const waiting = signal(0);
  /** Whether files are being looked at, or the pictures drawn. */
  const busy = computed(() => drawing() || waiting() > 0);

  const cuts = computed(() => cutReference(images()));
  const items = computed<BuilderReferenceItem[]>(() => [
    ...images().map(({ id, name }, index) => ({ id, name, kind: 'image' as const, shown: cuts()[index]!.shown })),
    ...(html() ? [{ id: html()!.id, name: html()!.name, kind: 'html' as const }] : []),
  ]);
  const empty = computed(() => items().length === 0);

  /** Ends when the design is let go: what was still being looked at then is not taken. */
  let left = new AbortController();
  /** Ends when nobody waits for the pictures being drawn any more. */
  let drawn = new AbortController();
  onDestroy(() => {
    left.abort();
    drawn.abort();
  });

  async function addImage(file: File, signal: AbortSignal): Promise<BuilderReferenceProblem | undefined> {
    if (images().length >= BUILDER_REFERENCE_CAPS.images) return 'tooManyImages';
    if (file.size > IMAGE_MOST_BYTES) return 'imageTooLarge';
    const size = await measureReferenceImage(file);
    if (signal.aborted) return undefined;
    if (!size?.width || !size.height) return 'imageBroken';
    if (size.width * size.height > IMAGE_MOST_PIXELS) return 'imageTooLarge';
    images.set([...images(), { id: crypto.randomUUID(), name: file.name, file, ...size }]);
  }

  async function addHtml(file: File, signal: AbortSignal): Promise<BuilderReferenceProblem | undefined> {
    if (html()) return 'oneHtml';
    if (file.size > BUILDER_REFERENCE_CAPS.htmlBytes) return 'htmlTooLarge';
    let text: string;
    try {
      // Another encoding read as UTF-8 would be sent as nonsense, Greek first of all.
      text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    } catch {
      return 'htmlEncoding';
    }
    if (signal.aborted) return undefined;
    if (text.trim() === '') return 'htmlEmpty';
    html.set({ id: crypto.randomUUID(), name: file.name, text });
  }

  function addOne(
    file: File,
    signal: AbortSignal,
  ): Promise<BuilderReferenceProblem | undefined> | BuilderReferenceProblem {
    if (IMAGE_TYPES.includes(file.type)) return addImage(file, signal);
    return file.type === 'text/html' || HTML_NAME.test(file.name) ? addHtml(file, signal) : 'kind';
  }

  let looked: Promise<void> = Promise.resolve();

  async function look(files: readonly File[], signal: AbortSignal): Promise<void> {
    for (const file of files) {
      if (signal.aborted) return;
      const problem = await addOne(file, signal);
      if (problem && !signal.aborted) problems.set([...problems(), { name: file.name, problem }]);
    }
  }

  /**
   * Takes the files that can be sent, in their order, and says why of each
   * other one. Files given while others are looked at wait for them: one drop
   * comes in two parts, what the field's kinds refuse and the rest.
   */
  function add(files: readonly File[]): Promise<void> {
    if (files.length === 0) return looked;
    if (waiting() === 0) problems.set([]);
    waiting.update((n) => n + 1);
    const { signal } = left;
    looked = looked.then(() => look(files, signal)).finally(() => waiting.update((n) => n - 1));
    return looked;
  }

  function remove(id: string): void {
    images.set(images().filter((image) => image.id !== id));
    if (html()?.id === id) html.set(undefined);
    problems.set([]);
  }

  /** Ends the drawing under way, if any: `prepare` gives nothing, and the files stay. */
  function stop(): void {
    drawn.abort();
  }

  function clear(): void {
    stop();
    left.abort();
    left = new AbortController();
    images.set([]);
    html.set(undefined);
    textsAreMine.set(false);
    problems.set([]);
  }

  /**
   * The design as it is sent, its pictures drawn now; nothing when one of
   * them cannot be drawn, which `problems` then says, or when it was stopped.
   */
  async function prepare(): Promise<BuilderReference | undefined> {
    if (drawing()) return undefined;
    drawing.set(true);
    drawn = new AbortController();
    const { signal } = drawn;
    try {
      if (waiting() === 0) problems.set([]);
      await looked;
      if (signal.aborted || empty() || problems().length > 0) return undefined;
      const parts: BuilderReference['images'] = [];
      for (const [index, { file, name }] of images().entries()) {
        const tiles = await drawReferenceTiles(file, cuts()[index]!.tiles, signal);
        if (signal.aborted) return undefined;
        if (!tiles) {
          problems.set([{ name, problem: 'imageBroken' }]);
          return undefined;
        }
        parts.push(...tiles);
      }
      return { images: parts, html: html()?.text ?? '', textsAreMine: textsAreMine() };
    } finally {
      drawing.set(false);
    }
  }

  return { items, textsAreMine, problems, busy, empty, add, remove, stop, clear, prepare };
}
