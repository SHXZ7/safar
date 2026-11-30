import { CircularVoiceReveal } from '@/components/voice/circular-voice-reveal';
import { VoicePlannerView } from '@/components/voice/voice-planner-view';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Keyboard, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';

import { ProposedPlanView } from '@/components/plan/proposed-plan-view';
import { useAuth } from '@/context/auth-state';
import { MobileAudioRecorder } from '@/services/audio-recorder';
import {
  toSpeechRecognitionLocale,
  toSpeechSynthesisLocale,
} from '@/utils/profile-settings';
import {
  applyTripIntakeToPlan,
  extractTripIntakeDetails,
  getNextTripIntakeQuestion,
  getTripIntakeQuestion,
  type TripIntakeField,
} from '@/utils/trip-intake';
import {
  VoiceAgent,
  TripPlanResult,
  ConversationMessage,
  getApiBaseUrl,
} from '@/services/voice-agent';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionResultItem;
}

interface SpeechRecognitionResultsList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultsList;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (e: SpeechRecognitionEvent) => void;
  onerror: (e: unknown) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

export default function VoiceScreen() {
  const { profile, updateProfile, profileStatus } = useAuth();
  const params = useLocalSearchParams<{ initialPrompt?: string; inputMode?: string }>();
  const [typedInput, setTypedInput] = useState('');
  const [showTypedInput, setShowTypedInput] = useState(params.inputMode === 'text');
  const seedHandledRef = useRef(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStage, setProcessingStage] = useState('Understanding your reply…');
  const [isStartingRecording, setIsStartingRecording] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [questionField, setQuestionField] = useState<TripIntakeField | null>(null);
  const retryKindRef = useRef<'microphone' | 'planner'>('microphone');
  const activeRef = useRef(true);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  // User's live speech transcript in typing format
  const [transcript, setTranscript] = useState('');
  const startingRecordingRef = useRef(false);

  // AI Conversational state
  const [conversation, setConversation] = useState<ConversationMessage[]>([]);
  const conversationRef = useRef<ConversationMessage[]>([]);
  const [aiQuestion, setAiQuestion] = useState<string | null>(null);
  const [planResult, setPlanResult] = useState<TripPlanResult | null>(null);
  const [previousPlanResult, setPreviousPlanResult] = useState<TripPlanResult | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editHeard, setEditHeard] = useState('');
  const [editQuestion, setEditQuestion] = useState('');
  const [editError, setEditError] = useState('');
  const [editChanges, setEditChanges] = useState<string[]>([]);
  const [editWarnings, setEditWarnings] = useState<string[]>([]);
  const editMessagesRef = useRef<ConversationMessage[]>([]);
  const editModeRef = useRef(false);
  const savedBeforeEditRef = useRef(false);
  const savedTripIdRef = useRef<string | null>(null);

  // Refs for SpeechRecognition to prevent stale closures
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestTranscriptRef = useRef('');
  const isListeningRef = useRef(false);
  const isProcessingRef = useRef(false);
  const isRecordingNativeRef = useRef(false);
  const requestIdRef = useRef(0);

  const speakResponse = useCallback(
    (text: string) => {
      if (!profile.voiceSettings.speakResponses || !text.trim()) return;

      const requestId = requestIdRef.current;
      void Speech.stop().then(() => {
        if (!activeRef.current || requestId !== requestIdRef.current) return;
        Speech.speak(text, { language: toSpeechSynthesisLocale(profile.voiceSettings.language), rate: 0.96 });
      }).catch(() => {});
    },
    [profile.voiceSettings.language, profile.voiceSettings.speakResponses]
  );

  const stopVoiceSession = useCallback(() => {
    requestIdRef.current += 1;
    latestTranscriptRef.current = '';
    isListeningRef.current = false;
    isProcessingRef.current = false;
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onend = () => {};
      recognition.onresult = () => {};
      recognition.onerror = () => {};
      try { recognition.stop(); } catch { /* Recognition may already be stopped. */ }
    }
    if (isRecordingNativeRef.current) {
      isRecordingNativeRef.current = false;
      void MobileAudioRecorder.stopRecording();
    }
    void Speech.stop();
  }, []);

  useEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; stopVoiceSession(); };
  }, [stopVoiceSession]);

  // Live recording timer so user sees that microphone is capturing audio
  useEffect(() => {
    if (!isListening) return;

    const interval = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isListening]);

  const handleSaveTrip = useCallback(
    async (plan: TripPlanResult) => {
      setIsSaving(true);
      try {
        const newTrip = {
          id: savedTripIdRef.current || `trip-${Date.now()}`,
          destination: plan.destination.split(',')[0].trim(),
          duration: plan.duration,
          cost: plan.budget,
          status: 'saved' as const,
          plan,
        };
        const existing = (profile.savedTrips || []).filter(
          (t) => t.id !== newTrip.id
        );
        const updatedSavedTrips = [newTrip, ...existing];
        await updateProfile({
          savedTrips: updatedSavedTrips,
          tripsCount: updatedSavedTrips.length,
        });
        savedTripIdRef.current = newTrip.id;
        setIsSaved(true);
        return true;
      } catch (e) {
        console.warn('Failed to save trip:', e);
        setIsSaved(false);
        setEditError('Could not save your trip. Your changes are still here; please retry.');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [profile, updateProfile]
  );

  const processUserVoice = useCallback(
    async (userSpeech: string, retry = false) => {
      if (!activeRef.current) return;
      setVoiceError(null);
      const requestId = ++requestIdRef.current;
      setIsProcessing(true);
      isProcessingRef.current = true;
      setProcessingStage('Understanding your reply…');

      const updatedHistory: ConversationMessage[] = retry ? [...conversationRef.current] : [
        ...conversationRef.current,
        { role: 'user', content: userSpeech },
      ];
      conversationRef.current = updatedHistory;
      setConversation(updatedHistory);

      try {
        const intakeContext = {
          homeCity: profile.homeCity,
          defaultBudget: profile.defaultBudget,
          language: profile.voiceSettings.language,
        };
        const nextIntakeQuestion = getNextTripIntakeQuestion(updatedHistory, intakeContext);
        if (nextIntakeQuestion) {
          setQuestionField(nextIntakeQuestion.field);
          setAiQuestion(nextIntakeQuestion.text);
          speakResponse(nextIntakeQuestion.text);
          const nextHistory: ConversationMessage[] = [
            ...updatedHistory,
            { role: 'assistant', content: nextIntakeQuestion.text },
          ];
          conversationRef.current = nextHistory;
          setConversation(nextHistory);
          return;
        }

        setProcessingStage('Creating your itinerary…');
        const response = await VoiceAgent.interact(updatedHistory, {
          homeCity: profile.homeCity,
          defaultBudget: profile.defaultBudget,
          travelPreferences: profile.travelPreferences,
          voiceSettings: profile.voiceSettings,
        });
        if (requestId !== requestIdRef.current) return;
        if (response.type === 'question') {
          setQuestionField(null);
          setAiQuestion(response.text);
          speakResponse(response.text);
          setPlanResult(null);
          const nextHistory: ConversationMessage[] = [
            ...updatedHistory,
            { role: 'assistant', content: response.text },
          ];
          conversationRef.current = nextHistory;
          setConversation(nextHistory);
        } else {
          const tripDetails = extractTripIntakeDetails(updatedHistory, intakeContext);
          const completePlan = applyTripIntakeToPlan(response.plan, tripDetails);
          setAiQuestion(null);
          savedTripIdRef.current = null;
          setPlanResult(completePlan);
          speakResponse(completePlan.summary);
          // Persist newly generated trip plan to Supabase DB
          handleSaveTrip(completePlan).catch(() => {});
          const nextHistory: ConversationMessage[] = [
            ...updatedHistory,
            { role: 'assistant', content: completePlan.summary },
          ];
          conversationRef.current = nextHistory;
          setConversation(nextHistory);
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        console.error('[Voice] Groq AI error:', err);
        retryKindRef.current = 'planner';
        setVoiceError('The planner couldn’t connect. Your answers are still here.');
      } finally {
        if (requestId === requestIdRef.current) {
          setIsProcessing(false);
          isProcessingRef.current = false;
        }
      }
    },
    [
      handleSaveTrip,
      profile.homeCity,
      profile.defaultBudget,
      profile.travelPreferences,
      profile.voiceSettings,
      speakResponse,
    ]
  );

  const processUserVoiceRef = useRef(processUserVoice);
  useEffect(() => {
    processUserVoiceRef.current = processUserVoice;
  }, [processUserVoice]);

  useEffect(() => {
    if (seedHandledRef.current || profileStatus !== 'ready' || typeof params.initialPrompt !== 'string' || !params.initialPrompt.trim()) return;
    const prompt = params.initialPrompt.trim().slice(0, 1500);
    const timer = setTimeout(() => {
      if (seedHandledRef.current) return;
      seedHandledRef.current = true;
      setTranscript(prompt);
      void processUserVoiceRef.current(prompt);
    }, 0);
    return () => clearTimeout(timer);
  }, [params.initialPrompt, profileStatus]);

  const submitReply = (value: string) => {
    const text = value.trim();
    if (!text || isProcessingRef.current || isListeningRef.current || startingRecordingRef.current || profileStatus !== 'ready') return;
    void Speech.stop();
    setTypedInput('');
    setTranscript(text);
    Keyboard.dismiss();
    void processUserVoiceRef.current(text);
  };

  const submitTypedInput = () => {
    const text = typedInput.trim();
    if (!text || isProcessingRef.current || isListeningRef.current || profileStatus !== 'ready') return;
    submitReply(text);
  };

  // Initialize Web Speech API if supported in browser/web view
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const windowObj = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };

      const SpeechRec = windowObj.SpeechRecognition || windowObj.webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-IN';

        rec.onresult = (e: SpeechRecognitionEvent) => {
          if (!activeRef.current || !isListeningRef.current) return;
          let fullText = '';
          for (let i = 0; i < e.results.length; ++i) {
            const piece = e.results[i]?.[0]?.transcript || '';
            fullText += piece;
          }
          const raw = fullText.trim();
          if (raw) {
            latestTranscriptRef.current = raw;
            setTranscript(raw);
          }
        };

        rec.onerror = (e: unknown) => {
          setIsListening(false);
          isListeningRef.current = false;
          latestTranscriptRef.current = '';
          retryKindRef.current = 'microphone';
          const errObj = e as { error?: string } | undefined;
          const errType = errObj?.error;
          setVoiceError(errType === 'not-allowed'
            ? 'Microphone permission is needed. Allow access in your device settings, or type your reply.'
            : errType === 'no-speech'
              ? 'No speech was captured. Try speaking again, or type your reply.'
              : 'The microphone couldn’t start. Try again, or type your reply.');
        };

        rec.onend = () => {
          // Plan edits are submitted by the edit handler, never by the new-trip flow.
          if (editModeRef.current || !activeRef.current) return;
          setIsListening(false);
          isListeningRef.current = false;

          // When speech ends automatically, send to Groq!
          const finalText = latestTranscriptRef.current.trim();
          latestTranscriptRef.current = '';
          if (finalText && !isProcessingRef.current) {
            processUserVoiceRef.current(finalText);
          }
        };

        recognitionRef.current = rec;
      }
    }
  }, []);

  const handleStartListening = async () => {
    if (!activeRef.current || startingRecordingRef.current || isProcessingRef.current || isListeningRef.current || profileStatus !== 'ready') return;
    const startRequestId = ++requestIdRef.current;
    startingRecordingRef.current = true;
    setIsStartingRecording(true);
    editModeRef.current = false;
    retryKindRef.current = 'microphone';
    void Speech.stop();
    Keyboard.dismiss();
    setVoiceError(null);
    setTranscript('');
    latestTranscriptRef.current = '';
    setRecordingSeconds(0);
    try {
      const recognition = recognitionRef.current;
      if (recognition) {
        recognition.lang = toSpeechRecognitionLocale(profile.voiceSettings.language);
        isListeningRef.current = true;
        setIsListening(true);
        recognition.start();
      } else {
        const started = await MobileAudioRecorder.startRecording();
        if (!activeRef.current || startRequestId !== requestIdRef.current) {
          if (started) await MobileAudioRecorder.stopRecording();
          return;
        }
        if (!started) throw new Error('Microphone permission is needed.');
        isRecordingNativeRef.current = true;
        isListeningRef.current = true;
        setIsListening(true);
      }
    } catch {
      if (activeRef.current && startRequestId === requestIdRef.current) {
        isListeningRef.current = false;
        setIsListening(false);
        setVoiceError('Microphone permission is needed. Allow access in your device settings, or type your reply.');
      }
    } finally {
      startingRecordingRef.current = false;
      if (activeRef.current && startRequestId === requestIdRef.current) setIsStartingRecording(false);
    }
  };

  const handleStopListening = async () => {
    setIsListening(false);
    isListeningRef.current = false;
    setRecordingSeconds(0);

    // 1. Native Audio Recording (Expo Go on iPhone / Android)
    if (isRecordingNativeRef.current) {
      isRecordingNativeRef.current = false;
      const transcriptionRequestId = ++requestIdRef.current;
      setIsProcessing(true);
      isProcessingRef.current = true;
      setProcessingStage('Understanding your reply…');

      try {
        const audioUri = await MobileAudioRecorder.stopRecording();
        if (!audioUri) {
          throw new Error('No audio captured');
        }

        const baseUrl = getApiBaseUrl();
        const { transcript: rawTranscript } = await MobileAudioRecorder.uploadAndTranscribe(
          audioUri,
          baseUrl,
          profile.voiceSettings.language
        );
        if (transcriptionRequestId !== requestIdRef.current) return;

        if (!rawTranscript || !rawTranscript.trim()) {
          setVoiceError('No speech was captured. Try speaking again, or type your reply.');
          setTranscript('');
          setIsProcessing(false);
          isProcessingRef.current = false;
          return;
        }

        const recognizedText = rawTranscript.trim();
        setTranscript(recognizedText);
        latestTranscriptRef.current = recognizedText;
        setProcessingStage('Understanding your reply…');
        await processUserVoice(recognizedText);
      } catch (err: unknown) {
        if (transcriptionRequestId !== requestIdRef.current) return;
        console.error('[Voice] Native transcription error:', err);
        retryKindRef.current = 'microphone';
        setVoiceError('We couldn’t understand that recording. Check your connection and try again, or type your reply.');
        setTranscript('');
        setIsProcessing(false);
        isProcessingRef.current = false;
      }
      return;
    }

    // 2. Web Speech API (Desktop Browser)
    const rec = recognitionRef.current;
    if (rec && typeof rec.stop === 'function') {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }

    const textToSend = latestTranscriptRef.current.trim();
    latestTranscriptRef.current = '';
    if (textToSend && !isProcessingRef.current) {
      processUserVoice(textToSend);
    } else if (!textToSend && !isProcessingRef.current) {
      setVoiceError('No speech was captured. Try speaking again, or type your reply.');
    }
  };

  const toggleMic = () => {
    if (isProcessing) {
      requestIdRef.current += 1;
      // Tap to cancel if server or network takes long
      setIsProcessing(false);
      isProcessingRef.current = false;
      setProcessingStage('');
      retryKindRef.current = 'planner';
      setVoiceError('Request cancelled. Your answers are still here.');
      return;
    }

    if (isListening) {
      handleStopListening();
    } else {
      handleStartListening();
    }
  };

  const handleVoiceEditToggle = async () => {
    if (previousPlanResult || isSaving) return;
    if (isProcessingRef.current) {
      requestIdRef.current += 1;
      setIsProcessing(false);
      isProcessingRef.current = false;
      setProcessingStage('');
      setEditError('Edit cancelled. Your current plan is unchanged.');
      return;
    }
    if (!planResult) return;
    editModeRef.current = true;
    if (!isListeningRef.current) {
      const startRequestId = ++requestIdRef.current;
      setIsProcessing(true);
      isProcessingRef.current = true;
      void Speech.stop();
      latestTranscriptRef.current = '';
      setEditError('');
      setEditHeard('');
      setRecordingSeconds(0);
      try {
        const rec = recognitionRef.current;
        if (rec) {
          rec.lang = toSpeechRecognitionLocale(profile.voiceSettings.language);
          rec.start();
        } else {
          const started = await MobileAudioRecorder.startRecording();
          if (startRequestId !== requestIdRef.current) {
            if (started) await MobileAudioRecorder.stopRecording();
            return;
          }
          if (!started) throw new Error('Microphone permission is required.');
          isRecordingNativeRef.current = true;
        }
        setIsListening(true);
        isListeningRef.current = true;
      } catch {
        if (startRequestId === requestIdRef.current) setEditError('Could not start the microphone. Check Expo Go microphone permissions.');
      } finally {
        if (startRequestId === requestIdRef.current) {
          setIsProcessing(false);
          isProcessingRef.current = false;
        }
      }
      return;
    }
    const editRequestId = ++requestIdRef.current;
    setIsListening(false);
    isListeningRef.current = false;
    setIsProcessing(true);
    isProcessingRef.current = true;
    setProcessingStage('Understanding your edit…');
    try {
      let instruction = latestTranscriptRef.current.trim();
      if (isRecordingNativeRef.current) {
        isRecordingNativeRef.current = false;
        const audioUri = await MobileAudioRecorder.stopRecording();
        if (!audioUri) throw new Error('No audio captured');
        const transcription = await MobileAudioRecorder.uploadAndTranscribe(
          audioUri, getApiBaseUrl(), profile.voiceSettings.language
        );
        instruction = transcription.transcript.trim();
      } else recognitionRef.current?.stop();
      if (editRequestId !== requestIdRef.current) return;
      if (!instruction) throw new Error('No speech detected');
      setEditHeard(instruction);
      setProcessingStage('Checking changes against your current plan…');
      const messages: ConversationMessage[] = [
        ...editMessagesRef.current, { role: 'user', content: instruction },
      ];
      const response = await VoiceAgent.editPlan(planResult, messages, profile.voiceSettings.language);
      if (editRequestId !== requestIdRef.current) return;
      if (response.type === 'question') {
        editMessagesRef.current = [...messages, { role: 'assistant', content: response.text }];
        setEditQuestion(response.text);
        setEditError('');
        speakResponse(response.text);
      } else if (response.type === 'error') {
        setEditError(response.text);
      } else {
        savedBeforeEditRef.current = isSaved;
        setPreviousPlanResult(planResult);
        setPlanResult(response.plan);
        setIsSaved(false);
        setEditChanges(response.changes);
        setEditWarnings(response.warnings);
        setEditQuestion('');
        setEditError('');
        editMessagesRef.current = [];
        speakResponse(response.changes.slice(0, 2).join('. '));
      }
    } catch (error) {
      if (editRequestId !== requestIdRef.current) return;
      console.warn('[Voice] Edit failed:', error);
      setEditError('Could not understand or complete that edit. Your current plan is unchanged. Please try again.');
    } finally {
      if (editRequestId === requestIdRef.current) {
        setIsProcessing(false);
        isProcessingRef.current = false;
        setProcessingStage('');
      }
    }
  };

  const clearEditReview = () => {
    setPreviousPlanResult(null);
    setEditChanges([]);
    setEditWarnings([]);
    setEditQuestion('');
    setEditHeard('');
    setEditError('');
    editMessagesRef.current = [];
  };

  const handleKeepChanges = async (resolved?: TripPlanResult) => {
    if (!planResult || isSaving) return;
    if (await handleSaveTrip(resolved || planResult)) clearEditReview();
  };

  const handleUndoChanges = () => {
    if (isSaving) return;
    if (previousPlanResult) {
      setPlanResult(previousPlanResult);
      setIsSaved(savedBeforeEditRef.current);
    }
    clearEditReview();
    void Speech.stop();
  };

  // If a proposed plan is decided, show the dedicated light-themed Proposed Plan UI
  if (planResult) {
    return (
      <ProposedPlanView
        plan={planResult}
        previousPlan={previousPlanResult}
        onKeepChanges={handleKeepChanges}
        onUndoChanges={handleUndoChanges}
        isSaved={isSaved}
        isSaving={isSaving}
        editHeard={editHeard}
        editQuestion={editQuestion}
        editError={editError}
        editChanges={editChanges}
        editWarnings={editWarnings}
        onDismissEdit={() => { clearEditReview(); void Speech.stop(); }}
        onSaveTrip={resolved => handleSaveTrip(resolved || planResult)}
        onClose={() => {
          requestIdRef.current += 1;
          editModeRef.current = false;
          clearEditReview();
          void Speech.stop();
          setPlanResult(null);
          setPreviousPlanResult(null);
          setTranscript('');
          conversationRef.current = [];
          setConversation([]);
          setAiQuestion(null);
        }}
        isVoiceListening={isListening}
        voiceSeconds={recordingSeconds}
        isProcessingVoice={isProcessing}
        voiceStageText={processingStage}
        onToggleVoiceEdit={handleVoiceEditToggle}
      />
    );
  }

  const details = extractTripIntakeDetails(conversation, { homeCity: profile.homeCity, defaultBudget: profile.defaultBudget });

  const correctDetail = (field: TripIntakeField) => {
    if (isListeningRef.current || isProcessingRef.current || startingRecordingRef.current || profileStatus !== 'ready') return;
    const question = getTripIntakeQuestion(field, profile.voiceSettings.language);
    const nextHistory: ConversationMessage[] = [...conversationRef.current, { role: 'assistant', content: question.text }];
    conversationRef.current = nextHistory;
    setConversation(nextHistory);
    setQuestionField(field);
    setAiQuestion(question.text);
    setVoiceError(null);
    if (field === 'destination' || field === 'origin') setShowTypedInput(true);
    speakResponse(question.text);
  };

  return (
    <CircularVoiceReveal>
      <VoicePlannerView
        language={profile.voiceSettings.language}
        details={details}
        question={aiQuestion}
        questionField={questionField}
        error={voiceError}
        transcript={transcript}
        listening={isListening}
        processing={isProcessing}
        starting={isStartingRecording}
        processingStage={processingStage}
        recordingSeconds={recordingSeconds}
        ready={profileStatus === 'ready'}
        showTypedInput={showTypedInput}
        typedInput={typedInput}
        onChangeText={setTypedInput}
        onToggleType={() => { Keyboard.dismiss(); setShowTypedInput(value => !value); }}
        onSubmit={submitTypedInput}
        onReply={submitReply}
        onCorrectDetail={correctDetail}
        onToggleMic={toggleMic}
        onBack={() => {
          activeRef.current = false;
          stopVoiceSession();
          if (router.canGoBack()) router.back();
          else router.replace('/explore');
        }}
        onRetry={() => {
          if (retryKindRef.current === 'planner') void processUserVoiceRef.current('', true);
          else void handleStartListening();
        }}
      />
    </CircularVoiceReveal>
  );
}
