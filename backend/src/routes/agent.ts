import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { AgentService, ConversationMessage } from '../services/agent-service.js';
import { editRequestSchema, PlanEditService } from '../services/plan-edit-service.js';

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1),
});

const travelerContextSchema = z.object({
  homeCity: z.string().max(100).default(''),
  defaultBudget: z.number().int().positive().max(10_000_000),
  travelPreferences: z.object({
    accommodation: z.enum(['homestay', 'hotel', 'mixed']),
    transport: z.enum(['train', 'bus', 'cab', 'mixed']),
    activities: z.array(z.enum(['trek', 'nature', 'culture', 'food'])).max(10),
    budgetStyle: z.enum(['backpacker', 'comfortable', 'premium']),
  }),
  voiceSettings: z.object({
    language: z.enum(['en-IN', 'hi-IN', 'en-hi']),
    speakResponses: z.boolean(),
  }),
});

const interactBodySchema = z.object({
  prompt: z.string().optional(),
  messages: z.array(messageSchema).optional(),
  region: z.string().optional(),
  travelerContext: travelerContextSchema.optional(),
});

export const agentRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.post('/api/agent/plan/edit', async (request, reply) => {
    const parsed = editRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ success: false, error: parsed.error.issues[0]?.message || 'Invalid edit request' });
    }
    const { plan, messages, language } = parsed.data;
    const response = await PlanEditService.edit(plan, messages, language);
    return reply.code(response.type === 'error' ? 503 : 200).send({ success: response.type !== 'error', response });
  });

  /**
   * POST /api/agent/plan
   * Conversational voice planning: returns either clarifying question or complete proposal.
   */
  app.post('/api/agent/plan', async (request, reply) => {
    const parseResult = interactBodySchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.code(400).send({
        success: false,
        error: parseResult.error.errors[0]?.message || 'Invalid request body',
      });
    }

    const { prompt, messages: inputMessages, region, travelerContext } = parseResult.data;

    const conversation: ConversationMessage[] =
      inputMessages && inputMessages.length > 0
        ? inputMessages
        : prompt
        ? [{ role: 'user', content: prompt + (region ? ` (Region: ${region})` : '') }]
        : [];

    if (conversation.length === 0) {
      return reply.code(400).send({
        success: false,
        error: 'Either prompt or messages must be provided',
      });
    }

    try {
      const response = await AgentService.chatOrPlan(conversation, travelerContext);
      return reply.code(200).send({
        success: true,
        data: response.type === 'plan' ? response.plan : response,
        response,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to interact with agent';
      return reply.code(500).send({
        success: false,
        error: message,
      });
    }
  });
};
