import type { TripPlanResult, BudgetBreakdown } from './plan-diff';

export type PlanEditResponse =
  | { type: 'question'; text: string }
  | { type: 'error'; text: string }
  | { type: 'proposal'; plan: TripPlanResult; changes: string[]; warnings: string[] };

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid edit response');
  return value as Record<string, unknown>;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new Error('Invalid edit text');
  return value as string[];
}

export function parsePlanEditResponse(raw: unknown, original: TripPlanResult): PlanEditResponse {
  const response = record(raw);
  if (response.type === 'question' || response.type === 'error') {
    if (typeof response.text !== 'string' || !response.text.trim()) throw new Error('Empty edit response');
    return { type: response.type, text: response.text };
  }
  if (response.type !== 'proposal') throw new Error('Unknown edit response');
  const candidate = record(response.plan);
  for (const key of ['destination', 'duration', 'durationDays', 'travelWindow', 'travelerCount', 'region'] as const) {
    if (candidate[key] !== original[key]) throw new Error(`The edit unexpectedly changed ${key}`);
  }
  if (typeof candidate.origin !== 'string' || !candidate.origin.trim() || candidate.origin.length > 200) throw new Error('Invalid starting point');
  if (typeof candidate.summary !== 'string' || !candidate.summary.trim()) throw new Error('Invalid plan summary');
  if (!Array.isArray(candidate.itinerary) || candidate.itinerary.length !== original.itinerary.length) throw new Error('The edit changed trip days');
  const days = candidate.itinerary.map(record);
  const itinerary = original.itinerary.map((day) => {
    const matches = days.filter((item) => item.day === day.day);
    if (matches.length !== 1) throw new Error('Invalid edit day');
    const item = matches[0];
    if (typeof item.title !== 'string' || !item.title.trim()) throw new Error('Invalid day title');
    const activities = stringList(item.activities);
    if (!activities.length || activities.some((value) => !value.trim())) throw new Error('Empty day activities');
    for (const field of ['stay', 'transport', 'subtext']) {
      if (item[field] !== undefined && typeof item[field] !== 'string') throw new Error('Invalid day detail');
    }
    return { ...day, title: item.title, activities, stay: item.stay as string | undefined,
      transport: item.transport as string | undefined, subtext: item.subtext as string | undefined };
  });
  if (typeof candidate.budget !== 'string' || (candidate.budgetEstimated !== undefined && (typeof candidate.budgetEstimated !== 'number' || !Number.isFinite(candidate.budgetEstimated) || candidate.budgetEstimated <= 0))) throw new Error('Invalid edit budget');
  let budgetBreakdown = original.budgetBreakdown;
  if (candidate.budgetBreakdown !== undefined) {
    const breakdown = record(candidate.budgetBreakdown);
    const keys: (keyof BudgetBreakdown)[] = ['stay', 'travel', 'food', 'entry', 'totalBudget', 'totalSpent'];
    if (keys.some((key) => typeof breakdown[key] !== 'number' || !Number.isFinite(breakdown[key]) || (breakdown[key] as number) < 0)) throw new Error('Invalid cost breakdown');
    budgetBreakdown = breakdown as unknown as BudgetBreakdown;
  }
  const changes = stringList(response.changes);
  if (!changes.length) throw new Error('The edit contains no changes');
  return { type: 'proposal', changes, warnings: stringList(response.warnings), plan: {
    ...original, origin: candidate.origin, summary: candidate.summary, itinerary, budget: candidate.budget, budgetEstimated: candidate.budgetEstimated as number | undefined, budgetBreakdown,
  } };
}
