import type { AirlineCode } from '@/lib/flights/types';
import type { CustomScope } from '@/lib/trip/types';

export type CampaignKind = 'percent' | 'from-price' | 'fixed-off';

/**
 * One airline promotion, normalised from whatever source it came from
 * (mock data today; RSS, airline pages or a partner API later).
 * Dates are yyyy-mm-dd in Türkiye time.
 */
export interface Campaign {
  /** Stable across fetches — used to detect "new" campaigns for notifications. */
  id: string;
  airline: AirlineCode;
  title: string;
  description: string;
  kind: CampaignKind;
  /** Headline number: 40 (%), 899 (TL'den), 500 (TL indirim). */
  value: number;
  /** Route scopes the campaign covers. */
  scopes: CustomScope[];
  /** Flight place ids it is limited to (empty → any in scope). */
  destinations: string[];
  /** Departure place ids (empty → any). */
  origins: string[];
  /** Booking (ticketing) window — "son biletleme tarihi" is bookingEnd. */
  bookingStart: string;
  bookingEnd: string;
  /** Travel window — "uçuş dönemi". */
  travelStart: string;
  travelEnd: string;
  /** 0 = Sunday … 6 = Saturday; empty → every day. */
  weekdays: number[];
  /** Plain-language conditions shown under "Koşullar". */
  conditions: string[];
  promoCode?: string;
  /** Only some travellers qualify (students, 65+…): not applied to mock prices. */
  eligibility?: string;
  tags: string[];
  publishedAt: string; // ISO
  /** Where the campaign was found. */
  source: { kind: 'mock' | 'rss' | 'page' | 'api'; name: string; url?: string };
}

export type CampaignStatus = 'active' | 'upcoming' | 'expired';

export interface CampaignFeed {
  campaigns: Campaign[];
  fetchedAt: string;
  /** Per-source outcome, so one broken scraper doesn't hide the rest. */
  sources: { name: string; ok: boolean; count: number; error?: string }[];
}
