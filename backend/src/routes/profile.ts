import { authenticatedUser } from '../utils/auth-session.js';
import { config } from '../config.js';
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ProfileService } from '../services/profile-service.js';

const saveProfileSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  fullName: z.string().trim().min(1, 'Name is required').max(80).default('Traveler'),
  homeCity: z.string().trim().max(100).default(''),
  travellingSince: z.number().int().min(1900).max(2100).default(2025),
  tripsCount: z.number().int().min(0).max(100000).default(0),
  citiesCount: z.number().int().min(0).max(100000).default(0),
  rating: z.number().min(0).max(5).default(0),
  defaultBudget: z.number().int().min(1, 'Budget must be greater than zero').max(10000000),
  preferences: z
    .array(z.string().trim().min(1).max(40))
    .max(30)
    .refine((preferences) => new Set(preferences).size === preferences.length, 'Preferences must be unique')
    .default(['Hinglish', 'Homestays', 'Trains', 'Treks']),
  travelPreferences: z
    .object({
      accommodation: z.enum(['homestay', 'hotel', 'mixed']),
      transport: z.enum(['train', 'bus', 'cab', 'mixed']),
      activities: z.array(z.enum(['trek', 'nature', 'culture', 'food'])).max(10),
      budgetStyle: z.enum(['backpacker', 'comfortable', 'premium']),
    })
    .default({
      accommodation: 'homestay',
      transport: 'mixed',
      activities: ['trek'],
      budgetStyle: 'comfortable',
    }),
  voiceSettings: z
    .object({
      language: z.enum(['en-IN', 'hi-IN', 'en-hi']),
      speakResponses: z.boolean(),
    })
    .default({ language: 'en-IN', speakResponses: false }),
  paymentMethod: z.object({
    label: z.string().trim().min(1).max(30),
    identifier: z.string().trim().max(100),
    status: z.enum(['saved', 'not added']),
  }).default({ label: 'UPI', identifier: '', status: 'not added' }),
  tripAlertsEnabled: z.boolean().default(true),
  tripAlertSummary: z.string().trim().min(1).max(120).default('Rain & buses'),
  savedTrips: z
    .array(
      z.object({
        id: z.string(),
        destination: z.string(),
        duration: z.string(),
        cost: z.string(),
        status: z.enum(['saved', 'draft']),
        plan: z.any().optional(),
      })
    )
    .default([]),
});

export const profileRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.addHook('preHandler', async (request, reply) => {
    const user = await authenticatedUser(request);
    if (!user) return reply.code(401).send({ success: false, error: 'Please log in to access your profile.' });
    if (config.SUPABASE_URL && !config.SUPABASE_SERVICE_ROLE_KEY) return reply.code(503).send({ success: false, error: 'Profile storage requires the backend Supabase service-role key.' });
    const params = request.params as { userId?: string };
    const body = request.body as { userId?: string } | undefined;
    const requestedId = params.userId || body?.userId;
    if (requestedId && requestedId !== user.id) return reply.code(403).send({ success: false, error: 'You can only access your own profile.' });
  });
  /**
   * GET /api/user/profile/:userId
   */
  app.get<{ Params: { userId: string } }>('/api/user/profile/:userId', async (request, reply) => {
    const { userId } = request.params;
    if (!userId) {
      return reply.code(400).send({ success: false, error: 'User ID is required' });
    }

    try {
      const profile = await ProfileService.getProfile(userId);
      return reply.code(200).send({ success: true, data: profile });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to retrieve profile';
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  /**
   * POST /api/user/profile
   */
  app.post('/api/user/profile', async (request, reply) => {
    const parseResult = saveProfileSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({
        success: false,
        error: parseResult.error.errors[0]?.message || 'Invalid profile payload',
      });
    }

    try {
      const saved = await ProfileService.saveProfile(parseResult.data);
      return reply.code(200).send({ success: true, data: saved });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save profile';
      return reply.code(500).send({ success: false, error: msg });
    }
  });

  /**
   * DELETE /api/user/profile/:userId/saved-trips/:tripId
   */
  app.delete<{ Params: { userId: string; tripId: string } }>(
    '/api/user/profile/:userId/saved-trips/:tripId',
    async (request, reply) => {
      const { userId, tripId } = request.params;
      if (!userId || !tripId) {
        return reply.code(400).send({ success: false, error: 'User ID and trip ID are required' });
      }

      try {
        const profile = await ProfileService.removeSavedTrip(userId, tripId);
        return reply.code(200).send({ success: true, data: profile });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to remove saved trip';
        return reply.code(500).send({ success: false, error: msg });
      }
    }
  );
};

