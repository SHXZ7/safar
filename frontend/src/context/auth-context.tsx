import React, { useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { AuthContext } from './auth-state';
import { ApiClient, authSession, createDefaultUserProfile, UserSession, AuthApiResponse, UserProfileData, SavedTripItem } from '../services/api-client';
import {
  removeSavedTrip as filterSavedTrip,
} from '../utils/profile-settings';
import { verifyDemoPhoneOtp } from '../utils/demo-auth';
import { needsProfileSetup } from '../utils/profile-setup';
export type { SavedTripItem };

const DEFAULT_PROFILE = createDefaultUserProfile('guest_user');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [profile, setProfile] = useState<UserProfileData>(DEFAULT_PROFILE);
  const [activeOtpPhone, setActiveOtpPhone] = useState<string | null>(null);
  const [pendingSignupEmail, setPendingSignupEmail] = useState<string | null>(null);
  const [demoOtpPhone, setDemoOtpPhone] = useState<string | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [profileStatus, setProfileStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [setupSkippedFor, setSetupSkippedFor] = useState<string | null>(null);
  const profileRequestRef = useRef(0);
  const ownerRef = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    authSession.onInvalid = () => { profileRequestRef.current += 1; ownerRef.current = null; setUser(null); setProfile(DEFAULT_PROFILE); setProfileStatus('ready'); setIsDemoSession(false); };
    void authSession.restore().then(restored => {
      if (active) {
        ownerRef.current = restored?.id || null;
        setProfile(restored ? createDefaultUserProfile(restored.id) : DEFAULT_PROFILE);
        setProfileStatus(restored ? 'loading' : 'ready');
        setUser(restored); setIsDemoSession(false); setIsLoading(false);
      }
    });
    return () => { active = false; authSession.onInvalid = undefined; };
  }, []);

  const loadProfile = useCallback(async () => {
    const request = ++profileRequestRef.current;
    if (!user || isDemoSession) return;
    try {
      const loaded = await ApiClient.getUserProfile(user.id);
      if (request === profileRequestRef.current && ownerRef.current === user.id) { setProfile(loaded); setProfileStatus('ready'); }
    } catch {
      if (request === profileRequestRef.current) setProfileStatus('error');
    }
  }, [user, isDemoSession]);

  const refreshProfile = useCallback(async () => {
    if (!user || isDemoSession) return;
    setProfileStatus('loading');
    await loadProfile();
  }, [user, isDemoSession, loadProfile]);

  useEffect(() => {
    ownerRef.current = user?.id || null;
    if (!user || isDemoSession) return;
    const request = ++profileRequestRef.current;
    void ApiClient.getUserProfile(user.id).then(loaded => {
      if (request === profileRequestRef.current && ownerRef.current === user.id) {
        setProfile(loaded); setProfileStatus('ready');
      }
    }, () => { if (request === profileRequestRef.current) setProfileStatus('error'); });
    return () => { profileRequestRef.current += 1; };
  }, [user, isDemoSession]);

  const updateProfile = async (updated: Partial<UserProfileData>): Promise<void> => {
    if (!user || profile.userId !== user.id || profileStatus !== 'ready') throw new Error('Your profile is not ready. Please reload it before saving.');
    const owner = user.id;
    const merged: UserProfileData = {
      ...profile,
      ...updated,
      userId: user?.id || profile.userId,
    };
    setProfile(merged);
    if (isDemoSession) return;
    try {
      const saved = await ApiClient.saveUserProfile(merged);
      if (ownerRef.current === owner) setProfile(saved);
      return;
    } catch (error) {
      if (ownerRef.current === owner) setProfile(profile);
      throw error;
    }
  };

  const removeSavedTrip = async (tripId: string): Promise<void> => {
    if (!user || profile.userId !== user.id || profileStatus !== 'ready') throw new Error('Your profile is not ready. Please reload it before saving.');
    const owner = user.id;
    const previous = profile;
    const updatedTrips = filterSavedTrip(previous.savedTrips, tripId);
    setProfile({ ...previous, savedTrips: updatedTrips });
    if (isDemoSession) return;
    try {
      const saved = await ApiClient.removeSavedTrip(previous.userId, tripId, previous);
      if (ownerRef.current === owner) setProfile(saved);
    } catch (error) {
      if (ownerRef.current === owner) setProfile(previous);
      throw error;
    }
  };

  const sendPhoneOtp = async (phone: string): Promise<AuthApiResponse> => {
    const res = await ApiClient.sendPhoneOtp(phone);
    if (res.success) {
      setActiveOtpPhone(phone);
      setDemoOtpPhone(null);
      setPendingSignupEmail(null);
      setIsDemoSession(false);
    }
    return res;
  };

  const startDemoPhoneOtp = async (phone: string) => {
    await authSession.clear();
    ownerRef.current = null;
    setProfile(DEFAULT_PROFILE);
    setProfileStatus('ready');
    setUser(null);
    setPendingSignupEmail(null);
    setActiveOtpPhone(phone);
    setDemoOtpPhone(phone);
    setIsDemoSession(false);
    setSetupSkippedFor(null);
  };

  const verifyPhoneOtp = async (code: string): Promise<AuthApiResponse> => {
    if (!activeOtpPhone) {
      return { success: false, error: 'No phone number provided' };
    }
    if (demoOtpPhone) {
      const demoUser = verifyDemoPhoneOtp(demoOtpPhone, code);
      if (!demoUser) return { success: false, error: 'Incorrect demo code.' };
      ownerRef.current = demoUser.id;
      setProfile(createDefaultUserProfile(demoUser.id));
      setProfileStatus('ready');
      setIsDemoSession(true);
      setUser(demoUser);
      return { success: true, user: demoUser, message: 'Demo session started on this device.' };
    }
    const res = await ApiClient.verifyPhoneOtp(activeOtpPhone, code);
    if (res.success && res.user) {
      ownerRef.current = res.user.id;
      setProfile(createDefaultUserProfile(res.user.id));
      setProfileStatus('loading');
      setIsDemoSession(false);
      setUser(res.user);
    }
    return res;
  };

  const loginWithEmail = async (email: string, password: string): Promise<AuthApiResponse> => {
    const res = await ApiClient.loginWithEmail(email, password);
    if (res.success && res.user) {
      ownerRef.current = res.user.id;
      setProfile(createDefaultUserProfile(res.user.id));
      setProfileStatus('loading');
      setIsDemoSession(false);
      setDemoOtpPhone(null);
      setPendingSignupEmail(null);
      setUser(res.user);
    }
    return res;
  };

  const signupWithEmail = async (email: string, password: string): Promise<AuthApiResponse> => {
    setPendingSignupEmail(null);
    const res = await ApiClient.signupWithEmail(email, password);
    if (res.success && res.requiresEmailConfirmation) {
      setPendingSignupEmail(email.trim().toLowerCase());
    }
    if (res.success && res.user) {
      ownerRef.current = res.user.id;
      setProfile(createDefaultUserProfile(res.user.id));
      setProfileStatus('loading');
      setIsDemoSession(false);
      setDemoOtpPhone(null);
      setPendingSignupEmail(null);
      setUser(res.user);
    }
    return res;
  };

  const verifyEmailSignupOtp = async (code: string): Promise<AuthApiResponse> => {
    if (!pendingSignupEmail) return { success: false, error: 'Enter your email address again to request a new code.' };
    const res = await ApiClient.verifyEmailSignupOtp(pendingSignupEmail, code);
    if (res.success && res.user) {
      ownerRef.current = res.user.id;
      setProfile(createDefaultUserProfile(res.user.id));
      setProfileStatus('loading');
      setIsDemoSession(false);
      setDemoOtpPhone(null);
      setPendingSignupEmail(null);
      setUser(res.user);
    }
    return res;
  };

  const resendEmailSignupOtp = async (): Promise<AuthApiResponse> => {
    if (!pendingSignupEmail) return { success: false, error: 'Enter your email address again to request a new code.' };
    return ApiClient.resendEmailSignupOtp(pendingSignupEmail);
  };

  const logout = async () => {
    if (!isDemoSession) await authSession.logout();
    profileRequestRef.current += 1;
    ownerRef.current = null;
    setUser(null);
    setProfile(DEFAULT_PROFILE);
    setActiveOtpPhone(null);
    setProfileStatus('ready');
    setDemoOtpPhone(null);
    setPendingSignupEmail(null);
    setIsDemoSession(false);
    setSetupSkippedFor(null);
  };

  const isProfileSetupDue = !!user && profileStatus === 'ready' && profile.userId === user.id
    && setupSkippedFor !== user.id && needsProfileSetup(profile);
  const skipProfileSetup = () => setSetupSkippedFor(user?.id || null);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAuthenticated: Boolean(user),
        isDemoSession,
        activeOtpPhone,
        pendingSignupEmail,
        isDemoPhoneOtp: demoOtpPhone !== null,
        isLoading,
        profileStatus,
        refreshProfile,
        sendPhoneOtp,
        startDemoPhoneOtp,
        verifyPhoneOtp,
        loginWithEmail,
        signupWithEmail,
        verifyEmailSignupOtp,
        resendEmailSignupOtp,
        updateProfile,
        removeSavedTrip,
        logout,
        isProfileSetupDue,
        skipProfileSetup,
      }}>
      {children}
    </AuthContext.Provider>
  );
}


