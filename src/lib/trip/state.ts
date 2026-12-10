import { findDestination } from './destinations';
import type {
  CostLines,
  CustomScope,
  DateInput,
  ExtraItem,
  FlightSelection,
  RouteChoice,
  StaySelection,
  Travelers,
  TripPlanState,
} from './types';

export const initialLines: CostLines = {
  flight: { source: 'estimate', manualPerAdult: null, imported: null },
  stay: { source: 'estimate', manualPerRoomNight: null, rooms: null, imported: null },
  food: { status: 'pending', customPerAdultDay: null },
  extras: [],
};

export const initialTripPlan: TripPlanState = {
  params: {
    budget: 60000,
    dates: { mode: 'days', days: 4 },
    travelers: { adults: 2, children: 0 },
  },
  route: null,
  lines: initialLines,
};

export type TripAction =
  // Params
  | { type: 'setBudget'; budget: number | null }
  | { type: 'setDates'; dates: DateInput }
  | { type: 'setTravelers'; travelers: Travelers }
  // Route
  | { type: 'selectRoute'; route: RouteChoice }
  | { type: 'clearRoute' }
  // Flight
  | { type: 'setFlightManual'; perAdult: number | null }
  | { type: 'resetFlight' }
  | { type: 'importFlight'; selection: FlightSelection }
  // Stay
  | { type: 'setStayManual'; perRoomNight: number | null }
  | { type: 'setStayRooms'; rooms: number | null }
  | { type: 'resetStay' }
  | { type: 'importStay'; selection: StaySelection }
  // Food
  | { type: 'acceptFoodSuggestion' }
  | { type: 'setFoodCustom'; perAdultDay: number | null }
  | { type: 'resetFood' }
  // Extras
  | { type: 'addExtra'; item: ExtraItem }
  | { type: 'updateExtra'; id: string; patch: Partial<Omit<ExtraItem, 'id'>> }
  | { type: 'removeExtra'; id: string }
  // Share / import full plan
  | { type: 'replacePlan'; plan: TripPlanState };

/** Starting cost lines for a freshly picked route. */
function linesForRoute(route: RouteChoice): CostLines {
  const extras: ExtraItem[] = [];
  if (route.kind === 'preset') {
    const d = findDestination(route.destinationId);
    if (d) {
      extras.push({
        id: `${d.id}-local`,
        label: 'Şehir içi ulaşım',
        amount: d.prices.localPerAdultDay,
        basis: 'person-day',
      });
    }
  }
  return { ...initialLines, extras };
}

function sameRoute(a: RouteChoice | null, b: RouteChoice): boolean {
  if (!a) return false;
  if (a.kind === 'preset' && b.kind === 'preset') return a.destinationId === b.destinationId;
  if (a.kind === 'custom' && b.kind === 'custom') return a.name === b.name && a.scope === b.scope;
  return false;
}

export function tripReducer(state: TripPlanState, action: TripAction): TripPlanState {
  const { lines } = state;
  switch (action.type) {
    case 'setBudget':
      return { ...state, params: { ...state.params, budget: action.budget } };
    case 'setDates':
      return { ...state, params: { ...state.params, dates: action.dates } };
    case 'setTravelers':
      return { ...state, params: { ...state.params, travelers: action.travelers } };

    case 'selectRoute':
      if (sameRoute(state.route, action.route)) return state;
      return { ...state, route: action.route, lines: linesForRoute(action.route) };
    case 'clearRoute':
      return { ...state, route: null, lines: initialLines };

    case 'setFlightManual':
      return {
        ...state,
        lines: { ...lines, flight: { ...lines.flight, source: 'manual', manualPerAdult: action.perAdult } },
      };
    case 'resetFlight':
      return { ...state, lines: { ...lines, flight: initialLines.flight } };
    case 'importFlight':
      return {
        ...state,
        lines: { ...lines, flight: { ...lines.flight, source: 'imported', imported: action.selection } },
      };

    case 'setStayManual':
      return {
        ...state,
        lines: { ...lines, stay: { ...lines.stay, source: 'manual', manualPerRoomNight: action.perRoomNight } },
      };
    case 'setStayRooms':
      return { ...state, lines: { ...lines, stay: { ...lines.stay, rooms: action.rooms } } };
    case 'resetStay':
      return { ...state, lines: { ...lines, stay: initialLines.stay } };
    case 'importStay':
      return {
        ...state,
        lines: { ...lines, stay: { ...lines.stay, source: 'imported', imported: action.selection } },
      };

    case 'acceptFoodSuggestion':
      return { ...state, lines: { ...lines, food: { ...lines.food, status: 'accepted' } } };
    case 'setFoodCustom':
      return {
        ...state,
        lines: { ...lines, food: { status: 'custom', customPerAdultDay: action.perAdultDay } },
      };
    case 'resetFood':
      return { ...state, lines: { ...lines, food: initialLines.food } };

    case 'addExtra':
      return { ...state, lines: { ...lines, extras: [...lines.extras, action.item] } };
    case 'updateExtra':
      return {
        ...state,
        lines: {
          ...lines,
          extras: lines.extras.map((x) => (x.id === action.id ? { ...x, ...action.patch } : x)),
        },
      };
    case 'removeExtra':
      return { ...state, lines: { ...lines, extras: lines.extras.filter((x) => x.id !== action.id) } };
    case 'replacePlan':
      return action.plan;
  }
}

export function customRoute(name: string, scope: CustomScope): RouteChoice {
  return { kind: 'custom', name: name.trim(), scope };
}
