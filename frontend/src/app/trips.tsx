import { openPlanner } from '@/utils/open-voice';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { showAlert } from '@/components/ui/app-alert';
import { PlansLibrary } from '@/components/plan/plans-library';
import { usePlanMap } from '@/context/plan-map-context';
import { ProposedPlanView } from '@/components/plan/proposed-plan-view';
import { useAuth } from '@/context/auth-state';
import type { SavedTripItem } from '@/services/api-client';
import { MobileAudioRecorder } from '@/services/audio-recorder';
import {
  TripPlanResult,
  VoiceAgent,
  type ConversationMessage,
  getApiBaseUrl,
} from '@/services/voice-agent';

export default function TripsScreen() {
  const { profile, updateProfile, removeSavedTrip, profileStatus, refreshProfile } = useAuth();
  const { openMap } = usePlanMap();
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const openedFromHomeRef = useRef<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<TripPlanResult | null>(null);
  const [previousPlan, setPreviousPlan] = useState<TripPlanResult | null>(null);

  // In-place Voice Edit State when viewing a plan
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [voiceStageText, setVoiceStageText] = useState('');

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editHeard, setEditHeard] = useState('');
  const [editQuestion, setEditQuestion] = useState('');
  const [editError, setEditError] = useState('');
  const [editChanges, setEditChanges] = useState<string[]>([]);
  const [editWarnings, setEditWarnings] = useState<string[]>([]);
  const messagesRef = useRef<ConversationMessage[]>([]);
  const requestRef = useRef(0);
  const recordingRef = useRef(false);
  const savedTrips = profile.savedTrips;

  useEffect(() => () => {
    requestRef.current += 1;
    if (recordingRef.current) void MobileAudioRecorder.stopRecording();
  }, []);

  useEffect(() => {
    if (!isVoiceListening) return;
    const timer = setInterval(() => setVoiceSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [isVoiceListening]);

  const clearEdit = useCallback(() => {
    messagesRef.current = [];
    setPreviousPlan(null);
    setEditHeard(''); setEditQuestion(''); setEditError('');
    setEditChanges([]); setEditWarnings([]);
  }, []);

  const handleOpenTrip = useCallback((trip: SavedTripItem) => {
    if (!trip.plan) {
      showAlert('Itinerary unavailable', 'This saved trip has no itinerary. Create a new plan to add one.');
      return;
    }
    clearEdit();
    setSelectedTripId(trip.id);
    setSelectedPlan(trip.plan);
  }, [clearEdit]);

  useEffect(() => {
    if (!tripId || profileStatus !== 'ready' || openedFromHomeRef.current === tripId) return;
    const timer = setTimeout(() => {
      if (openedFromHomeRef.current === tripId) return;
      openedFromHomeRef.current = tripId;
      const trip = savedTrips.find(item => item.id === tripId);
      if (trip) handleOpenTrip(trip);
      else showAlert('Trip not found', 'This itinerary is no longer in your saved trips.');
    }, 0);
    return () => clearTimeout(timer);
  }, [tripId, profileStatus, savedTrips, handleOpenTrip]);

  const handleSaveUpdatedPlan = async (plan: TripPlanResult) => {
    if (isSaving || !selectedTripId) return false;
    setIsSaving(true);
    try {
      await updateProfile({ savedTrips: savedTrips.map((trip) => trip.id === selectedTripId
        ? { ...trip, duration: plan.duration, cost: plan.budget, status: 'saved' as const, plan }
        : trip) });
      return true;
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Could not save changes. Please try again.');
      return false;
    } finally { setIsSaving(false); }
  };

  const handleToggleVoiceEdit = async () => {
    if (previousPlan || isSaving) return;
    if (isProcessingVoice) {
      requestRef.current += 1;
      setIsProcessingVoice(false); setVoiceStageText('');
      return;
    }
    const request = ++requestRef.current;
    if (!isVoiceListening) {
      setEditError(''); setVoiceSeconds(0);
      setVoiceStageText('Starting microphone…');
      setIsProcessingVoice(true);
      try {
        const started = await MobileAudioRecorder.startRecording();
        if (request !== requestRef.current) {
          if (started) await MobileAudioRecorder.stopRecording();
          return;
        }
        if (!started) throw new Error('Could not start microphone. Check microphone permission.');
        recordingRef.current = true;
        setIsVoiceListening(true);
        setVoiceStageText('Listening… Tap again when finished.');
      } catch (error) {
        if (request === requestRef.current) setEditError(error instanceof Error ? error.message : 'Could not record.');
      } finally {
        if (request === requestRef.current) setIsProcessingVoice(false);
      }
      return;
    }
    setIsVoiceListening(false); setVoiceSeconds(0);
    setIsProcessingVoice(true); setVoiceStageText('Transcribing your request…');
    try {
      recordingRef.current = false;
      const uri = await MobileAudioRecorder.stopRecording();
      if (!uri) throw new Error('No audio recorded. Please try again.');
      const { transcript } = await MobileAudioRecorder.uploadAndTranscribe(uri, getApiBaseUrl(), profile.voiceSettings.language);
      if (request !== requestRef.current || !selectedPlan) return;
      if (!transcript.trim()) throw new Error('I could not hear your request. Please try again.');
      setEditHeard(transcript.trim()); setEditQuestion(''); setEditError('');
      const messages: ConversationMessage[] = [...messagesRef.current, { role: 'user', content: transcript.trim() }];
      setVoiceStageText('Checking your requested changes…');
      const response = await VoiceAgent.editPlan(selectedPlan, messages, profile.voiceSettings.language);
      if (request !== requestRef.current) return;
      if (response.type === 'question') {
        messagesRef.current = [...messages, { role: 'assistant', content: response.text }];
        setEditQuestion(response.text);
      } else if (response.type === 'error') setEditError(response.text);
      else {
        setPreviousPlan(selectedPlan); setSelectedPlan(response.plan);
        setEditChanges(response.changes); setEditWarnings(response.warnings);
        messagesRef.current = [];
      }
    } catch (error) {
      if (request === requestRef.current) setEditError(error instanceof Error ? error.message : 'Could not update your plan.');
    } finally {
      if (request === requestRef.current) { setIsProcessingVoice(false); setVoiceStageText(''); }
    }
  };

  const handleKeepChanges = async (resolved?: TripPlanResult) => {
    if (selectedPlan && await handleSaveUpdatedPlan(resolved || selectedPlan)) clearEdit();
  };

  const handleUndoChanges = () => {
    if (isSaving) return;
    if (previousPlan) setSelectedPlan(previousPlan);
    clearEdit();
  };

  // If a plan is opened, display ProposedPlanView
  if (selectedPlan) {
    return (
      <ProposedPlanView
        plan={selectedPlan}
        previousPlan={previousPlan}
        onKeepChanges={handleKeepChanges}
        onUndoChanges={handleUndoChanges}
        isSaved={!previousPlan && savedTrips.find(trip => trip.id === selectedTripId)?.status === 'saved'}
        isSaving={isSaving}
        editHeard={editHeard}
        editQuestion={editQuestion}
        editError={editError}
        editChanges={editChanges}
        editWarnings={editWarnings}
        onDismissEdit={clearEdit}
        onSaveTrip={resolved => handleSaveUpdatedPlan(resolved || selectedPlan)}
        onClose={() => {
          requestRef.current += 1;
          setSelectedPlan(null);
          clearEdit();
        }}
        isVoiceListening={isVoiceListening}
        voiceSeconds={voiceSeconds}
        isProcessingVoice={isProcessingVoice}
        voiceStageText={voiceStageText}
        onToggleVoiceEdit={handleToggleVoiceEdit}
      />
    );
  }

  return <PlansLibrary trips={savedTrips} status={profileStatus} onCreate={() => openPlanner()}
    onOpen={handleOpenTrip} onMap={trip => { if (trip.plan) openMap(trip.plan); }}
    onRemove={async trip => { await removeSavedTrip(trip.id); }} onRetry={() => void refreshProfile()} />;
}
