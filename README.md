# Noctis Life OS

A premium, mobile-first productivity RPG featuring recurring tasks, timers, workouts, XP rewards, and yearly activity tracking.

## Architecture

- **Frontend:** React + Vite
- **Hosting:** Vercel
- **Authentication:** Firebase Authentication
- **Database:** Cloud Firestore
- **Push notifications:** Firebase Cloud Messaging (FCM)
- **Scheduled reminders:** Firebase Cloud Functions

## Run Locally

```bash
npm install
npm run dev
```

Without Firebase configuration, the app opens in local preview mode.

## Firebase Setup

1. Create a Firebase project.
2. Register a Firebase Web App.
3. Enable Email/Password Authentication.
4. Create a Cloud Firestore database.
5. Generate a Web Push certificate if you want push notifications.

### Environment Variables

Copy `.env.example` to `.env.local` for local development.

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_VAPID_KEY=
```

The VAPID variable contains your public Web Push key. It is optional for the core application.

Firestore Security Rules must be supplied independently before using real accounts.

## Deploy to Vercel

### 1. Import the project

- Push the project to GitHub.
- Open Vercel.
- Import the GitHub repository.
- Select Vite as the framework.

### 2. Configure build settings

- **Build Command** `npm run build`
- **Output Directory** `dist`
- **Install Command** `npm install`

### 3. Add environment variables

In Vercel, open Project → Settings → Environment Variables.

Add all Firebase variables listed above using your Firebase Web App configuration.

Never add private service account credentials to `VITE_` variables.

### 4. Deploy

Click Deploy. Redeploy whenever environment variables change.

## Background Notifications

Firebase Cloud Messaging requires the public VAPID key:

```env
VITE_FIREBASE_VAPID_KEY=YOUR_PUBLIC_VAPID_KEY
```

The scheduled reminder function lives in `functions/`.

Deploy it separately using the Firebase CLI:

```bash
npm install --prefix functions
firebase login
firebase use YOUR_FIREBASE_PROJECT_ID
firebase deploy --only functions
```

Vercel hosts the website. Firebase Cloud Functions runs scheduled reminders.

Scheduled functions may incur cloud charges.

## Features

- Today dashboard
- Daily, weekly, and monthly tasks
- Activity timers and proportional XP
- Workout routines and set tracking
- XP levels and transaction history
- Custom reward shop
- Yearly activity heatmap
- Progress analytics
- Activity reminders
- Offline application support
- Firebase synchronization across devices

## Verification

```bash
npm test
npm run test:browser
npm run test:offline
npm run build
```

## Notes

- Firebase stores signed-in users' persistent application data.
- Local preview data remains separate from Firebase accounts.
- Offline application caching is available in production builds.
- Background push requires browser support, notification permission, and the deployed reminder function.