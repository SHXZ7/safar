export interface RecordingUploadTask {
  uploadAsync: () => Promise<{ status: number; body: string } | undefined | null>;
  cancelAsync: () => Promise<void>;
}

export async function uploadRecording(
  uri: string,
  backendUrl: string | undefined,
  languageCode: string,
  createTask: (url: string, uri: string, mimeType: string) => RecordingUploadTask,
): Promise<{ transcript: string; languageCode?: string }> {
  if (!backendUrl || !/^https?:\/\//i.test(backendUrl)) {
    throw new Error('Voice backend is not configured. Please try again later.');
  }
  const extension = uri.split('.').pop()?.toLowerCase() || 'm4a';
  const mimeType = extension === 'm4a' ? 'audio/x-m4a' : `audio/${extension}`;
  const url = `${backendUrl.replace(/\/$/, '')}/api/voice/transcribe?languageCode=${encodeURIComponent(languageCode)}`;
  const task = createTask(url, uri, mimeType);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        void task.cancelAsync().catch(() => {});
        reject(new Error('Transcription timed out. Please check your connection and try again.'));
      }, 35000);
    });
    const response = await Promise.race([task.uploadAsync(), timeout]);
    if (!response) throw new Error('Transcription upload was cancelled. Please try again.');
    if (response.status < 200 || response.status >= 300) throw new Error('Transcription is unavailable. Please try again.');
    let body: { success?: boolean; data?: { transcript?: unknown; languageCode?: unknown } };
    try { body = JSON.parse(response.body); }
    catch { throw new Error('Invalid transcription response. Please try again.'); }
    if (!body?.success || typeof body.data?.transcript !== 'string' || !body.data.transcript.trim()) {
      throw new Error('No speech was recognized. Please try speaking again.');
    }
    return { transcript: body.data.transcript.trim(),
      languageCode: typeof body.data.languageCode === 'string' ? body.data.languageCode : undefined };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
