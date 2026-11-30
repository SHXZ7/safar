# Safar Backend

Fastify + TypeScript backend service for Safar (India Voice Trip Agent).

## Architecture
- Node.js + Fastify + TypeScript
- Real-time agent streaming via SSE / WebSocket
- Tool calling orchestration for region packs, weather, routing, cost estimation
- Marketplace & booking state machine

## Database setup

For existing Supabase projects, run `migrations/2026-11-28_create_traveler_profiles.sql` in the Supabase SQL editor before using profile settings. Fresh databases can use the traveler profile table definition in `schema.sql`.

## Voice configuration

Set `SARVAM_API_KEY` in the backend environment and restart the service. The app uploads recordings only to `/api/voice/transcribe`; it never calls the provider directly. Uploads time out after 35 seconds and cancel the native task. The provider request times out after 30 seconds. If transcription is not configured, users receive an error and can type their trip idea instead.

## Tests

Run `npm test` from this folder. Its preload script isolates unit tests from local provider credentials and Supabase, so tests cannot modify a developer's live project. Authentication and storage failure tests use explicit fixtures. This suite does not confirm live provider availability or email delivery.

