import type { Metadata } from 'next';
import { MegaphoneIcon } from '@/components/icons';
import { CampaignRadar } from '@/components/kampanyalar/CampaignRadar';
import { PageHeader } from '@/components/PageShell';
import { getCampaignFeed } from '@/lib/campaigns/campaignService';

export const metadata: Metadata = { title: 'Kampanya Radarı' };

export default async function CampaignsPage() {
  // Cached for hours (tag "campaigns"); refreshed by /api/cron/refresh-campaigns.
  const feed = await getCampaignFeed();
  // The day the feed was built, in Türkiye time — used for the first render.
  const feedDay = new Date(Date.parse(feed.fetchedAt) + 3 * 3_600_000).toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<MegaphoneIcon size={24} />}
        eyebrow="Kampanya Radarı"
        title="Havayolu kampanyaları tek yerde"
        description="THY, Pegasus, AJet ve SunExpress indirimlerini son biletleme tarihi ve uçuş dönemiyle gör; takip ettiğin havayolu yeni kampanya duyurunca bildirim al."
      />
      <CampaignRadar campaigns={feed.campaigns} feedDay={feedDay} sources={feed.sources} />
    </div>
  );
}
