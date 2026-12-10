/** Helpers shared by the live stay providers (server only). */
import { ACCENTS } from '../mock/generator';
import type { AirbnbType, StayFeature } from '../types';

/** Rental kind from a provider's description, Turkish or English. */
export function rentalType(text: string): AirbnbType {
  const t = text.toLocaleLowerCase('tr');
  if (/villa/.test(t)) return 'Villa';
  if (/bungal/.test(t)) return 'Bungalov';
  if (/dağ evi|kulübe|cabin|chalet/.test(t)) return 'Dağ Evi';
  if (/mağara|cave/.test(t)) return 'Mağara Ev';
  if (/taş (ev|konak)|stone house/.test(t)) return 'Taş Konak';
  if (/loft/.test(t)) return 'Loft';
  if (/stüdyo|studio/.test(t)) return 'Stüdyo';
  if (/tüm ev|müstakil|\bev\b|house|home|cottage|townhouse/.test(t)) return 'Müstakil Ev';
  return 'Daire';
}

/** App features from amenity names, Turkish or English. Paid extras ("Breakfast ($)") don't count. */
export function featuresFromAmenities(amenities: string[]): StayFeature[] {
  const list = amenities.map((a) => a.toLocaleLowerCase('tr').trim());
  const has = (re: RegExp) => list.some((a) => re.test(a));
  const features: StayFeature[] = [];
  if (has(/^(free |ücretsiz )?(breakfast|kahvaltı)$/)) features.push('breakfast');
  if (has(/wi-?fi|kablosuz/)) features.push('wifi');
  if (has(/pool|havuz/)) features.push('pool');
  if (has(/kitchen|mutfak/)) features.push('kitchen');
  if (has(/parking|park alanı|otopark/)) features.push('parking');
  if (has(/air conditioning|klima/)) features.push('airConditioning');
  return features;
}

/** First number before one of the words, e.g. count(info, ['kişilik', 'sleeps']). */
export function countIn(text: string, pattern: RegExp): number | undefined {
  const n = Number(text.match(pattern)?.[1]);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Only https links reach the page; optionally limited to some hosts. */
export function safeUrl(u: unknown, hostRe?: RegExp): string | undefined {
  if (typeof u !== 'string') return undefined;
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
    if (hostRe && !hostRe.test(url.hostname)) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** https image URLs only (mixed content would be blocked anyway). */
export function photoUrls(list: unknown[], pick: (item: unknown) => unknown, max = 6): string[] {
  const out: string[] = [];
  for (const item of list) {
    const u = safeUrl(pick(item));
    if (u?.startsWith('https://') && !out.includes(u)) out.push(u);
    if (out.length >= max) break;
  }
  return out;
}

export function accentFor(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ACCENTS[(h >>> 0) % ACCENTS.length];
}
