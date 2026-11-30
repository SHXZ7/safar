export interface PlanStop {
  id: string;
  day: number;
  order: number;
  activityIndex: number;
  activityText: string;
  name: string;
  locationStatus: 'matched' | 'unavailable';
  placeId?: string;
  latitude?: number;
  longitude?: number;
  sourceUrl?: string;
  visitMinutes?: number;
  entryCostEstimate?: number;
}

export interface DayItinerary {
  day: number;
  title: string;
  activities: string[];
  stay?: string;
  transport?: string;
  subtext?: string;
  iconType?: 'bus' | 'cab' | 'train' | 'pin';
  stops?: PlanStop[];
}

export interface BudgetBreakdown {
  stay: number;
  travel: number;
  food: number;
  entry: number;
  totalSpent: number;
  totalBudget: number;
}

export interface TripPlanResult {
  destination: string;
  origin: string;
  duration: string;
  durationDays: number;
  travelWindow?: string;
  travelerCount?: number;
  budget: string;
  budgetEstimated?: number;
  region: 'kerala' | 'himachal' | 'rajasthan' | 'other';
  travelStyle: string;
  toolSteps: string[];
  summary: string;
  weatherAlert?: string;
  budgetBreakdown?: BudgetBreakdown;
  itinerary: DayItinerary[];
}

export function calculateBudgetBreakdown(budgetString: string, estimated?: number, durationDays?: number): BudgetBreakdown {
  let budget = estimated || 0;
  if (!budget) {
    const num = budgetString.replace(/[^\d]/g, '');
    budget = num ? parseInt(num, 10) : 15000;
  }
  if (!Number.isFinite(budget) || budget <= 0) budget = 15000;

  const stay = durationDays === 1 ? 0 : Math.round(budget * 0.42);
  const travel = Math.round(budget * 0.24);
  const food = Math.round(budget * 0.16);
  const entry = Math.round(budget * 0.05);
  const totalSpent = stay + travel + food + entry;

  return {
    stay,
    travel,
    food,
    entry,
    totalSpent,
    totalBudget: budget,
  };
}

export function detectDayIcon(title: string, transport?: string): 'bus' | 'cab' | 'train' | 'pin' {
  const combined = `${title} ${transport || ''}`.toLowerCase();
  if (combined.includes('train') || combined.includes('rail') || combined.includes('irctc')) {
    return 'train';
  }
  if (combined.includes('bus') || combined.includes('ksrtc') || combined.includes('volvo')) {
    return 'bus';
  }
  if (combined.includes('cab') || combined.includes('taxi') || combined.includes('driver') || combined.includes('car')) {
    return 'cab';
  }
  return 'pin';
}

export function normalizeTripPlan(plan: Partial<TripPlanResult> & { destination: string }): TripPlanResult {
  const budget = plan.budget || '₹15,000';
  const durationDays = plan.durationDays || plan.itinerary?.length;
  const freshEstimate = calculateBudgetBreakdown(budget, plan.budgetEstimated, durationDays);
  const breakdown = plan.budgetBreakdown?.totalBudget === freshEstimate.totalBudget && !(durationDays === 1 && plan.budgetBreakdown.stay > 0)
    ? plan.budgetBreakdown : freshEstimate;

  const normalizedItinerary = (plan.itinerary || []).map((item, idx) => ({
    day: item.day || idx + 1,
    title: item.title || `Day ${idx + 1} Itinerary`,
    activities: item.activities || ['Local exploration', 'Sightseeing'],
    stops: item.stops,
    stay: item.stay,
    transport: item.transport,
    iconType: item.iconType || detectDayIcon(item.title || '', item.transport),
    subtext: item.subtext || item.transport || (item.activities && item.activities[0]) || 'Local sightseeing',
  }));

  return {
    destination: plan.destination,
    origin: plan.origin || 'Bengaluru',
    duration: plan.duration || '3 days',
    durationDays: plan.durationDays || normalizedItinerary.length || 3,
    travelWindow: plan.travelWindow,
    travelerCount: plan.travelerCount,
    budget,
    budgetEstimated: plan.budgetEstimated || breakdown.totalBudget,
    region: plan.region || 'kerala',
    travelStyle: plan.travelStyle || `${plan.destination} Discovery`,
    toolSteps: plan.toolSteps || ['Route planned', 'Accommodations found'],
    summary: plan.summary || `Trip to ${plan.destination}`,
    budgetBreakdown: breakdown,
    weatherAlert: plan.weatherAlert,
    itinerary: normalizedItinerary,
  };
}

export interface PlanDiffResult {
  hasChanges: boolean;
  budgetDiff?: {
    oldBudget: string;
    newBudget: string;
  };
  changedDays: Record<
    number,
    {
      oldDay: DayItinerary;
      newDay: DayItinerary;
      titleChanged: boolean;
      activitiesChanged: boolean;
      stayChanged: boolean;
      transportChanged: boolean;
    }
  >;
}

export function computePlanDiff(
  oldPlan: TripPlanResult | null | undefined,
  newPlan: TripPlanResult
): PlanDiffResult {
  if (!oldPlan) {
    return { hasChanges: false, changedDays: {} };
  }

  let hasChanges = false;
  let budgetDiff: { oldBudget: string; newBudget: string } | undefined;

  // Check budget change
  const oldBudgetNum = parseInt(oldPlan.budget.replace(/\D/g, ''), 10) || 0;
  const newBudgetNum = parseInt(newPlan.budget.replace(/\D/g, ''), 10) || 0;
  if (oldBudgetNum && newBudgetNum && oldBudgetNum !== newBudgetNum) {
    budgetDiff = {
      oldBudget: oldPlan.budget,
      newBudget: newPlan.budget,
    };
    hasChanges = true;
  }

  const changedDays: PlanDiffResult['changedDays'] = {};

  for (const newDay of newPlan.itinerary) {
    const oldDay = oldPlan.itinerary.find((d) => d.day === newDay.day);
    if (!oldDay) {
      hasChanges = true;
      continue;
    }

    const titleChanged = oldDay.title.trim().toLowerCase() !== newDay.title.trim().toLowerCase();
    const activitiesChanged =
      JSON.stringify(oldDay.activities || []) !== JSON.stringify(newDay.activities || []);
    const stayChanged = (oldDay.stay || '').trim() !== (newDay.stay || '').trim();
    const transportChanged = (oldDay.transport || '').trim() !== (newDay.transport || '').trim();

    if (titleChanged || activitiesChanged || stayChanged || transportChanged) {
      hasChanges = true;
      changedDays[newDay.day] = {
        oldDay,
        newDay,
        titleChanged,
        activitiesChanged,
        stayChanged,
        transportChanged,
      };
    }
  }

  return { hasChanges, budgetDiff, changedDays };
}

