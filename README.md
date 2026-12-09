# MidnimoWllApp

**MidnimoWllApp** is a responsive, Somali-first global communication platform built with React, TypeScript, Vite, Tailwind CSS, Express, Firebase, and LiveKit. Somali (`so`) is the default interface language with full English (`en`) and dark/light theme support.

## Features

- **Real-Time Private Messaging**: 1-to-1 chats with replies, edits, soft deletes, typing indicators, delivery/read receipts, pinned/archived threads, media/document uploads, and voice notes.
- **Social Network**: User discovery by name or `@username`, friend requests, blocking, privacy controls, and real-time notifications.
- **Groups, Channels & Meetings**: Group chats, broadcast channels, and host-moderated meetings with waiting rooms and participant controls.
- **HD Audio & Video Calls**: LiveKit-backed 1-to-1 calls and group meetings with microphone, camera, speaker, and screen-sharing controls.
- **Account Security & Moderation**: Email verification, optional phone OTP linking, Super Admin dashboard, audit logs, and an optional server-side Gemini AI moderation assistant for public/reported content.

## Prerequisites

- **Node.js** `20+` (or `22+`)
- **npm** (or **Bun**)
- A **Firebase** project with Authentication, Firestore, and Storage configured
- Optional: **LiveKit Cloud** (or self-hosted LiveKit) credentials for audio/video rooms
- Optional: **Gemini API key** for the server-side AI Security Assistant

## Installation

1. Clone the repository and install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file from `.env.example`:

   ```bash
   cp .env.example .env
   ```

3. Configure your server-side secrets in `.env` (never commit `.env` to GitHub):

   | Variable | Required | Purpose |
   | --- | --- | --- |
   | `GEMINI_API_KEY` | Optional | Server-side key for `/api/security/analyze` moderation scans |
   | `APP_URL` | Optional | Public URL where the app is hosted |
   | `LIVEKIT_URL` | Optional | LiveKit WebSocket URL (`wss://...`) for calls and meetings |
   | `LIVEKIT_API_KEY` | Optional | Server-side LiveKit API key for minting room tokens |
   | `LIVEKIT_API_SECRET` | Optional | Server-side LiveKit API secret (kept strictly on the server) |

## Firebase Configuration

Client Firebase Web configuration lives in `firebase-applet-config.json` (public client identifiers such as `projectId`, `appId`, `authDomain`, `firestoreDatabaseId`, `storageBucket`, and web `apiKey`). Do **not** add Firebase Admin SDK service-account private keys to the repository.

Before running Email/Password and Phone authentication in production or preview:

1. Open **Firebase Console → Authentication → Sign-in method** and enable:
   - **Google**
   - **Email/Password**
   - Optional: **Phone** (for SMS OTP linking in Profile)
2. Add your hosting/preview hostnames under **Firebase Console → Authentication → Settings → Authorized domains**.
3. Deploy the Firestore security rules defined in `firestore.rules` (for example via `firebase deploy --only firestore:rules`).

## Available Scripts

- **Start development server** (Express backend + Vite middleware on port `3000`):

  ```bash
  npm run dev
  ```

- **Type-check / lint**:

  ```bash
  npm run lint
  ```

- **Lint Firestore security rules**:

  ```bash
  npx eslint firestore.rules
  ```

- **Build production frontend bundle**:

  ```bash
  npm run build
  ```

- **Run production server** (serves `dist/` and `/api/*` on port `3000`):

  ```bash
  NODE_ENV=production npm start
  ```

## Security Architecture

- **No Server Secrets in Client Code**: `GEMINI_API_KEY`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are read strictly on the Node/Express server via `process.env`.
- **Token & Authorization Checks**: Protected `/api/*` endpoints verify Firebase RS256 ID tokens against Google's public x509 certificates (`server/firebaseAuthVerify.ts`) and check Firestore room/participant ownership before minting scoped LiveKit room tokens.
- **Database Security Rules**: `firestore.rules` enforces default-deny access, PII isolation (`/users/{uid}/private/info`), privacy/block checks, and strict schema validation.
- **Repository Hygiene**: `.gitignore` excludes `.env*` (preserving `.env.example`), private keys (`*.pem`, `*.key`, `*.p12`, `*.pfx`), service-account JSON files, and build outputs.
