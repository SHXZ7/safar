import { Platform } from 'react-native';
import { uploadRecording } from '@/utils/transcription-upload';
import {
  AudioModule,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import type { VoiceLanguage } from '@/utils/profile-settings';
import { toSarvamLanguageCode } from '@/utils/profile-settings';

export interface AudioUploadResult {
  transcript: string;
  languageCode?: string;
}

interface AudioRecorderInstance {
  prepareToRecordAsync: (opts?: unknown) => Promise<void>;
  record: () => void;
  stop: () => Promise<void>;
  uri: string | null;
}


const getPlatformRecordingOptions = () => ({
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1, // Mono is ideal for speech-to-text models
  bitRate: 128000,
  isMeteringEnabled: false,
  ...(Platform.OS === 'ios'
    ? {
        outputFormat: 'aac ',
        audioQuality: 127,
        linearPCMBitDepth: 16,
        linearPCMIsBigEndian: false,
        linearPCMIsFloat: false,
      }
    : {
        outputFormat: 'mpeg4',
        audioEncoder: 'aac',
      }),
});

export class MobileAudioRecorder {
  private static recorderInstance: AudioRecorderInstance | null = null;

  /**
   * Request microphone permission from device.
   */
  static async requestPermission(): Promise<boolean> {
    try {
      const response = await requestRecordingPermissionsAsync();
      return response.granted;
    } catch (err) {
      console.warn('[AudioRecorder] Failed to request permissions:', err);
      return false;
    }
  }

  /**
   * Start recording audio on phone using expo-audio with full platform options.
   */
  static async startRecording(): Promise<boolean> {
    try {
      const hasPermission = await this.requestPermission();
      if (!hasPermission) {
        throw new Error('Microphone permission not granted');
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      // Cleanup any previous recording
      if (this.recorderInstance) {
        try {
          await this.recorderInstance.stop();
        } catch {
          // Ignore
        }
        this.recorderInstance = null;
      }

      const nativeAudioModule = AudioModule as unknown as {
        AudioRecorder: new (opts: unknown) => AudioRecorderInstance;
      };

      if (!nativeAudioModule?.AudioRecorder) {
        throw new Error('Native AudioRecorder is not available');
      }

      const options = getPlatformRecordingOptions();
      const recorder = new nativeAudioModule.AudioRecorder(options);
      await recorder.prepareToRecordAsync(options);
      recorder.record();

      this.recorderInstance = recorder;
      return true;
    } catch (err) {
      console.error('[AudioRecorder] Failed to start recording:', err);
      return false;
    }
  }

  /**
   * Stop recording and get recorded audio URI.
   * Flushes AVFoundation buffers and validates file creation.
   */
  static async stopRecording(): Promise<string | null> {
    if (!this.recorderInstance) {
      return null;
    }

    try {
      const recorder = this.recorderInstance;
      this.recorderInstance = null;

      const stopPromise = recorder.stop();
      const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, 3000));
      await Promise.race([stopPromise, timeoutPromise]);

      // Give iOS AVFoundation 400ms to flush the moov atom metadata to disk
      await new Promise((resolve) => setTimeout(resolve, 400));

      try {
        await setAudioModeAsync({
          allowsRecording: false,
        });
      } catch {
        // Ignore audio mode cleanup error
      }

      const uri = recorder.uri;
      if (uri) {
        try {
          const info = await FileSystem.getInfoAsync(uri);
          console.log('[AudioRecorder] Audio recorded, file exists:', info.exists, 'size:', (info as { size?: number }).size);
        } catch {
          // ignore
        }
      }

      return uri;
    } catch (err) {
      console.error('[AudioRecorder] Failed to stop recording:', err);
      return null;
    }
  }

  /** Upload audio through the backend; provider credentials stay on the server. */
  static async uploadAndTranscribe(
    uri: string,
    apiBaseUrl?: string,
    preferredLanguage: VoiceLanguage = 'en-IN'
  ): Promise<AudioUploadResult> {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) throw new Error('Recording could not be found. Please record again.');
    if ('size' in info && info.size < 500) {
      throw new Error('Recording was too short. Please speak a little longer and clearly.');
    }
    return uploadRecording(uri, apiBaseUrl, toSarvamLanguageCode(preferredLanguage),
      (url, fileUri, mimeType) => FileSystem.createUploadTask(url, fileUri, {
        fieldName: 'audio', httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART, mimeType,
      }));
  }
}
