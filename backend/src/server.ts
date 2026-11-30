import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { config } from './config.js';
import { authRoutes } from './routes/auth.js';
import { agentRoutes } from './routes/agent.js';
import { profileRoutes } from './routes/profile.js';
import { transcribeRoutes } from './routes/transcribe.js';
import { destinationRoutes } from './routes/destinations.js';

export function buildServer() {
  const app = Fastify({
    logger: { redact: ['req.headers.authorization', 'req.headers.cookie'] },
  });

  // Enable CORS for mobile app requests (localhost, 10.0.2.2, LAN IP, Expo)
  app.register(cors, {
    origin: true,
    credentials: true,
  });

  // Enable multipart upload for audio recordings (up to 15MB)
  app.register(multipart, {
    limits: {
      fileSize: 15 * 1024 * 1024,
    },
  });

  // Health check route
  app.get('/health', async () => {
    return { status: 'ok', service: 'Safar Backend', time: new Date().toISOString() };
  });

  // Register auth, agent, profile, and voice transcription routes
  app.register(authRoutes);
  app.register(agentRoutes);
  app.register(profileRoutes);
  app.register(transcribeRoutes);
  app.register(destinationRoutes);

  return app;
}

async function start() {
  const server = buildServer();
  try {
    const address = await server.listen({
      port: config.PORT,
      host: config.HOST,
    });
    console.log(`🚀 Safar Fastify Server listening on ${address}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

// Start server if run directly
if (process.argv[1] && process.argv[1].endsWith('server.ts')) {
  start();
}

