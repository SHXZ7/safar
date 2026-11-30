import type { AgentResponse, ConversationMessage } from '../services/voice-agent';
import type { VoicePlannerContext } from './profile-settings';

export async function requestPlannerResponse(
  baseUrl: string, messages: ConversationMessage[], travelerContext?: VoicePlannerContext, fetcher: typeof fetch = fetch
): Promise<AgentResponse> {
  const response = await fetcher(`${baseUrl}/api/agent/plan`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, travelerContext }), signal: AbortSignal.timeout(35000),
  });
  if (!response.ok) throw new Error('The trip planner is unavailable. Please retry.');
  const body = await response.json() as { success?: boolean; response?: AgentResponse };
  const result = body.response;
  if (!body.success || !result) throw new Error('Invalid planner response. Please retry.');
  if (result.type === 'question' && typeof result.text === 'string' && result.text.trim()) return result;
  if (result.type === 'plan') {
    const plan = result.plan;
    if (plan && typeof plan.destination === 'string' && typeof plan.origin === 'string'
      && typeof plan.budget === 'string' && typeof plan.duration === 'string'
      && Number.isInteger(plan.durationDays) && plan.durationDays > 0
      && Array.isArray(plan.itinerary) && plan.itinerary.length === plan.durationDays
      && plan.itinerary.every((day, index) => day.day === index + 1 && typeof day.title === 'string' && Array.isArray(day.activities))
      && typeof plan.summary === 'string' && Array.isArray(plan.toolSteps)) return result;
  }
  throw new Error('Invalid planner response. Please retry.');
}
