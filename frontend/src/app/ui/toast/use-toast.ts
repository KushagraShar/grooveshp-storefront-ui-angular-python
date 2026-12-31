import { Injectable, signal } from '@angular/core';
import { injectApp } from '@core/injector';
import type { AvatarOptions } from '../avatar/avatar';
import type { ButtonOptions } from '../button/button';
import { uniqueId } from '../core/overlay/dom';
import type { UiOverrides } from '../core/theme';

/** How long a toast takes to leave, and to pulse when it is said again. */
const ANIMATION_TIME = 200;

/** A button of a toast. It closes the toast, unless `closeOnClick` is `false` or its `onClick` updated the toast. */
export interface ToastAction extends ButtonOptions {
  closeOnClick?: boolean;
}

export interface ToastContent {
  title?: string | (() => string);
  description?: string;
  icon?: string;
  avatar?: AvatarOptions;
  color?: string;
  actions?: readonly ToastAction[];
  /** Milliseconds until it closes by itself; the toaster's own time without it, and never with 0. */
  duration?: number;
  /** Whether a bar shows the time left. */
  progress?: boolean;
  /** Whether it has a button that closes it. */
  close?: boolean;
  ui?: UiOverrides;
  /** Told when the toast closes, by itself or by the visitor. */
  'onUpdate:open'?: (open: boolean) => void;
}

export interface Toast extends ToastContent {
  readonly id: string;
  readonly open: boolean;
}

/** A toast with what is needed to draw it. */
interface ShownToast extends Toast {
  /** How often it was said again while it was on screen. Each time it pulses. */
  readonly repeats: number;
  readonly arrivedAt: number;
}

/** The short messages at the edge of the page. `UiToaster` draws them. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly shown = signal<readonly ShownToast[]>([]);
  readonly toasts = this.shown.asReadonly();
  /** The most there are at a time; the oldest makes room. The toaster sets it. */
  readonly max = signal(5);
  /** Toasts that were updated just now. What was pressed to update one does not close it as well. */
  private readonly updated = new Set<string>();

  /** Shows a toast. One with the `id` of a toast on screen is merged into that one. */
  add(content: ToastContent & { id?: string }): Toast {
    const toast: Toast = { id: uniqueId('toast'), open: true, ...content };
    const known = this.shown().find(({ id }) => id === toast.id);
    const now = Date.now();
    if (known) {
      const isPulsing = now - known.arrivedAt < ANIMATION_TIME;
      this.change(toast.id, isPulsing ? toast : { ...toast, repeats: known.repeats + 1, arrivedAt: now });
    }
    else {
      const max = this.max();
      this.shown.update(toasts => (max > 0 ? [...toasts, { ...toast, repeats: 0, arrivedAt: now }].slice(-max) : []));
    }
    return toast;
  }

  /** Changes a toast on screen, opens it again if it was leaving, and counts its time anew. */
  update(id: string, content: ToastContent): void {
    this.change(id, { ...content, duration: content.duration, open: true });
    this.updated.add(id);
    queueMicrotask(() => this.updated.delete(id));
  }

  remove(id: string): void {
    if (this.updated.has(id)) return;
    this.change(id, { open: false });
    setTimeout(() => this.shown.update(toasts => toasts.filter(toast => toast.id !== id || toast.open)), ANIMATION_TIME);
  }

  clear(): void {
    this.shown.set([]);
  }

  private change(id: string, changes: Partial<ShownToast>): void {
    this.shown.update(toasts => toasts.map(toast => (toast.id === id ? { ...toast, ...changes } : toast)));
  }
}

export const useToast = (): ToastService => injectApp(ToastService);
