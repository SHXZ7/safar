import { config } from '../config.js';
import { z } from 'zod';
import {
  extractTripIntakeDetails,
  formatTripBudget,
  formatTripDuration,
  getNextTripIntakeQuestion,
} from './trip-intake.js';
import { loadEditPlaces } from './edit-place-catalog.js';

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface DayItinerary {
  day: number;
  title: string;
  activities: string[];
  stay?: string;
  transport?: string;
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
  itinerary: DayItinerary[];
}

export interface TravelerProfileContext {
  homeCity: string;
  defaultBudget: number;
  travelPreferences: {
    accommodation: 'homestay' | 'hotel' | 'mixed';
    transport: 'train' | 'bus' | 'cab' | 'mixed';
    activities: Array<'trek' | 'nature' | 'culture' | 'food'>;
    budgetStyle: 'backpacker' | 'comfortable' | 'premium';
  };
  voiceSettings: {
    language: 'en-IN' | 'hi-IN' | 'en-hi';
    speakResponses: boolean;
  };
}

export function buildTravelerProfileInstructions(context: TravelerProfileContext): string {
  const language =
    context.voiceSettings.language === 'hi-IN'
      ? 'Hindi'
      : context.voiceSettings.language === 'en-hi'
        ? 'natural Hinglish in Latin script'
        : 'English';
  return [
    `Traveler home city: ${context.homeCity || 'ask the traveler for their departure city'}.`,
    `Default trip budget: ₹${context.defaultBudget.toLocaleString('en-IN')}; use it only when the request does not specify a budget.`,
    `Accommodation preference: ${context.travelPreferences.accommodation}.`,
    `Transport preference: ${context.travelPreferences.transport}.`,
    `Activity preferences: ${context.travelPreferences.activities.join(', ') || 'none'}.`,
    `Budget style: ${context.travelPreferences.budgetStyle}.`,
    `Reply in ${language}.`,
  ].join('\n');
}

export type AgentResponse =
  | {
      type: 'question';
      text: string;
      extracted?: {
        destination?: string | null;
        duration?: string | null;
        budget?: string | null;
      };
    }
  | {
      type: 'plan';
      plan: TripPlanResult;
    };

const CONVERSATION_SYSTEM_PROMPT = `You are Safar AI, an India-first hyper-local voice travel planning agent.
The user speaks to you via voice. Your goal is to help them plan a customized trip in India (especially Kerala or Himachal Pradesh).

CRITICAL RULE:
Use English by default. Follow any selected response language in the traveler profile context: Hindi responses may use Devanagari, and Hinglish responses must use natural Latin-script Hinglish.

Analyze the user's prompt and conversation history:
Never ask a traveler for internal place IDs or coordinates. Use ordinary place names, including localities and nearby city context.
The itinerary must contain exactly the requested number of days, numbered consecutively starting at 1. A one-day trip is a same-day outing without overnight hotel/check-in activities unless explicitly requested; ask about timing or transport if the round trip cannot realistically fit.
Budget is the total group spending limit, not the estimated price. Do not inflate a small budget to the profile default or assume the full limit will be spent. Distinguish food per person, shared transport, entry fees and overnight stays; do not claim verified fares or opening hours without data.
1. Do not propose a plan until destination, origin, duration, travel timing (a month, season, or flexible dates), traveler count, and budget are known. Use saved origin and budget when present; ask for either if no saved value or spoken value exists.
   Return JSON:
   {
     "type": "question",
     "text": "A warm, natural 1-sentence follow-up in clear English asking for the missing info."
   }

2. Once every required detail is known, propose a complete trip plan in the selected response language and return JSON:
   {
     "type": "plan",
     "plan": {
       "destination": "Destination name",
       "origin": "Departure city or best regional hub",
       "duration": "Duration (e.g. 4 days)",
       "durationDays": 4,
       "travelWindow": "Travel month, season, or Flexible dates",
       "travelerCount": 2,
       "budget": "Budget string (e.g. ₹15,000)",
       "budgetEstimated": 15000,
       "region": "kerala" | "himachal" | "rajasthan" | "other",
       "travelStyle": "Style description (e.g. Hill Station & Tea Trails)",
       "toolSteps": [
         "Checking local bus / train schedules",
         "Verifying route weather & safety alerts",
         "Finding curated homestays under budget"
       ],
       "summary": "Warm 2-sentence voice summary proposing the trip",
       "itinerary": [
         {
           "day": 1,
           "title": "Short title",
           "activities": ["Activity 1", "Activity 2"],
           "stay": "Stay details",
           "transport": "Transport details"
         }
       ]
     }
   }

Ensure output is STRICTLY valid JSON with no markdown wrapping outside the JSON.`;

const agentResponseSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('question'), text: z.string().trim().min(1) }),
  z.object({ type: z.literal('plan'), plan: z.object({
    destination: z.string().trim().min(1), origin: z.string().trim().min(1),
    duration: z.string().min(1), durationDays: z.number().int().min(1).max(30),
    travelWindow: z.string().optional(), travelerCount: z.number().int().positive().optional(),
    budget: z.string().min(1), budgetEstimated: z.number().positive().optional(),
    region: z.enum(['kerala', 'himachal', 'rajasthan', 'other']),
    travelStyle: z.string().min(1), summary: z.string().min(1), toolSteps: z.array(z.string()),
    itinerary: z.array(z.object({
      day: z.number().int().positive(), title: z.string().min(1),
      activities: z.array(z.string().min(1)).min(1), stay: z.string().optional(), transport: z.string().optional(),
    })).min(1),
  }) }),
]);

function plannerUnavailable(context?: TravelerProfileContext): AgentResponse {
  const language = context?.voiceSettings.language;
  return { type: 'question', text: language === 'hi-IN'
    ? 'यात्रा प्लानर अभी उपलब्ध नहीं है। आपकी जानकारी सुरक्षित है; कृपया फिर से कोशिश करें।'
    : language === 'en-hi'
      ? 'Trip planner abhi available nahi hai. Aapki details rakhi hain; dobara try kijiye.'
      : 'The trip planner is unavailable right now. Your details are kept; please try again.' };
}

/** Tells the planner the catalog's own names, so the places in a plan can be found on the map. */
export async function catalogInstructions(destination: string | null | undefined) {
  if (!destination) return null;
  const places = await loadEditPlaces(destination);
  const seen = new Set<string>();
  const lines = places.filter(place => !seen.has(place.name.toLowerCase()) && seen.add(place.name.toLowerCase()))
    .slice(0, 60).map(place => `- ${place.name} (${place.category.replace(/_/g, ' ')}${place.area_hint ? `, ${place.area_hint}` : ''})`);
  if (!lines.length) return null;
  return [
    'PLACES IN OUR CATALOG near this destination are listed below.',
    'Prefer them for sightseeing. Whenever an activity visits one, write its name exactly as listed, without translating or shortening it.',
    'Name at most two listed places in one activity. Do not invent opening hours or entry fees for them.',
    ...lines,
  ].join('\n');
}

export class AgentService {
  /**
   * Helper for tests & fallbacks
   */
  static getMockPlan(prompt: string, regionHint?: string): TripPlanResult {
    const query = `${prompt} 4 days in October for 2 people under ₹15,000${regionHint === 'himachal' ? ' from Delhi' : ' from Kochi'}`;
    const res = this.fallbackConversation([{ role: 'user', content: query }]);
    if (res.type === 'plan') {
      return res.plan;
    }
    return (
      this.fallbackConversation([{ role: 'user', content: 'Munnar 4 days 15000' }]) as {
        type: 'plan';
        plan: TripPlanResult;
      }
    ).plan;
  }

  /**
   * Conversational voice planning using Groq LLM.
   */
  static async chatOrPlan(
    messages: ConversationMessage[],
    travelerContext?: TravelerProfileContext
  ): Promise<AgentResponse> {
    const missingDetails = getNextTripIntakeQuestion(messages, travelerContext);
    if (missingDetails) return { type: 'question', text: missingDetails.text };

    const apiKey = config.GROQ_API_KEY || process.env.GROQ_API_KEY;

    if (!apiKey) {
      return plannerUnavailable(travelerContext);
    }

    try {
      const catalog = await catalogInstructions(extractTripIntakeDetails(messages, travelerContext).destination);
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(30_000),
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          messages: [
            { role: 'system', content: CONVERSATION_SYSTEM_PROMPT },
            ...(travelerContext
              ? [{ role: 'system' as const, content: buildTravelerProfileInstructions(travelerContext) }]
              : []),
            ...(catalog ? [{ role: 'system' as const, content: catalog }] : []),
            ...messages.map((m) => ({ role: m.role, content: m.content })),
          ],
          response_format: { type: 'json_object' },
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        console.warn(`[AgentService] Groq API returned status ${response.status}`);
        return plannerUnavailable(travelerContext);
      }

      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('Empty response from Groq LLM');
      }

      const parsed = agentResponseSchema.parse(JSON.parse(content));
      if (parsed.type !== 'plan') return parsed;

      const details = extractTripIntakeDetails(messages, travelerContext);
      const durationDays = details.durationDays || parsed.plan.durationDays;
      if (parsed.plan.itinerary.length !== durationDays || parsed.plan.itinerary.some((day, index) => day.day !== index + 1)) {
        return { type: 'question', text: `The draft did not fit your ${durationDays}-day trip. Could you confirm your departure and return times so I can keep the plan within that duration?` };
      }
      const budgetAmount = details.budget || parsed.plan.budgetEstimated;
      return {
        type: 'plan',
        plan: {
          ...parsed.plan,
          destination: details.destination || parsed.plan.destination,
          origin: details.origin || parsed.plan.origin,
          duration: details.durationDays ? formatTripDuration(durationDays) : parsed.plan.duration,
          durationDays,
          travelWindow: details.travelWindow || parsed.plan.travelWindow,
          travelerCount: details.travelerCount || parsed.plan.travelerCount,
          budget: budgetAmount ? formatTripBudget(budgetAmount) : parsed.plan.budget,
          budgetEstimated: budgetAmount || parsed.plan.budgetEstimated,
          region: details.region || parsed.plan.region,
        },
      };
    } catch (err) {
      console.error('[AgentService] Groq interaction failed:', err);
      return plannerUnavailable(travelerContext);
    }
  }

  static fallbackConversation(
    messages: ConversationMessage[],
    travelerContext?: TravelerProfileContext
  ): AgentResponse {
    const missingDetails = getNextTripIntakeQuestion(messages, travelerContext);
    if (missingDetails) return { type: 'question', text: missingDetails.text };

    const details = extractTripIntakeDetails(messages, travelerContext);
    const destination = details.destination as string;
    const origin = details.origin as string;
    const durationDays = details.durationDays as number;
    const duration = formatTripDuration(durationDays);
    const budgetAmount = details.budget as number;
    const budgetLabel = formatTripBudget(budgetAmount);
    const accommodation = travelerContext?.travelPreferences.accommodation || 'homestay';
    const transportPreference = travelerContext?.travelPreferences.transport || 'mixed';
    const stayLabel = accommodation === 'hotel' ? 'Local hotel' : accommodation === 'mixed' ? 'Local stay' : 'Local homestay';
    const transportLabel =
      transportPreference === 'mixed'
        ? 'Local bus / shared taxi'
        : transportPreference === 'cab'
          ? 'Local cab'
          : `${transportPreference[0].toUpperCase()}${transportPreference.slice(1)}`;
    const style = travelerContext?.travelPreferences.budgetStyle || 'comfortable';
    const activity = travelerContext?.travelPreferences.activities[0] || 'nature';

    return {
      type: 'plan',
      plan: {
        destination,
        origin,
        duration,
        durationDays,
        travelWindow: details.travelWindow || undefined,
        travelerCount: details.travelerCount || undefined,
        budget: budgetLabel,
        budgetEstimated: budgetAmount,
        region: details.region || 'other',
        travelStyle: `${style[0].toUpperCase()}${style.slice(1)} · ${activity}`,
        toolSteps: [
          'Checking local bus transport availability',
          'Verifying weather & route safety alerts',
          'Finding curated stays under budget',
        ],
        summary:
          travelerContext?.voiceSettings.language === 'hi-IN'
            ? `${origin} से ${destination} की ${duration} यात्रा की योजना ${budgetLabel} के बजट में तैयार है।`
            : travelerContext?.voiceSettings.language === 'en-hi'
              ? `${origin} se ${destination} ka ${duration} trip plan ${budgetLabel} ke budget mein ready hai.`
              : `Here is your ${duration} trip from ${origin} to ${destination} in ${details.travelWindow} for ${details.travelerCount} travelers, with a ${budgetLabel} budget.`,
        itinerary: [
          {
            day: 1,
            title: 'Arrival & Scenic Transfer',
            activities: ['Departure and scenic arrival', 'Check-in at local homestay', 'Evening village walk'],
            stay: stayLabel,
            transport: transportLabel,
          },
          {
            day: 2,
            title: 'Valley Exploration',
            activities: ['Viewpoint visit', 'Local market & cafe experience', 'Sunset trail'],
            stay: stayLabel,
            transport: transportLabel,
          },
          {
            day: 3,
            title: 'Nature & Heritage',
            activities: ['Waterfall or trek excursion', 'Cultural spot visit'],
            stay: stayLabel,
            transport: transportLabel,
          },
          {
            day: 4,
            title: 'Souvenirs & Departure',
            activities: ['Morning tea/spice shopping', 'Return journey back to hub'],
            stay: 'Checkout',
            transport: transportLabel,
          },
        ],
      },
    };
  }
}
