# Plans and itinerary map implementation plan

**Goal:** Deliver the approved My Plans → trip details → interactive map flow.
**Architecture:** Preserve existing profile persistence and voice-edit review. Resolve structured stops against a public coordinate catalog, retain unresolved activities, and share a transient plan-map session through a provider. Platform-specific map renderers use the same stop IDs, day colors and selection.
**Stack:** Expo 58, Expo Router, React Native, react-native-maps on phones and Leaflet on web.
**Spec:** Approved design in this conversation (six numbered sections).

## Constraints
- Keep existing untracked project work in the current checkout.
- Do not start a dev server; the user runs it themselves.
- No guessed pins, driving times, live prices or booking availability.
- Existing saved plans must remain readable. Match coordinates by catalog identity and activity text; invalidate stale matches after edits.
- Preserve voice review, keep/undo, sharing, save errors and one-day-trip behavior.
- Skip documentation research as requested; inspect SDK-compatible installed interfaces.

## Checkpoints
- [ ] Data: write failing tests for coordinate exposure, unique matching, stale-stop invalidation, old plans, budget presentation and filtering. Add optional structured stops without changing activity text.
- [ ] Maps: install the Expo-compatible native map module. Add a Router map screen, session provider, native/web map renderers, day filters, synchronized marker/cards, fit-all and external directions. Show offline/load and unresolved-location states.
- [ ] Details: improve overview and trip highlights, make itinerary available before budget detail, add day selection and numbered stop cards with duration/entry estimates only when known. Save hydrated stops and preserve edit proposals.
- [ ] My Plans: improve card hierarchy, search/sort/filter, map shortcut, create button, loading/error/empty states and a deletion overflow menu.
- [ ] Verification: frontend typecheck/lint/unit tests, backend build/tests, web export, browser flow checks (including narrow screens and map failure). Inspect screenshots before completion.

## Validation commands
Frontend: `npx tsc --noEmit`, `npx expo lint`, `npm test`, `npx expo export --platform web --output-dir .home-preview-export`.
Backend: `npm run build`, `npm test`.
Preview: run existing home and voice scripts and the new plans browser script with synthetic profile/place data; never write to real accounts.
