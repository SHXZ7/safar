import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { TranscriptionService } from '../services/transcription-service.js';

export const transcribeRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  /**
   * POST /api/voice/transcribe
   * Receives multipart audio file from mobile app (Expo Go) and transcribes via Sarvam AI.
   */
  app.post<{ Querystring: { languageCode?: string } }>('/api/voice/transcribe', async (request, reply) => {
    try {
      let buffer: Buffer;
      let filename = 'recording.m4a';
      let mimetype = 'audio/m4a';

      if (request.isMultipart()) {
        const data = await request.file();
        if (!data) {
          return reply.code(400).send({
            success: false,
            error: 'No audio file provided',
          });
        }
        buffer = await data.toBuffer();
        if (data.filename) filename = data.filename;
        if (data.mimetype) mimetype = data.mimetype;
      } else {
        const body = request.body as
          | { audioBase64?: string; filename?: string; mimeType?: string; languageCode?: string }
          | undefined;

        if (!body?.audioBase64) {
          return reply.code(400).send({
            success: false,
            error: 'No audio file or audioBase64 provided',
          });
        }

        buffer = Buffer.from(body.audioBase64, 'base64');
        if (body.filename) filename = body.filename;
        if (body.mimeType) mimetype = body.mimeType;
      }

      if (mimetype === 'audio/m4a') {
        mimetype = 'audio/x-m4a';
      }

      if (buffer.length === 0) {
        return reply.code(400).send({
          success: false,
          error: 'Audio file is empty',
        });
      }

      const result = await TranscriptionService.transcribeAudio(
        buffer,
        filename,
        mimetype,
        normalizeLanguageCode(request.query.languageCode || (request.body as { languageCode?: string } | undefined)?.languageCode)
      );

      return reply.code(200).send({
        success: true,
        data: result,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Transcription failed';
      return reply.code(500).send({
        success: false,
        error: message,
      });
    }
  });
};

function normalizeLanguageCode(value?: string): string {
  return value === 'en-IN' || value === 'hi-IN' ? value : 'unknown';
}
