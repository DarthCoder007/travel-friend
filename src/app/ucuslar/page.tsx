import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHeader } from '@/components/PageShell';
import { CardSkeleton } from '@/components/Skeleton';
import { FlightsExplorer } from '@/components/ucuslar/FlightsExplorer';

export const metadata: Metadata = { title: 'Uçuş Kıyasla' };

export default function FlightsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        navKey="flights"
        eyebrow="1 · Uçuş Kıyasla"
        title="En uygun uçuşu bul"
        description="THY, Pegasus, AJet ve SunExpress uçuşlarını fiyat, süre, aktarma ve dahil hizmetlere göre yan yana karşılaştır; beğendiğini tek tıkla bütçene aktar."
      />
      <Suspense fallback={<CardSkeleton className="h-72" />}>
        <FlightsExplorer />
      </Suspense>
    </div>
  );
}
