import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHeader } from '@/components/PageShell';
import { PlanBuilder } from '@/components/planla/PlanBuilder';
import { CardSkeleton } from '@/components/Skeleton';

export const metadata: Metadata = { title: 'Seyahat Planla' };

export default function PlanPage() {
  return (
    <div className="flex flex-col gap-6 print:gap-0">
      <div className="print:hidden">
        <PageHeader
          navKey="plan"
          eyebrow="3 · Seyahat Planla"
          title="Akıllı bütçe hesaplayıcı"
          description="Bütçeni, süreni ve kişi sayını gir; sana uygun rotaları bulalım ve seçtiğin rotanın maliyetini kalem kalem hesaplayalım."
        />
      </div>
      <Suspense
        fallback={
          <div className="flex flex-col gap-6" aria-busy="true" aria-label="Plan yükleniyor">
            <CardSkeleton className="h-44" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <CardSkeleton className="h-72" />
              <CardSkeleton className="h-72" />
              <CardSkeleton className="h-72" />
            </div>
          </div>
        }>
        <PlanBuilder />
      </Suspense>
    </div>
  );
}
