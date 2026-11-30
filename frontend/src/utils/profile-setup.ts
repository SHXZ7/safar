/** A new account still carries the placeholder name, so the traveler has not told us who they are. */
export function needsProfileSetup(profile: { fullName: string }) {
  return /^(traveler|guest)?$/i.test(profile.fullName.trim());
}
