'use client';

import { useSyncExternalStore } from 'react';

export type ToastTone = 'success' | 'info' | 'warning';

export interface Toast {
  id: string;
  title: string;
  body?: string;
  tone: ToastTone;
  action?: { label: string; href: string };
  /** ms; 0 keeps it until dismissed. */
  duration: number;
}

/** In-memory toast queue (not persisted). */
let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const EMPTY: Toast[] = [];

export function toast(t: Omit<Toast, 'id' | 'duration' | 'tone'> & { tone?: ToastTone; duration?: number }): string {
  const id = crypto.randomUUID();
  const next: Toast = { tone: 'info', duration: 6000, ...t, id };
  toasts = [...toasts, next].slice(-4);
  emit();
  return id;
}

export function dismissToast(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => toasts,
    () => EMPTY,
  );
}
