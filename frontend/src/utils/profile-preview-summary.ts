import type { UserProfileData } from '../services/api-client';

export type ProfilePreviewSummary = {
  initials: string;
  name: string;
  homeCity: string;
  tripsCount: number;
};

export function buildProfilePreviewSummary(
  profile: Pick<UserProfileData, 'fullName' | 'homeCity' | 'tripsCount'>
): ProfilePreviewSummary {
  const name = profile.fullName.trim().split(/\s+/).filter(Boolean).join(' ') || 'Traveler';
  const nameParts = name.split(/\s+/);
  const initials = nameParts.length > 1
    ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();

  return {
    initials,
    name,
    homeCity: profile.homeCity.trim() || 'Add your home city',
    tripsCount: profile.tripsCount,
  };
}
