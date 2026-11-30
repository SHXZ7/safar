import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadRecording } from '../transcription-upload.ts';

test('audio uploads only to the supplied backend and preserves the selected language', async () => {
  const calls: unknown[] = [];
  const result = await uploadRecording('file:///voice.m4a', 'https://backend.example/', 'hi-IN', (url, uri, mime) => {
    calls.push([url, uri, mime]);
    return { uploadAsync: async () => ({ status: 200, body: JSON.stringify({ success: true, data: { transcript: '  Hindi trip request  ', languageCode: 'hi-IN' } }) }), cancelAsync: async () => {} };
  });
  assert.deepEqual(calls, [['https://backend.example/api/voice/transcribe?languageCode=hi-IN', 'file:///voice.m4a', 'audio/x-m4a']]);
  assert.deepEqual(result, { transcript: 'Hindi trip request', languageCode: 'hi-IN' });
});

test('missing backend configuration never starts an upload', async () => {
  await assert.rejects(uploadRecording('file:///voice.m4a', undefined, 'en-IN', () => { throw new Error('must not upload'); }), /backend.*configured/i);
});

test('failed, cancelled, empty and malformed transcription responses cannot become speech', async () => {
  for (const response of [undefined, { status: 503, body: '{}' }, { status: 200, body: 'invalid' },
    { status: 200, body: JSON.stringify({ success: true, data: { transcript: '   ' } }) },
    { status: 200, body: JSON.stringify({ success: false, data: { transcript: 'fake' } }) }]) {
    await assert.rejects(uploadRecording('file:///voice.m4a', 'http://backend', 'en-IN', () => ({
      uploadAsync: async () => response, cancelAsync: async () => {},
    })), /transcri|speech|cancel/i);
  }
});

test('timed out audio uploads are cancelled instead of continuing in the background', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let cancelled = false;
  const result = uploadRecording('file:///voice.m4a', 'http://backend', 'unknown', () => ({
    uploadAsync: () => new Promise(() => {}), cancelAsync: async () => { cancelled = true; },
  }));
  const rejection = assert.rejects(result, /timed out/i);
  context.mock.timers.tick(35000);
  await rejection;
  assert.equal(cancelled, true);
});
