/**
 * DRAFT — RSS / Atom campaign source. Not registered yet.
 *
 * Use it for feeds that publish promotions as items (airline newsroom feeds,
 * deal blogs, a Google Alerts RSS for "Pegasus kampanya" …).
 *
 * What a real implementation still needs:
 * - A proper XML parser (e.g. `fast-xml-parser`) instead of the regex below.
 * - Extracting the numbers (percent / price / dates) from title + description.
 *   Start with Turkish patterns such as /%\s?(\d{1,2})/ and /(\d[\d.]*)\s?TL[’']?den/,
 *   and keep items you can't parse out of the feed rather than guessing.
 * - Respect the feed's update interval; the cache in campaignService already
 *   limits how often this runs.
 */
import type { AirlineCode } from '@/lib/flights/types';
import type { CampaignSource } from '../campaignService';
import type { Campaign } from '../types';

interface RssOptions {
  name: string;
  url: string;
  airline: AirlineCode;
}

function hashId(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

const tag = (xml: string, name: string) =>
  xml.match(new RegExp(`<${name}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`))?.[1]?.trim() ?? '';

export function rssSource({ name, url, airline }: RssOptions): CampaignSource {
  return {
    name,
    async fetch() {
      const res = await fetch(url, { headers: { accept: 'application/rss+xml, application/xml' } });
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      const xml = await res.text();
      const items = xml.split(/<item[\s>]/).slice(1);

      return items.flatMap((item): Campaign[] => {
        const title = tag(item, 'title');
        const link = tag(item, 'link');
        const percent = title.match(/%\s?(\d{1,2})/);
        if (!title || !percent) return []; // only keep what we can understand
        const published = new Date(tag(item, 'pubDate') || Date.now());
        const day = published.toISOString().slice(0, 10);
        return [
          {
            id: `rss-${hashId(`${airline}|${link || title}`)}`,
            airline,
            title,
            description: tag(item, 'description').replace(/<[^>]+>/g, '').slice(0, 280),
            kind: 'percent',
            value: Number(percent[1]),
            scopes: ['domestic', 'nearby', 'europe', 'longhaul'],
            destinations: [],
            origins: [],
            // Feeds rarely carry windows: leave a conservative default and
            // show "Koşullar için kaynağa bakın" in the UI.
            bookingStart: day,
            bookingEnd: day,
            travelStart: day,
            travelEnd: day,
            weekdays: [],
            conditions: ['Ayrıntılar ve koşullar için kaynağa bakın.'],
            tags: [],
            publishedAt: published.toISOString(),
            source: { kind: 'rss', name, url: link || url },
          },
        ];
      });
    },
  };
}
