import { createContext, useContext } from 'react';
import type { AuthApiResponse, UserProfileData, UserSession } from '../services/api-client';

export interface AuthContextType {
  user: UserSession | null;
  profile: UserProfileData;
  isAuthenticated: boolean;
  isDemoSession: boolean;
  activeOtpPhone: string | null;
  pendingSignupEmail: string | null;
  isDemoPhoneOtp: boolean;
  isLoading: boolean;
  profileStatus: 'loading' | 'ready' | 'error';
  refreshProfile: () => Promise<void>;
  sendPhoneOtp: (phone: string) => Promise<AuthApiResponse>;
  startDemoPhoneOtp: (phone: string) => Promise<void>;
  verifyPhoneOtp: (code: string) => Promise<AuthApiResponse>;
  loginWithEmail: (email: string, password: string) => Promise<AuthApiResponse>;
  signupWithEmail: (email: string, password: string) => Promise<AuthApiResponse>;
  verifyEmailSignupOtp: (code: string) => Promise<AuthApiResponse>;
  resendEmailSignupOtp: () => Promise<AuthApiResponse>;
  updateProfile: (updated: Partial<UserProfileData>) => Promise<void>;
  removeSavedTrip: (tripId: string) => Promise<void>;
  logout: () => Promise<void>;
  /** True once a signed-in traveler's loaded profile still has no name. */
  isProfileSetupDue: boolean;
  skipProfileSetup: () => void;
}

// Keep the context separate from the component-only Fast Refresh boundary.
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
