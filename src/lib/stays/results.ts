import type { StayFeature, StayOffer, StayProvider, StaySortKey } from './types';

export interface StayHighlights {
  cheapestId: string | null;
  topRatedId: string | null;
  minNightly: number;
  maxNightly: number;
}

export function analyzeStays(offers: StayOffer[]): StayHighlights {
  if (offers.length === 0) return { cheapestId: null, topRatedId: null, minNightly: 0, maxNightly: 0 };
  let cheapest = offers[0];
  let top = offers[0];
  let min = Infinity;
  let max = 0;
  for (const o of offers) {
    if (o.totalPrice < cheapest.totalPrice) cheapest = o;
    // Top rated needs a meaningful number of reviews.
    const better =
      o.listing.reviews >= 20 &&
      (o.listing.rating > top.listing.rating ||
        (o.listing.rating === top.listing.rating && o.totalPrice < top.totalPrice) ||
        top.listing.reviews < 20);
    if (better) top = o;
    min = Math.min(min, o.nightlyTotal);
    max = Math.max(max, o.nightlyTotal);
  }
  return { cheapestId: cheapest.listing.id, topRatedId: top.listing.id, minNightly: min, maxNightly: max };
}

export type ProviderFilter = 'all' | StayProvider;

export interface StayFilters {
  provider: ProviderFilter;
  minNightly: number | null;
  maxNightly: number | null;
  minRating: number | null; // 0–10
  freeCancellation: boolean;
  breakfast: boolean;
}

export const EMPTY_STAY_FILTERS: StayFilters = {
  provider: 'all',
  minNightly: null,
  maxNightly: null,
  minRating: null,
  freeCancellation: false,
  breakfast: false,
};

const has = (o: StayOffer, f: StayFeature) => o.listing.features.includes(f);

export function filterStays(offers: StayOffer[], f: StayFilters): StayOffer[] {
  return offers.filter(
    (o) =>
      (f.provider === 'all' || o.listing.provider === f.provider) &&
      (f.minNightly == null || o.nightlyTotal >= f.minNightly) &&
      (f.maxNightly == null || o.nightlyTotal <= f.maxNightly) &&
      (f.minRating == null || o.listing.rating >= f.minRating) &&
      (!f.freeCancellation || has(o, 'freeCancellation')) &&
      (!f.breakfast || has(o, 'breakfast')),
  );
}

export function sortStays(offers: StayOffer[], key: StaySortKey, h: StayHighlights): StayOffer[] {
  const list = [...offers];
  switch (key) {
    case 'price':
      return list.sort((a, b) => a.totalPrice - b.totalPrice);
    case 'rating':
      return list.sort((a, b) => b.listing.rating - a.listing.rating || b.listing.reviews - a.listing.reviews);
    case 'recommended': {
      // Value for money: rating (with review confidence) against price, plus a nudge for perks.
      const minPrice = Math.min(...list.map((o) => o.totalPrice));
      const score = (o: StayOffer) => {
        const confidence = Math.min(1, Math.log10(o.listing.reviews + 1) / 2.5);
        const quality = (o.listing.rating / 10) * (0.7 + 0.3 * confidence);
        const perks = (has(o, 'freeCancellation') ? 0.03 : 0) + (has(o, 'breakfast') ? 0.03 : 0);
        return quality + perks - 0.35 * (o.totalPrice / minPrice - 1);
      };
      const rank = (o: StayOffer) => (o.listing.id === h.cheapestId ? 0 : o.listing.id === h.topRatedId ? 1 : 2);
      return list.sort((a, b) => rank(a) - rank(b) || score(b) - score(a));
    }
  }
}

export function ratingLabel(r: number): string {
  if (r >= 9) return 'Harika';
  if (r >= 8) return 'Çok iyi';
  if (r >= 7) return 'İyi';
  return 'Fena değil';
}

export const FEATURE_LABELS: Record<StayFeature, string> = {
  freeCancellation: 'Ücretsiz iptal',
  breakfast: 'Kahvaltı dahil',
  wifi: 'Wi-Fi',
  pool: 'Havuz',
  kitchen: 'Mutfak',
  parking: 'Otopark',
  airConditioning: 'Klima',
};
