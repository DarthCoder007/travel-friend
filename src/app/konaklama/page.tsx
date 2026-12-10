import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHeader } from '@/components/PageShell';
import { CardSkeleton } from '@/components/Skeleton';
import { StaysExplorer } from '@/components/konaklama/StaysExplorer';

export const metadata: Metadata = { title: 'Konaklama' };

export default function StaysPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        navKey="stays"
        eyebrow="2 · Konaklama"
        title="Airbnb & Oteller"
        description="Evleri ve otelleri gecelik fiyat, toplam tutar, puan ve olanaklara göre kıyasla; beğendiğini tek tıkla bütçene aktar."
      />
      <Suspense fallback={<CardSkeleton className="h-64" />}>
        <StaysExplorer />
      </Suspense>
    </div>
  );
}
