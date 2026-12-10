/** Lets any page open the notification centre (bell in the header) on a given tab. */
export type CenterTab = 'routes' | 'inbox' | 'campaigns';

const OPEN_EVENT = 'travel-friend:open-notification-center';

export function openNotificationCenter(tab: CenterTab = 'routes') {
  window.dispatchEvent(new CustomEvent<CenterTab>(OPEN_EVENT, { detail: tab }));
}

/** Kept for existing callers (SaveRouteBar). */
export function openSavedRoutes() {
  openNotificationCenter('routes');
}

export function onOpenNotificationCenter(handler: (tab: CenterTab) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<CenterTab>).detail ?? 'routes');
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
