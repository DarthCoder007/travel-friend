'use client';

import { useState, type ReactNode } from 'react';
import {
  ArrowRightIcon,
  BuildingIcon,
  CoffeeIcon,
  HomeIcon,
  MapPinIcon,
  ParkingIcon,
  PotIcon,
  ShieldCheckIcon,
  SnowflakeIcon,
  StarIcon,
  WavesIcon,
  WifiIcon,
} from '@/components/icons';
import { FEATURE_LABELS, ratingLabel } from '@/lib/stays/results';
import type { StayFeature, StayOffer } from '@/lib/stays/types';
import { formatTL } from '@/lib/trip/calc';

const FEATURE_ICONS: Record<StayFeature, ReactNode> = {
  freeCancellation: <ShieldCheckIcon size={14} />,
  breakfast: <CoffeeIcon size={14} />,
  wifi: <WifiIcon size={14} />,
  pool: <WavesIcon size={14} />,
  kitchen: <PotIcon size={14} />,
  parking: <ParkingIcon size={14} />,
  airConditioning: <SnowflakeIcon size={14} />,
};

/** Highlighted features first, in a stable order. */
const FEATURE_ORDER: StayFeature[] = ['freeCancellation', 'breakfast', 'pool', 'kitchen', 'wifi', 'parking', 'airConditioning'];
const HIGHLIGHT: StayFeature[] = ['freeCancellation', 'breakfast'];

type Props = {
  offer: StayOffer;
  cheapest: boolean;
  topRated: boolean;
  onSend: () => void;
};

export function StayCard({ offer, cheapest, topRated, onSend }: Props) {
  const { listing: l } = offer;
  const isAirbnb = l.provider === 'airbnb';
  const features = FEATURE_ORDER.filter((f) => l.features.includes(f));

  return (
    <article
      aria-label={`${l.name}, toplam ${formatTL(offer.totalPrice)}`}
      className={`overflow-hidden rounded-3xl bg-white shadow-sm ring-1 transition hover:shadow-md ${
        cheapest ? 'ring-2 ring-emerald-400' : topRated ? 'ring-2 ring-amber-400' : 'ring-ocean-100'
      }`}>
      <div className="grid sm:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[13rem_minmax(0,1fr)_14rem]">
        {/* Photo (live data), or a gradient placeholder */}
        <div className={`relative flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br sm:h-full sm:min-h-44 ${l.accent}`}>
          <StayPhoto photos={l.photos ?? []} alt={l.name} icon={isAirbnb ? <HomeIcon size={44} /> : <BuildingIcon size={44} />} />
          <span
            className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${
              isAirbnb ? 'bg-rose-500 text-white' : 'bg-ocean-700 text-white'
            }`}>
            {isAirbnb ? (!l.live || l.live.sourceName === 'Airbnb' ? 'Airbnb' : 'Kiralık Ev') : 'Otel'}
          </span>
          {(cheapest || topRated) && (
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-1">
              {cheapest && (
                <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                  En Uygun
                </span>
              )}
              {topRated && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold tracking-wide text-ocean-950 uppercase">
                  En Yüksek Puan
                </span>
              )}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col gap-3 p-5">
          <div>
            <p className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-ocean-900/50">
              <span>{l.typeLabel ?? l.type}</span>
              {l.stars && (
                <span className="flex text-amber-400" aria-label={`${l.stars} yıldız`}>
                  {Array.from({ length: l.stars }, (_, i) => (
                    <StarIcon key={i} size={12} filled />
                  ))}
                </span>
              )}
              {l.superhost && <span className="text-rose-600">· Süper Ev Sahibi</span>}
            </p>
            <h3 className="mt-0.5 text-base font-semibold text-ocean-950">{l.name}</h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-ocean-900/60">
              <MapPinIcon size={13} /> {l.neighborhood}
              {l.distanceKm != null && ` · merkeze ${l.distanceKm.toLocaleString('tr-TR')} km`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-ocean-700 px-2 py-1 font-mono text-sm font-semibold text-white tabular-nums">
              {l.rating.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            </span>
            <span className="text-sm">
              <span className="font-semibold text-ocean-950">{ratingLabel(l.rating)}</span>
              <span className="text-ocean-900/50"> · {l.reviews.toLocaleString('tr-TR')} yorum</span>
              {isAirbnb && (
                <span className="ml-1 text-xs text-ocean-900/50">
                  (★ {(l.rating / 2).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                </span>
              )}
            </span>
          </div>

          <ul className="flex flex-wrap gap-1.5" aria-label="Öne çıkan özellikler">
            {features.map((f) => (
              <li
                key={f}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${
                  HIGHLIGHT.includes(f)
                    ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                    : 'bg-ocean-50 text-ocean-800 ring-ocean-100'
                }`}>
                {FEATURE_ICONS[f]} {FEATURE_LABELS[f]}
              </li>
            ))}
            {!l.live && !l.features.includes('freeCancellation') && (
              <li className="rounded-full px-2.5 py-1 text-[11px] font-medium text-ocean-900/40 ring-1 ring-ocean-100">
                İade edilemez
              </li>
            )}
          </ul>

          <p className="text-xs text-ocean-900/50">
            {isAirbnb
              ? [
                  'Tüm ev',
                  `${l.bedrooms} yatak odası`,
                  l.beds && `${l.beds} yatak`,
                  l.bathrooms && `${l.bathrooms} banyo`,
                  `en fazla ${l.maxGuests} misafir`,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : `${offer.units} oda · oda başı en fazla ${l.maxGuests} misafir`}
          </p>
          {l.live && (
            <p className="text-[11px] text-ocean-900/45">
              Fiyat kaynağı: {l.live.sourceName}
              {l.live.url && (
                <>
                  {' · '}
                  <a
                    href={l.live.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="font-semibold text-ocean-700 underline-offset-2 hover:underline">
                    Sitesinde gör
                  </a>
                </>
              )}
            </p>
          )}
        </div>

        {/* Price */}
        <div className="flex flex-col justify-between gap-3 border-t border-ocean-100 p-5 sm:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l">
          <div className="flex items-end justify-between gap-3 lg:block lg:text-right">
            <div>
              <p className="text-xs text-ocean-900/50">
                Gecelik <span className="font-mono font-semibold text-ocean-900 tabular-nums">{formatTL(offer.nightlyTotal)}</span>
              </p>
              <p className="font-mono text-2xl font-semibold text-ocean-950 tabular-nums">{formatTL(offer.totalPrice)}</p>
              <p className="text-xs text-ocean-900/50">
                Toplam · {offer.nights} gece{!isAirbnb && ` · ${offer.units} oda`}
              </p>
              {offer.cleaningFee > 0 && (
                <p className="text-[11px] text-ocean-900/40">Temizlik ücreti {formatTL(offer.cleaningFee)} dahil</p>
              )}
              {l.live && <PriceTransparency includes={offer.priceIncludes} rental={isAirbnb} />}
            </div>
            {offer.left != null && <p className="text-xs font-semibold text-coral-600">Son {offer.left} oda</p>}
          </div>
          <button
            type="button"
            onClick={onSend}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-coral-500 px-4 text-sm font-semibold text-white shadow-md shadow-coral-500/25 transition hover:bg-coral-600">
            Seyahat Planına Aktar
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

/** Tries each photo in turn; when none loads, the gradient + icon stays. */
function StayPhoto({ photos, alt, icon }: { photos: string[]; alt: string; icon: ReactNode }) {
  const [index, setIndex] = useState(0);
  const src = photos[index];
  return (
    <>
      <span className="text-white/80">{icon}</span>
      {src && (
        // Remote hosts vary per provider, so a plain <img> instead of next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setIndex((i) => i + 1)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {photos.length > 1 && src && (
        <span className="absolute right-3 bottom-3 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white">
          {photos.length} fotoğraf
        </span>
      )}
    </>
  );
}

/** What the live total includes, only as far as the source tells us. */
function PriceTransparency({ includes, rental }: { includes: StayOffer['priceIncludes']; rental: boolean }) {
  if (includes?.taxes && (includes.cleaning || !rental)) {
    return (
      <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <ShieldCheckIcon size={12} />
        {rental ? 'Net Toplam Fiyat (Vergi & Temizlik Dahil)' : 'Net Toplam Fiyat (Vergiler Dahil)'}
      </p>
    );
  }
  if (includes?.cleaning && rental) {
    return (
      <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
        Temizlik ücreti dahil · vergiler kaynakta netleşir
      </p>
    );
  }
  return <p className="mt-1.5 text-[11px] text-ocean-900/45">Vergi ve ek ücretler kaynakta netleşir</p>;
}
