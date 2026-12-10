'use client';

import { useSyncExternalStore } from 'react';
import type { AirlineCode } from '@/lib/flights/types';
import { createPersistedStore, isRecord } from '@/lib/store/persistedStore';

/**
 * Notification centre state, kept in localStorage:
 * the inbox, followed airlines and when we last checked prices/campaigns.
 */

export type InboxKind = 'price-drop' | 'campaign' | 'info';

export interface InboxItem {
  id: string;
  kind: InboxKind;
  title: string;
  body: string;
  href?: string;
  airline?: AirlineCode;
  createdAt: string; // ISO
  read: boolean;
}

export interface AlertsState {
  inbox: InboxItem[];
  followedAirlines: AirlineCode[];
  seenCampaignIds: string[];
  /** The user's switch; the browser permission is checked separately. */
  browserNotifications: boolean;
  lastPriceCheckAt: string | null;
  lastCampaignCheckAt: string | null;
}

export type AlertsAction =
  | { type: 'push'; items: InboxItem[] }
  | { type: 'markRead'; id: string }
  | { type: 'markAllRead' }
  | { type: 'clearInbox' }
  | { type: 'toggleFollow'; airline: AirlineCode }
  | { type: 'markCampaignsSeen'; ids: string[] }
  | { type: 'setBrowserNotifications'; enabled: boolean }
  | { type: 'priceChecked'; at: string }
  | { type: 'campaignsChecked'; at: string };

const INBOX_LIMIT = 50;
const SEEN_LIMIT = 300;

const initial: AlertsState = {
  inbox: [],
  followedAirlines: [],
  seenCampaignIds: [],
  browserNotifications: true,
  lastPriceCheckAt: null,
  lastCampaignCheckAt: null,
};

function reducer(state: AlertsState, action: AlertsAction): AlertsState {
  switch (action.type) {
    case 'push':
      if (action.items.length === 0) return state;
      return { ...state, inbox: [...action.items, ...state.inbox].slice(0, INBOX_LIMIT) };
    case 'markRead':
      return { ...state, inbox: state.inbox.map((i) => (i.id === action.id ? { ...i, read: true } : i)) };
    case 'markAllRead':
      return state.inbox.some((i) => !i.read) ? { ...state, inbox: state.inbox.map((i) => ({ ...i, read: true })) } : state;
    case 'clearInbox':
      return { ...state, inbox: [] };
    case 'toggleFollow': {
      const on = state.followedAirlines.includes(action.airline);
      return {
        ...state,
        followedAirlines: on
          ? state.followedAirlines.filter((a) => a !== action.airline)
          : [...state.followedAirlines, action.airline],
      };
    }
    case 'markCampaignsSeen': {
      const fresh = action.ids.filter((id) => !state.seenCampaignIds.includes(id));
      if (fresh.length === 0) return state;
      return { ...state, seenCampaignIds: [...state.seenCampaignIds, ...fresh].slice(-SEEN_LIMIT) };
    }
    case 'setBrowserNotifications':
      return { ...state, browserNotifications: action.enabled };
    case 'priceChecked':
      return { ...state, lastPriceCheckAt: action.at };
    case 'campaignsChecked':
      return { ...state, lastCampaignCheckAt: action.at };
  }
}

export const alertsStore = createPersistedStore<AlertsState, AlertsAction>({
  key: 'travel-friend:alerts',
  version: 1,
  initial,
  reducer,
  revive(raw) {
    if (!isRecord(raw) || !Array.isArray(raw.inbox)) return null;
    return { ...initial, ...(raw as Partial<AlertsState>) };
  },
});

export function useAlerts() {
  const state = useSyncExternalStore(alertsStore.subscribe, alertsStore.getState, alertsStore.getServerState);
  return { ...state, unread: state.inbox.filter((i) => !i.read).length, dispatch: alertsStore.dispatch };
}
