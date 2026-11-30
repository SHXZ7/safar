# Authentication setup

Email authentication uses Supabase Auth. The phone entry on the welcome screen is an explicitly labeled local demo. It sends no SMS, creates no real account, issues no access/refresh tokens, and keeps profile edits and saved trips in memory only. Use the code shown on the demo screen (246810). Closing/reloading the app or signing out ends the demo; use email for a real account.

1. Configure backend SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY. The service-role key stays on the backend; never use an EXPO_PUBLIC variable for it. The anon key is used for Supabase Auth calls; service role is used for protected profile database operations.
2. Apply backend/schema.sql if this is a fresh database, then the existing traveler_profiles migration if needed, then migrations/2026-11-29_supabase_auth.sql in Supabase SQL Editor. Review this migration first: it removes old permissive table policies. Do not rerun schema.sql afterward, since it recreates permissive policies.
3. Enable Email in Authentication > Providers. Keep email confirmation enabled; configure SMTP for reliable delivery and set Supabase's Site URL to a real confirmation landing page. The app tells users to confirm in email and then return to log in. No automatic email deep-link login is required for this flow.
4. Keep Supabase Phone disabled for now. The welcome screen uses the separate local demo; the backend's real phone endpoints still fail closed if SMS is unavailable. To enable real SMS later, configure a supported provider and India delivery/DLT requirements, then explicitly replace the demo entry with the real OTP flow. Never let a demo code authenticate a real account.
5. Restart the backend and reload Expo Go. SecureStore is bundled in Expo Go; the SDK-compatible package/config plugin is installed for future builds. iPhone uses device-only Keychain storage. Web uses sessionStorage, which ends with the browser session.
6. Test with your own email account: signup -> email confirmation -> login; wrong password; close/reopen app; expired access token refresh; logout; unauthenticated profile access (401); another user's profile (403). For the phone demo, test wrong code -> shown code -> edit profile/save/remove trip -> logout/reload; no demo data should appear in a real account.

## Existing accounts

Previous accounts were records in public.users, not Supabase Auth identities. They cannot log in via the old password hash after this change. Do not auto-link accounts by an unverified email or phone number. Export/backup existing profiles before a controlled migration to verified Supabase Auth identities, including foreign-key ownership updates. The migration stops on existing identity conflicts rather than silently moving trip data. For development-only demo accounts, use a fresh verified Auth account after backing up any trips you want to retain.

## Verification limits

Unit tests use mocked Supabase Auth responses and Fastify injection. A separate opt-in live check (`node --import tsx scripts/verify-live-auth.ts --confirm-synthetic-account`, from backend/) creates a temporary confirmed synthetic account, tests the real provider/backend/database pipeline, and deletes only that account and its data. It sends no email or SMS and starts no listening server. This does not verify signup email delivery, confirmation links, SMTP, or device Keychain/navigation behavior.

On November 29, 2026, the Auth integration migration was applied to Safar after a verified local backup. It added missing travel/voice setting columns, installed the Auth identity sync trigger, and removed public table access. All 30 existing public.users records and their existing profiles were preserved. They are still legacy records, not migrated Supabase Auth accounts. Email signup and email confirmation are enabled; Phone remains disabled by request. Custom SMTP and the confirmation landing URL still require owner verification/configuration in the dashboard; these settings were not changed through MCP.

The legacy public.otps table and password hashes are unused by the runtime. Retain or remove them only after backup and migration review. Supabase performs OTP validation, throttling and expiry. Logout revokes the refresh session; already-issued access JWTs remain valid until Supabase's configured expiry.
