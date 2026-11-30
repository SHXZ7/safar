import { config } from '../config.js';

export interface TranscriptionResult {
  transcript: string;
  languageCode?: string;
}

export class TranscriptionService {
  /**
   * Transcribe an audio buffer using Sarvam AI Speech-to-Text API.
   * Supports Hindi, Malayalam, Indian English, etc.
   */
  static async transcribeAudio(
    audioBuffer: Buffer,
    fileName: string = 'recording.m4a',
    mimeType: string = 'audio/x-m4a',
    languageCode: string = 'unknown'
  ): Promise<TranscriptionResult> {
    const apiKey = config.SARVAM_API_KEY || process.env.SARVAM_API_KEY;

    if (!apiKey) {
      throw new Error('Voice transcription is not configured. Please try typing your trip idea.');
    }

    const normalizedMime = mimeType === 'audio/m4a' ? 'audio/x-m4a' : mimeType;
    const formData = new FormData();
    const blob = new Blob([audioBuffer], { type: normalizedMime });
    formData.append('file', blob, fileName);
    formData.append('model', 'saaras:v3');
    formData.append('mode', 'translate'); // Automatically translates Indian languages (Hindi, Malayalam, etc.) to English text
    formData.append('language_code', languageCode);

    try {
      const response = await fetch('https://api.sarvam.ai/speech-to-text', {
        method: 'POST',
        signal: AbortSignal.timeout(30_000),
        headers: {
          'api-subscription-key': apiKey,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[TranscriptionService] Sarvam API HTTP ${response.status}: ${errorText}`);
        let parsedDetail = '';
        try {
          const errObj = JSON.parse(errorText);
          parsedDetail = errObj.error?.message || errObj.detail || '';
        } catch {
          parsedDetail = errorText;
        }
        throw new Error(`Sarvam STT failed (${response.status}): ${parsedDetail || response.statusText}`);
      }

      const data = (await response.json()) as {
        transcript?: string;
        language_code?: string;
      };

      const transcript = (data.transcript || '').trim();
      return {
        transcript,
        languageCode: data.language_code,
      };
    } catch (err: unknown) {
      console.error('[TranscriptionService] Error calling Sarvam AI STT:', err);
      throw err;
    }
  }
}

