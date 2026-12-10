import type { CustomScope } from '@/lib/trip/types';
import type { AirlineCode, FareServices } from './types';

export interface Airline {
  code: AirlineCode;
  name: string;
  short: string;
  /** Tailwind classes for the monogram badge (not a logo). */
  badge: string;
  /** Preferred airports, in order: departures use the first one the place has. */
  bases: string[];
  /** Airports it connects through. */
  hubs: string[];
  serves: CustomScope[];
  priceFactor: number;
  flightsPerDay: number;
  /** Chance an itinerary has one stop even when a direct one is possible. */
  stopChance: number;
  fare: (international: boolean) => { name: string; services: FareServices };
}

/**
 * Sample fare rules for the mock service. They are simplified and
 * intentionally varied so filters have something to work with; they are not
 * the carriers' real fare conditions.
 */
export const AIRLINES: Record<AirlineCode, Airline> = {
  TK: {
    code: 'TK',
    name: 'Türk Hava Yolları',
    short: 'THY',
    badge: 'bg-red-600 text-white',
    bases: ['IST', 'ESB'],
    hubs: ['IST', 'ESB'],
    serves: ['domestic', 'nearby', 'europe', 'longhaul'],
    priceFactor: 1.2,
    flightsPerDay: 3,
    stopChance: 0.1,
    fare: (intl) => ({
      name: 'EcoFly',
      services: { personalItem: true, cabinBagKg: 8, checkedBagKg: intl ? 20 : 15, meal: true, seatSelection: true },
    }),
  },
  PC: {
    code: 'PC',
    name: 'Pegasus',
    short: 'Pegasus',
    badge: 'bg-orange-400 text-white',
    bases: ['SAW', 'ESB', 'ADB', 'AYT'],
    hubs: ['SAW', 'ESB', 'ADB', 'AYT'],
    serves: ['domestic', 'nearby', 'europe'],
    priceFactor: 0.82,
    flightsPerDay: 2,
    stopChance: 0.3,
    fare: () => ({
      name: 'Temel',
      services: { personalItem: true, cabinBagKg: null, checkedBagKg: null, meal: false, seatSelection: false },
    }),
  },
  VF: {
    code: 'VF',
    name: 'AJet',
    short: 'AJet',
    badge: 'bg-indigo-950 text-white',
    bases: ['SAW', 'ESB', 'ADB', 'AYT'],
    hubs: ['SAW', 'ESB', 'ADB', 'AYT'],
    serves: ['domestic', 'nearby', 'europe'],
    priceFactor: 0.88,
    flightsPerDay: 2,
    stopChance: 0.25,
    fare: () => ({
      name: 'EcoJet',
      services: { personalItem: true, cabinBagKg: 8, checkedBagKg: 15, meal: false, seatSelection: false },
    }),
  },
  XQ: {
    code: 'XQ',
    name: 'SunExpress',
    short: 'SunExpress',
    badge: 'bg-yellow-300 text-ocean-950',
    bases: ['ADB', 'AYT', 'SAW'],
    hubs: ['ADB', 'AYT'],
    serves: ['domestic', 'europe'],
    priceFactor: 0.95,
    flightsPerDay: 1,
    stopChance: 0.2,
    fare: () => ({
      name: 'SunClassic',
      services: { personalItem: true, cabinBagKg: 8, checkedBagKg: 20, meal: true, seatSelection: false },
    }),
  },
};

export const AIRLINE_CODES = Object.keys(AIRLINES) as AirlineCode[];
