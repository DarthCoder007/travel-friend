'use client';

import type { AirlineCode } from '@/lib/flights/types';
import { showBrowserNotification } from './browserNotifications';
import { alertsStore, type InboxKind } from './notificationsStore';
import { toast, type ToastTone } from './toastStore';

export interface NotifyInput {
  kind: InboxKind;
  title: string;
  body: string;
  href?: string;
  airline?: AirlineCode;
  /** Same tag replaces an earlier browser notification instead of stacking. */
  tag: string;
  tone?: ToastTone;
  /** Also show an OS-level notification (if the user allowed it). Default true. */
  browser?: boolean;
  /** Show a toast. Default true. */
  inApp?: boolean;
}

/** One call → inbox entry + toast + browser notification. */
export function notify(n: NotifyInput) {
  alertsStore.dispatch({
    type: 'push',
    items: [
      {
        id: crypto.randomUUID(),
        kind: n.kind,
        title: n.title,
        body: n.body,
        href: n.href,
        airline: n.airline,
        createdAt: new Date().toISOString(),
        read: false,
      },
    ],
  });
  if (n.inApp !== false) {
    toast({
      title: n.title,
      body: n.body,
      tone: n.tone ?? 'success',
      action: n.href ? { label: 'Görüntüle', href: n.href } : undefined,
      duration: 9000,
    });
  }
  if (n.browser !== false && alertsStore.getState().browserNotifications) {
    showBrowserNotification({ title: n.title, body: n.body, tag: n.tag, url: n.href });
  }
}
