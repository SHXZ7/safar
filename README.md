# safar

A voice-first trip planner for Kerala. Say or type the trip you have in mind, and Safar builds a day-by-day plan with a map.

Built with Expo (React Native), a Fastify + TypeScript backend, and open place data.

## Screenshots

<table>
  <tr>
    <td><img src="photos/01-welcome.jpg" width="200" alt="Welcome screen"></td>
    <td><img src="photos/02-sign-in.jpg" width="200" alt="Sign-in sheet"></td>
    <td><img src="photos/03-travel-style.jpg" width="200" alt="Travel style setup"></td>
    <td><img src="photos/04-home.jpg" width="200" alt="Home"></td>
  </tr>
  <tr>
    <td><img src="photos/05-filters.jpg" width="200" alt="Filters"></td>
    <td><img src="photos/06-search.jpg" width="200" alt="Search"></td>
    <td><img src="photos/07-place.jpg" width="200" alt="Place page"></td>
    <td><img src="photos/08-planner.jpg" width="200" alt="Trip planner"></td>
  </tr>
  <tr>
    <td><img src="photos/09-trip-plan.jpg" width="200" alt="Trip plan"></td>
    <td><img src="photos/10-map.jpg" width="200" alt="Plan on the map"></td>
    <td><img src="photos/11-saved-plans.jpg" width="200" alt="Saved plans"></td>
    <td><img src="photos/12-guides.jpg" width="200" alt="Guides and drivers"></td>
  </tr>
  <tr>
    <td><img src="photos/13-chat.jpg" width="200" alt="Chat"></td>
    <td><img src="photos/14-profile.jpg" width="200" alt="Profile"></td>
  </tr>
</table>

The screenshots come from the web build at iPhone size, inside a drawn phone frame.

## Features

- Plan a trip by voice or text, with follow-up questions for missing details
- Edit a saved plan by voice and review the changes before keeping them
- See the stops of each day on a map
- Browse about 1,900 Kerala places with search, filters and pages
- Email sign-up and sign-in, with a profile for travel preferences and saved trips

## Project layout

| Folder | What it holds |
|---|---|
| [`frontend/`](frontend) | Expo app (Expo SDK 58, Expo Router) for iOS, Android and web |
| [`backend/`](backend) | Fastify API: planner, voice transcription, places, sign-in and profiles |
| [`data/`](data) | Kerala place catalog and the scripts that build it |
| [`docs/`](docs) | Plans, design mockups and the sign-up email template |

## Getting started

You need Node.js 22, and keys for [Groq](https://console.groq.com) (planner), [Sarvam AI](https://www.sarvam.ai) (voice) and [Supabase](https://supabase.com) (accounts).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env    # then fill in the keys
npm run dev             # http://localhost:3000
```

For the database and email sign-in, follow [`backend/AUTH_SETUP.md`](backend/AUTH_SETUP.md).

### 2. App

```bash
cd frontend
npm install
npx expo start
```

Scan the QR code with Expo Go. The app looks for the backend on the same computer that runs Expo. To point it somewhere else, create `frontend/.env`:

```bash
EXPO_PUBLIC_API_URL=http://YOUR-COMPUTER-IP:3000
```

Never put secret keys in `EXPO_PUBLIC_` variables; they are bundled into the app.

## Tests

| Where | Commands |
|---|---|
| `frontend/` | `npm test`, `npx tsc --noEmit`, `npx expo lint` |
| `backend/` | `npm test`, `npx tsc --noEmit` |
| project root | `npm install`, `npm test` (place data) |

## Current limits

- Phone sign-in is a demo: no SMS is sent and nothing is saved. Use email for an account.
- Guides, drivers and chat use sample data, and booking requests are not delivered.
- Few places have an entry fee or opening hours on record. Plans do not include real road distances, live transport or stay prices.
- The planner and voice routes have no sign-in or request limit, so run the backend only on a network you trust.

## Data and credits

- Places: © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/). The catalog is derived from it.
- Wikidata: CC0.
- Descriptions: Wikipedia, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Photos, including those visible in the screenshots: Wikimedia Commons contributors. Each photo has its own credit and licence, stored with the catalog.
- Map tiles in the web build: © OpenStreetMap contributors.

More detail in [`data/README.md`](data/README.md).
