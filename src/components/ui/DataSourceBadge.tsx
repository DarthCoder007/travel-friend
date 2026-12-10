/** "Canlı veri" / "Örnek veri" chip next to search results; the notice explains a fallback. */
export function DataSourceBadge({ source, notice }: { source: 'mock' | 'live'; notice?: string }) {
  if (source === 'live') {
    return (
      <span
        title="Fiyatlar canlı olarak alındı; satın almadan önce satıcının sitesinde son fiyatı kontrol et."
        className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
        Canlı veri
      </span>
    );
  }
  return (
    <span
      title={notice ?? 'Fiyatlar örnek verilerden üretildi.'}
      className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
      Örnek veri
      {notice && <span className="sr-only"> — {notice}</span>}
    </span>
  );
}
