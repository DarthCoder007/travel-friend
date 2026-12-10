/**
 * DRAFT — campaign page scraper. Not registered yet.
 *
 * Before scraping an airline's campaign page:
 * - Check the site's terms of use and robots.txt; prefer an official API,
 *   affiliate/partner feed or newsletter where one exists.
 * - Identify the client honestly (User-Agent with your app name) and keep the
 *   request rate low: the 'hours' cache + a daily cron is plenty.
 * - Pages change: keep one small `parse` function per airline, cover it with a
 *   saved-HTML fixture test, and let a failure surface in `feed.sources`
 *   instead of throwing away the whole feed.
 * - Many campaign pages render with JavaScript. If the HTML is empty, look for
 *   the JSON endpoint the page itself calls, or run a headless browser in a
 *   separate worker (not inside a route handler).
 */
import type { AirlineCode } from '@/lib/flights/types';
import type { CampaignSource } from '../campaignService';
import type { Campaign } from '../types';

interface PageOptions {
  name: string;
  url: string;
  airline: AirlineCode;
  /** Airline-specific HTML → campaigns mapping. Return [] for anything unclear. */
  parse: (html: string, ctx: { url: string; airline: AirlineCode }) => Campaign[];
}

export function airlinePageSource({ name, url, airline, parse }: PageOptions): CampaignSource {
  return {
    name,
    async fetch() {
      const res = await fetch(url, {
        headers: { 'user-agent': 'TravelFriendCampaignBot/0.1 (+campaign radar)', accept: 'text/html' },
      });
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      const campaigns = parse(await res.text(), { url, airline });
      return campaigns.map((c) => ({ ...c, airline, source: { kind: 'page', name, url } }));
    },
  };
}
