import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildServer } from '../server.js';
import { TranscriptionService } from '../services/transcription-service.js';
import { config } from '../config.js';

describe('TranscriptionService & Route', () => {
  const originalKey = config.SARVAM_API_KEY;
  test.beforeEach(() => { config.SARVAM_API_KEY = 'test-key'; });
  test.afterEach(() => { config.SARVAM_API_KEY = originalKey; });

  test('unconfigured transcription fails instead of inventing a trip request', async () => {
    const envKey = process.env.SARVAM_API_KEY;
    config.SARVAM_API_KEY = '';
    delete process.env.SARVAM_API_KEY;
    try {
      await assert.rejects(TranscriptionService.transcribeAudio(Buffer.from('audio')), /not configured/i);
    } finally {
      if (envKey !== undefined) process.env.SARVAM_API_KEY = envKey;
    }
  });

  test('transcription returns the provider transcript for recorded audio', async () => {
    const originalFetch = global.fetch;
    try {
      global.fetch = async () => {
        return {
          ok: true,
          json: async () => ({
            transcript: 'Plan 4 days in Munnar under 15k',
            language_code: 'en-IN',
          }),
        } as unknown as Response;
      };

      const buffer = Buffer.from('mock-audio-data');
      const result = await TranscriptionService.transcribeAudio(buffer, 'test.m4a', 'audio/m4a');
      assert.equal(result.transcript, 'Plan 4 days in Munnar under 15k');
      assert.equal(result.languageCode, 'en-IN');
    } finally {
      global.fetch = originalFetch;
    }
  });

  test('TranscriptionService forwards the selected voice language to Sarvam', async () => {
    const originalFetch = global.fetch;
    const originalKey = process.env.SARVAM_API_KEY;
    let submittedLanguage = '';
    try {
      process.env.SARVAM_API_KEY = 'test-key';
      global.fetch = async (_url, init) => {
        submittedLanguage = String((init?.body as FormData).get('language_code'));
        return {
          ok: true,
          json: async () => ({ transcript: 'Plan in Hindi', language_code: 'hi-IN' }),
        } as unknown as Response;
      };
      await TranscriptionService.transcribeAudio(Buffer.from('audio'), 'test.m4a', 'audio/x-m4a', 'hi-IN');
      assert.equal(submittedLanguage, 'hi-IN');
    } finally {
      global.fetch = originalFetch;
      if (originalKey === undefined) delete process.env.SARVAM_API_KEY;
      else process.env.SARVAM_API_KEY = originalKey;
    }
  });

  test('POST /api/voice/transcribe handles audioBase64 JSON payload', async () => {
    const originalFetch = global.fetch;
    try {
      global.fetch = async () => {
        return {
          ok: true,
          json: async () => ({
            transcript: 'Plan 4 days in Munnar under 15k',
            language_code: 'en-IN',
          }),
        } as unknown as Response;
      };

      const app = buildServer();
      const res = await app.inject({
        method: 'POST',
        url: '/api/voice/transcribe',
        headers: { 'Content-Type': 'application/json' },
        payload: {
          audioBase64: Buffer.from('mock-audio-bytes').toString('base64'),
          filename: 'test.m4a',
          mimeType: 'audio/m4a',
        },
      });

      assert.equal(res.statusCode, 200);
      const body = JSON.parse(res.payload);
      assert.equal(body.success, true);
      assert.equal(body.data.transcript, 'Plan 4 days in Munnar under 15k');
    } finally {
      global.fetch = originalFetch;
    }
  });

  test('POST /api/voice/transcribe rejects requests with no audio file', async () => {
    const app = buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/api/voice/transcribe',
    });

    assert.equal(res.statusCode, 400);
    const body = JSON.parse(res.payload);
    assert.equal(body.success, false);
    assert.ok(body.error.includes('No audio file'));
  });

  test('multipart mobile audio reaches the backend provider with the selected language and a deadline', async () => {
    const originalFetch = global.fetch;
    const app = buildServer();
    const boundary = 'safar-test-audio-boundary';
    try {
      global.fetch = async (url, init) => {
        assert.equal(String(url), 'https://api.sarvam.ai/speech-to-text');
        assert.ok(init?.signal, 'Provider request must have a deadline');
        const form = init?.body as FormData;
        assert.equal(form.get('language_code'), 'hi-IN');
        const file = form.get('file') as File;
        assert.equal(file.type, 'audio/x-m4a');
        assert.equal(await file.text(), 'recorded mobile audio');
        return Response.json({ transcript: 'A real recorded request', language_code: 'hi-IN' });
      };
      const response = await app.inject({
        method: 'POST', url: '/api/voice/transcribe?languageCode=hi-IN',
        headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
        payload: Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="voice.m4a"\r\nContent-Type: audio/m4a\r\n\r\nrecorded mobile audio\r\n--${boundary}--\r\n`),
      });
      assert.equal(response.statusCode, 200);
      assert.deepEqual(response.json().data, { transcript: 'A real recorded request', languageCode: 'hi-IN' });
    } finally { global.fetch = originalFetch; await app.close(); }
  });
});

