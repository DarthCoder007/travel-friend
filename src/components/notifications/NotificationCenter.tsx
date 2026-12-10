'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BellIcon,
  CloseIcon,
  MegaphoneIcon,
  RefreshIcon,
  SearchIcon,
  ZapIcon,
} from '@/components/icons';
import { AirlineBadge } from '@/components/ucuslar/FlightCard';
import { MoneyInput } from '@/components/ui/fields';
import {
  requestNotificationPermission,
  useNotificationPermission,
} from '@/lib/alerts/browserNotifications';
import { fetchCampaignFeed, toggleFollowAirline } from '@/lib/alerts/campaignWatch';
import { useAlerts, type InboxItem } from '@/lib/alerts/notificationsStore';
import { checkSavedRoutes } from '@/lib/alerts/priceCheck';
import { toast } from '@/lib/alerts/toastStore';
import { campaignSearchParams, campaignStatus, daysLeft, discountLabel } from '@/lib/campaigns/rules';
import type { Campaign } from '@/lib/campaigns/types';
import { isoDate, shortDate } from '@/lib/dates';
import { AIRLINE_CODES, AIRLINES } from '@/lib/flights/airlines';
import { queryToSearchParams } from '@/lib/flights/flightService';
import { findPlace } from '@/lib/flights/places';
import { isBelowTarget, useSavedRoutes, type SavedRoute } from '@/lib/flights/savedRoutes';
import { formatTL } from '@/lib/trip/calc';
import { onOpenNotificationCenter, type CenterTab } from './events';

const rtf = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' });
function timeAgo(iso: string): string {
  const min = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (Math.abs(min) < 60) return rtf.format(min, 'minute');
  const h = Math.round(min / 60);
  if (Math.abs(h) < 24) return rtf.format(h, 'hour');
  return rtf.format(Math.round(h / 24), 'day');
}

/** Bell in the header → drawer with saved routes, inbox and campaign radar. */
export function NotificationCenter() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { routes } = useSavedRoutes();
  const { unread } = useAlerts();
  const [tab, setTab] = useState<CenterTab>('routes');
  const [feed, setFeed] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; campaigns: Campaign[] }>({
    status: 'idle',
    campaigns: [],
  });

  const loadCampaigns = () => {
    if (feed.status === 'loading' || feed.status === 'done') return;
    setFeed({ status: 'loading', campaigns: [] });
    fetchCampaignFeed().then(
      (f) => setFeed({ status: 'done', campaigns: f.campaigns }),
      () => setFeed({ status: 'error', campaigns: [] }),
    );
  };

  const show = (next: CenterTab) => {
    setTab(next);
    if (next === 'campaigns') loadCampaigns();
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  // Other components (SaveRouteBar, …) can open a given tab.
  const showRef = useRef(show);
  useEffect(() => {
    showRef.current = show;
  });
  useEffect(() => onOpenNotificationCenter((t) => showRef.current(t)), []);

  const tabs: { id: CenterTab; label: string; count?: number }[] = [
    { id: 'routes', label: 'Kayıtlı Rotalar', count: routes.length },
    { id: 'inbox', label: 'Bildirimler', count: unread },
    { id: 'campaigns', label: 'Kampanyalar' },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => show(unread ? 'inbox' : 'routes')}
        aria-haspopup="dialog"
        aria-label={`Bildirim merkezi${unread ? `, ${unread} okunmamış` : ''}`}
        className="relative flex min-h-11 items-center gap-2 rounded-full bg-ocean-50 px-3 text-sm font-medium text-ocean-800 ring-1 ring-ocean-100 transition hover:bg-ocean-100 md:px-4">
        <BellIcon size={18} />
        <span className="hidden lg:inline">Bildirimler</span>
        {(unread > 0 || routes.length > 0) && (
          <span
            className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white ${
              unread ? 'bg-coral-500' : 'bg-ocean-600'
            }`}>
            {unread || routes.length}
          </span>
        )}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="center-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // backdrop click
        }}
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-[#f7fbff] p-0 shadow-2xl backdrop:bg-ocean-950/40 backdrop:backdrop-blur-sm">
        <div className="flex h-full flex-col">
          <header className="border-b border-ocean-100 bg-white px-5 pt-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="center-title" className="text-base font-semibold text-ocean-950">
                Bildirim Merkezi
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="Kapat"
                className="flex h-11 w-11 items-center justify-center rounded-full text-ocean-900/60 transition hover:bg-ocean-50">
                <CloseIcon size={20} />
              </button>
            </div>
            <div role="tablist" aria-label="Bildirim merkezi bölümleri" className="-mb-px mt-2 flex gap-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`center-tab-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls="center-panel"
                  onClick={() => {
                    setTab(t.id);
                    if (t.id === 'campaigns') loadCampaigns();
                  }}
                  className={`flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition ${
                    tab === t.id ? 'border-coral-500 text-ocean-950' : 'border-transparent text-ocean-900/50 hover:text-ocean-800'
                  }`}>
                  {t.label}
                  {!!t.count && (
                    <span
                      className={`rounded-full px-1.5 text-[11px] font-bold ${
                        t.id === 'inbox' ? 'bg-coral-500 text-white' : 'bg-ocean-100 text-ocean-700'
                      }`}>
                      {t.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </header>

          <div id="center-panel" role="tabpanel" aria-labelledby={`center-tab-${tab}`} className="flex-1 overflow-y-auto p-4">
            {tab === 'routes' && <RoutesTab onNavigate={close} />}
            {tab === 'inbox' && <InboxTab onNavigate={close} />}
            {tab === 'campaigns' && <CampaignsTab feed={feed} onNavigate={close} />}
          </div>
        </div>
      </dialog>
    </>
  );
}

/* ================= Routes ================= */

function RoutesTab({ onNavigate }: { onNavigate: () => void }) {
  const { routes } = useSavedRoutes();
  const { lastPriceCheckAt } = useAlerts();
  const [busy, setBusy] = useState<'check' | 'simulate' | null>(null);
  const hasTargets = routes.some((r) => r.alert.enabled && r.alert.targetPrice != null);

  const run = async (simulateDrop: boolean) => {
    setBusy(simulateDrop ? 'simulate' : 'check');
    try {
      const s = await checkSavedRoutes({ simulateDrop });
      if (s.triggered === 0) {
        toast({
          tone: 'info',
          title: s.checked ? `${s.checked} rota kontrol edildi` : 'Kontrol edilecek rota yok',
          body: simulateDrop
            ? 'Simülasyon için hedef fiyatı olan ve alarmı açık bir rota gerekli.'
            : s.checked
              ? 'Hiçbir rota hedef fiyatının altına düşmedi.'
              : s.skipped
                ? 'Kayıtlı rotaların tarihi geçmiş.'
                : 'Önce bir uçuş araması yapıp rotayı kaydet.',
        });
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ocean-100">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy != null || routes.length === 0}
            onClick={() => run(false)}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-ocean-600 px-3 text-sm font-semibold text-white transition hover:bg-ocean-700 disabled:opacity-50">
            <RefreshIcon size={16} className={busy === 'check' ? 'animate-spin' : ''} />
            {busy === 'check' ? 'Kontrol ediliyor…' : 'Fiyatları Kontrol Et'}
          </button>
          <button
            type="button"
            disabled={busy != null || !hasTargets}
            onClick={() => run(true)}
            title="Test için: alarmı açık rotaların fiyatını hedefin biraz altına çeker"
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-coral-50 px-3 text-sm font-semibold text-coral-700 ring-1 ring-coral-200 transition hover:bg-coral-100 disabled:opacity-50">
            <ZapIcon size={16} /> İndirim Simüle Et
          </button>
        </div>
        <p className="mt-2 text-[11px] text-ocean-900/50">
          {lastPriceCheckAt ? `Son kontrol ${timeAgo(lastPriceCheckAt)}. ` : ''}Uygulama açıkken 6 saatte bir otomatik kontrol
          edilir. Simülasyon yalnızca test içindir.
        </p>
        <BrowserNotificationsRow />
      </section>

      {routes.length === 0 ? (
        <Empty>
          Uçuş aradıktan sonra <strong className="text-ocean-800">Bu Rotayı Kaydet</strong>’e bas; hedef fiyatın altına
          düşünce sana haber verelim.
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {routes.map((r) => (
            <li key={r.id}>
              <SavedRouteCard route={r} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BrowserNotificationsRow() {
  const permission = useNotificationPermission();
  const { browserNotifications, dispatch } = useAlerts();

  let text: ReactNode;
  let action: ReactNode = null;
  if (permission === 'unsupported') {
    text = 'Bu tarayıcı bildirimleri desteklemiyor; uygulama içi bildirimler çalışır.';
  } else if (permission === 'denied') {
    text = 'Tarayıcı bildirimleri engellendi. Site ayarlarından izin verebilirsin.';
  } else if (permission === 'default') {
    text = 'Fiyat düşünce masaüstü bildirimi de al.';
    action = (
      <button
        type="button"
        onClick={async () => {
          const result = await requestNotificationPermission();
          if (result === 'granted') {
            dispatch({ type: 'setBrowserNotifications', enabled: true });
            toast({ tone: 'success', title: 'Tarayıcı bildirimleri açık' });
          }
        }}
        className="min-h-9 shrink-0 rounded-lg bg-ocean-50 px-3 text-xs font-semibold text-ocean-700 ring-1 ring-ocean-200 hover:bg-ocean-100">
        İzin ver
      </button>
    );
  } else {
    text = browserNotifications ? 'Tarayıcı bildirimleri açık.' : 'Tarayıcı bildirimleri kapalı.';
    action = (
      <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-ocean-800">
        <input
          type="checkbox"
          checked={browserNotifications}
          onChange={(e) => dispatch({ type: 'setBrowserNotifications', enabled: e.target.checked })}
          className="h-4 w-4 accent-coral-500"
        />
        Açık
      </label>
    );
  }

  return (
    <div className="mt-3 flex items-center justify-between gap-3 border-t border-ocean-100 pt-3 text-xs text-ocean-900/60">
      <span className="flex items-center gap-2">
        <BellIcon size={14} className="shrink-0" /> {text}
      </span>
      {action}
    </div>
  );
}

function SavedRouteCard({ route: r, onNavigate }: { route: SavedRoute; onNavigate: () => void }) {
  const router = useRouter();
  const { dispatch } = useSavedRoutes();
  const from = findPlace(r.query.from);
  const to = findPlace(r.query.to);
  const reached = isBelowTarget(r);
  const change = r.initialPrice && r.currentPrice ? Math.round(((r.currentPrice - r.initialPrice) / r.initialPrice) * 100) : 0;
  const pax = r.query.adults + r.query.children;
  const past = r.query.departDate < isoDate(new Date());

  return (
    <article className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ${reached ? 'ring-emerald-300' : 'ring-ocean-100'}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ocean-950">
            {from?.city ?? r.query.from} → {to?.city ?? r.query.to}
          </h3>
          <p className="text-xs text-ocean-900/50">
            {shortDate(r.query.departDate)}
            {r.query.returnDate ? ` – ${shortDate(r.query.returnDate)}` : ' · tek yön'} · {pax} yolcu
            {past && <span className="ml-1 font-semibold text-coral-600">· tarihi geçti</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dispatch({ type: 'remove', id: r.id })}
          aria-label={`${to?.city ?? 'Rota'} kaydını sil`}
          className="flex h-9 w-9 items-center justify-center rounded-full text-ocean-900/40 transition hover:bg-coral-50 hover:text-coral-600">
          <CloseIcon size={16} />
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl bg-ocean-50/70 px-3 py-2">
          <dt className="text-ocean-900/50">Güncel fiyat</dt>
          <dd className="font-mono text-sm font-semibold text-ocean-950 tabular-nums">
            {r.currentPrice != null ? formatTL(r.currentPrice) : '—'}
            {change !== 0 && (
              <span className={`ml-1 font-sans text-[11px] ${change < 0 ? 'text-emerald-600' : 'text-coral-600'}`}>
                {change < 0 ? '▼' : '▲'} %{Math.abs(change)}
              </span>
            )}
          </dd>
        </div>
        <div className="rounded-xl bg-ocean-50/70 px-3 py-2">
          <dt className="text-ocean-900/50">En düşük görülen</dt>
          <dd className="font-mono text-sm font-semibold text-ocean-950 tabular-nums">
            {r.lowestPrice != null ? formatTL(r.lowestPrice) : '—'}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex items-end gap-2">
        <MoneyInput
          label="Hedef fiyat"
          className="flex-1"
          value={r.alert.targetPrice}
          placeholder="Hedef yok"
          onChange={(v) => dispatch({ type: 'setTarget', id: r.id, targetPrice: v })}
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-2 text-xs font-medium text-ocean-800">
          <input
            type="checkbox"
            checked={r.alert.enabled}
            onChange={(e) => dispatch({ type: 'toggleAlert', id: r.id, enabled: e.target.checked })}
            className="h-4 w-4 accent-coral-500"
          />
          Alarm
        </label>
      </div>

      {reached && (
        <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          Fiyat hedefinin altında!
          {r.alert.notifiedAt && <span className="font-normal"> · bildirildi {timeAgo(r.alert.notifiedAt)}</span>}
        </p>
      )}

      <button
        type="button"
        onClick={() => {
          onNavigate();
          router.push(`/ucuslar?${queryToSearchParams(r.query).toString()}`);
        }}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ocean-50 text-sm font-semibold text-ocean-700 ring-1 ring-ocean-200 transition hover:bg-ocean-100">
        <SearchIcon size={16} /> Uçuşları aç
      </button>
    </article>
  );
}

/* ================= Inbox ================= */

function InboxTab({ onNavigate }: { onNavigate: () => void }) {
  const router = useRouter();
  const { inbox, unread, dispatch } = useAlerts();

  if (inbox.length === 0) {
    return (
      <Empty>
        Henüz bildirim yok. Fiyat alarmı kurduğun rotalar ucuzladığında ya da takip ettiğin havayolları kampanya
        duyurduğunda burada göreceksin.
      </Empty>
    );
  }

  const open = (item: InboxItem) => {
    dispatch({ type: 'markRead', id: item.id });
    if (item.href) {
      onNavigate();
      router.push(item.href);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end gap-1">
        <button
          type="button"
          disabled={!unread}
          onClick={() => dispatch({ type: 'markAllRead' })}
          className="min-h-9 rounded-lg px-3 text-xs font-semibold text-ocean-700 hover:bg-ocean-50 disabled:opacity-40">
          Tümünü okundu işaretle
        </button>
        <button
          type="button"
          onClick={() => dispatch({ type: 'clearInbox' })}
          className="min-h-9 rounded-lg px-3 text-xs font-semibold text-ocean-900/50 hover:bg-ocean-50">
          Temizle
        </button>
      </div>
      <ul className="flex flex-col gap-2">
        {inbox.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => open(item)}
              className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left ring-1 transition hover:bg-white ${
                item.read ? 'bg-white/60 ring-ocean-100' : 'bg-white shadow-sm ring-coral-200'
              }`}>
              {item.airline ? (
                <AirlineBadge code={item.airline} size="sm" />
              ) : (
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    item.kind === 'price-drop' ? 'bg-emerald-500 text-white' : 'bg-ocean-600 text-white'
                  }`}>
                  {item.kind === 'price-drop' ? <BellIcon size={13} /> : <MegaphoneIcon size={13} />}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ocean-950">{item.title}</span>
                <span className="mt-0.5 block text-xs text-ocean-900/60">{item.body}</span>
                <span className="mt-1 block text-[11px] text-ocean-900/40">{timeAgo(item.createdAt)}</span>
              </span>
              {!item.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-coral-500" aria-label="okunmadı" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================= Campaigns ================= */

function CampaignsTab({
  feed,
  onNavigate,
}: {
  feed: { status: 'idle' | 'loading' | 'done' | 'error'; campaigns: Campaign[] };
  onNavigate: () => void;
}) {
  const router = useRouter();
  const { followedAirlines } = useAlerts();
  const today = isoDate(new Date());
  const active = feed.campaigns
    .filter((c) => campaignStatus(c, today) === 'active')
    .sort((a, b) => a.bookingEnd.localeCompare(b.bookingEnd));

  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ocean-100">
        <p className="text-sm font-semibold text-ocean-950">Kampanya bildirimleri</p>
        <p className="text-xs text-ocean-900/50">Takip ettiğin havayolları yeni kampanya duyurunca haber verelim.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {AIRLINE_CODES.map((code) => {
            const on = followedAirlines.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={on}
                onClick={() => toggleFollowAirline(code, feed.status === 'done' ? feed.campaigns : undefined)}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-sm ring-1 transition ${
                  on ? 'bg-ocean-50 font-semibold text-ocean-800 ring-ocean-300' : 'text-ocean-900/70 ring-ocean-100 hover:bg-ocean-50/60'
                }`}>
                <AirlineBadge code={code} size="sm" />
                <span className="flex-1 text-left">{AIRLINES[code].short}</span>
                <BellIcon size={14} className={on ? 'text-coral-500' : 'text-ocean-900/30'} />
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold text-ocean-950">Son fırsatlar</p>
        <Link href="/kampanyalar" onClick={onNavigate} className="text-xs font-semibold text-coral-600 hover:underline">
          Kampanya Radarı’nı aç →
        </Link>
      </div>

      {feed.status === 'loading' && <p className="text-sm text-ocean-900/50">Kampanyalar yükleniyor…</p>}
      {feed.status === 'error' && <p className="text-sm text-coral-600">Kampanyalar alınamadı. Biraz sonra tekrar dene.</p>}
      {feed.status === 'done' && (
        <ul className="flex flex-col gap-2">
          {active.slice(0, 4).map((c) => {
            const { big, small } = discountLabel(c);
            const left = daysLeft(c, today);
            return (
              <li key={c.id} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ocean-100">
                <div className="flex items-start gap-3">
                  <AirlineBadge code={c.airline} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ocean-950">{c.title}</p>
                    <p className="text-xs text-ocean-900/50">
                      <span className="font-semibold text-coral-600">
                        {big}
                        {small.startsWith('’') ? small : ` ${small}`}
                      </span>{' '}
                      · {left === 0 ? 'son gün!' : `${left} gün kaldı`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate();
                    router.push(`/ucuslar?${campaignSearchParams(c, undefined, today).toString()}`);
                  }}
                  className="mt-2 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-coral-500 text-xs font-semibold text-white transition hover:bg-coral-600">
                  <SearchIcon size={14} /> Bu Kampanyayla Uçuş Ara
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-ocean-200 bg-white/70 px-6 py-10 text-center text-sm text-ocean-900/60">
      {children}
    </div>
  );
}
