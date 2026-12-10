'use client';

import { useSyncExternalStore } from 'react';

/**
 * Web Notification API helpers.
 *
 * Notifications are shown with `new Notification()` while the app is open.
 * For alerts when the site is closed, register a service worker and use the
 * Push API (see src/app/api/cron/price-alerts/route.ts).
 */

export type PermissionState = NotificationPermission | 'unsupported';

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function current(): PermissionState {
  return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';
}

let watching = false;
function watchPermission() {
  if (watching || typeof navigator === 'undefined' || !navigator.permissions) return;
  watching = true;
  // Pick up changes made in the browser's site settings.
  navigator.permissions
    .query({ name: 'notifications' })
    .then((status) => status.addEventListener('change', emit))
    .catch(() => {});
}

export function useNotificationPermission(): PermissionState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      watchPermission();
      return () => listeners.delete(l);
    },
    current,
    () => 'default',
  );
}

/** Must be called from a user gesture (click). */
export async function requestNotificationPermission(): Promise<PermissionState> {
  if (current() === 'unsupported') return 'unsupported';
  const result = await Notification.requestPermission();
  emit();
  return result;
}

export function showBrowserNotification({
  title,
  body,
  tag,
  url,
}: {
  title: string;
  body: string;
  tag: string;
  url?: string;
}): boolean {
  if (current() !== 'granted') return false;
  try {
    const n = new Notification(title, { body, tag, icon: '/favicon.ico', lang: 'tr' });
    n.onclick = () => {
      window.focus();
      if (url) window.location.assign(url);
      n.close();
    };
    return true;
  } catch {
    // Some mobile browsers only allow notifications through a service worker.
    return false;
  }
}
