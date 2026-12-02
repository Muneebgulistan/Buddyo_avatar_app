<div align="center">

# Routine Avatar

**A calm, minimalist habit and wellness companion built with Expo and React Native.**

Track four foundational daily habits — **Sleep**, **Movement**, **Study / Work**, and **Water** — and care for an SVG companion that reflects your day without calorie counts, weight tracking, or guilt.

![Expo SDK 52](https://img.shields.io/badge/Expo-SDK%2052-000020?style=flat-square&logo=expo&logoColor=white)
![React Native 0.76](https://img.shields.io/badge/React%20Native-0.76.9-61DAFB?style=flat-square&logo=react&logoColor=black)
![Expo Router v4](https://img.shields.io/badge/Expo%20Router-v4-1F2937?style=flat-square)
![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Jest 74 Tests](https://img.shields.io/badge/Jest-74%20Tests%20Passing-C21325?style=flat-square&logo=jest&logoColor=white)

[Overview](#overview--philosophy) · [Features](#features) · [Navigation](#screens--navigation-flow) · [Scoring](#scoring--avatar-states) · [Getting Started](#getting-started) · [Testing](#testing--quality-checks) · [Structure](#folder-structure)

</div>

---

## Overview & Philosophy

**Routine Avatar** (`routine-avatar`) is designed around consistency rather than perfection. Each day, you complete a quick check-in across four everyday habits (up to 2 points each, 8 points max). Your routine score dynamically shapes your companion's visual state while all data remains strictly on your device.

What this app intentionally **does not** do:
- No calorie counting
- No weight or BMI tracking
- No body-shape distortion or body-measurement logs
- No guilt-driven productivity streaks — every user gets **one weekly rest day** (Monday–Sunday) that protects their streak

---

## Features

- **Daily Four-Habit Check-In:** Log Sleep, Movement, Study / Work, and Water using quick tier buttons or exact numeric values with live point feedback.
- **Deterministic Scoring & Validation:** Strict bounds checking rejects missing, non-numeric, negative, or out-of-range inputs before saving.
- **Original Four-State SVG Companion:** Custom `react-native-svg` character (`energized`, `steady`, `tired`, `recovering`) with consistent body proportions and calm posture/color cues.
- **One Weekly Rest Day (Monday–Sunday):** Rest is treated as part of progress — taking a rest day sets the avatar to `recovering`, preserves streaks, and avoids lowering weekly score averages.
- **Honest Weekly Summary:** Tracks real check-in days, average score, current and all-time longest streaks, per-habit consistency bars, and data-backed highlights (shown once 3+ days are logged).
- **Goal-Matched Daily Notes:** Displays one local, non-judgmental quote per day aligned with the user's selected focus (`Build routine`, `Get fit`, or `Study better`).
- **Local-Only Notifications:** Supports a single configurable daily reminder (8:00 PM default) and a non-repetitive gentle welcome-back alert after 2 consecutive missed calendar days.
- **On-Device Persistence & Safe Reset:** Stores all data locally in `AsyncStorage` with corrupted-JSON recovery, duplicate check-in protection, and confirmed data reset in Settings.

---

## Screens & Navigation Flow

```mermaid
flowchart LR
    Start["/ (Startup Resolver)"] -->|First launch| Onboarding["/onboarding"]
    Start -->|Profile ready| Home["/home"]
    Onboarding -->|Get Started| Home
    Home -->|Modal| Rest["/rest (Rest Day)"]
    Home --> Summary["/summary (Weekly Summary)"]
    Home --> Settings["/settings (Preferences & Reset)"]
    Settings -->|Reset data| Onboarding
```

| Route | File | Role |
| --- | --- | --- |
| `/` | `app/index.tsx` | Reads persisted onboarding state and routes directly to `/home` or `/onboarding` without screen flicker |
| `/onboarding` | `app/onboarding.tsx` | Introduces the four habits and rest-day philosophy; collects nickname, goal, optional age range, and initial reminder preferences |
| `/home` | `app/home.tsx` | Main daily dashboard with greeting, weekly progress bar, live SVG avatar, score meter, four habit cards, daily quote, and Rest Day action |
| `/rest` | `app/rest.tsx` | Expo Router modal screen explaining the weekly rest-day allowance, confirming recovery, or showing next Monday's reset date |
| `/summary` | `app/summary.tsx` | Weekly overview (`Mon–Sun`), active & longest streaks, data-backed wins, habit breakdown progress bars, and rest-day status |
| `/settings` | `app/settings.tsx` | Daily reminder toggle and time picker (`-15m`/`+15m` and presets), permission status badge, rest-day policy, and confirmed app reset |

---

## Scoring & Avatar States

### Habit Scoring & Validation Rules

| Habit | 2 Points (Healthy) | 1 Point (Steady) | 0 Points | Validation Bounds |
| --- | --- | --- | --- | --- |
| **Sleep** | `>= 7` hrs | `6 – 6.99` hrs | `< 6` hrs | `0 – 24` hrs |
| **Movement** | `>= 30` min | `15 – 29` min | `< 15` min | `0 – 600` min |
| **Study / Work** | `>= 60` min | `20 – 59` min | `< 20` min | `0 – 960` min |
| **Water** | `>= 8` glasses | `4 – 7` glasses | `< 4` glasses | `0 – 30` glasses |

- **Daily Maximum:** `8` points (`2` per habit).
- **Percentage Formula:** `(totalScore / 8) * 100`.

### Avatar States

| State | Trigger Rule | Posture & Palette | Supportive Copy |
| --- | --- | --- | --- |
| `energized` | `>= 70%` (`6–8 pts`) | Upright posture, raised arms, bright sage | *"You're finding your rhythm."* |
| `steady` | `40% – 69%` (`4–5 pts`) | Relaxed posture, arms at sides, muted sage | *"Small steps are adding up."* |
| `tired` | `< 40%` (`0–3 pts`) | Gently tilted head, lowered arms, dusk slate | *"Today doesn't need to be perfect."* |
| `recovering` | Weekly rest day active | Calm steady posture, closed resting eyes, warm amber | *"Rest is part of your progress."* |

---

## Rest-Day & Streak Policy

All calendar math runs strictly in the user's **local timezone** using `YYYY-MM-DD` dates anchored at local noon to prevent UTC or daylight-saving drift:

- **Monday–Sunday Weeks:** Every week runs from Monday through Sunday, resetting rest-day availability automatically on the following Monday across month, year, and leap-day boundaries.
- **Streak Continuity:** Any calendar day with a saved check-in **or** a weekly rest day counts as 1 active day. If today has not been logged yet, an active streak through yesterday remains intact until the day ends.
- **Score Protection:** Rest days are excluded from weekly `averageScore`, `weeklyPercentage`, and `habitConsistency` denominators so taking a rest day never lowers your numbers.
- **Habit Preservation:** Logging habits on a day already marked as a rest day updates your habit totals while keeping `isRestDay: true` and `recovering` state.

---

## Local Notifications & Storage

### Local Notifications (`expo-notifications`)

- **Daily Check-In Reminder:** Uses Android channel `routine-reminders` and schedules a single repeating daily local alert at the user's chosen time (default `8:00 PM`):
  - **Title:** *"A moment for yourself"*
  - **Body:** *"How did today feel? Your routine check-in is ready whenever you are."*
- **Welcome-Back Alert:** Reconciled on app startup and foreground `AppState` `'active'` transitions:
  - **Title:** *"Good to see you again"*
  - **Body:** *"Whenever you're ready, there's a little space to check in."*
  - Triggers **at most once** per gap when 2 or more consecutive calendar days are missed, cancels stale schedules when you check back in, and respects disabled preferences or denied OS permissions.

### On-Device Persistence (`AsyncStorage`)

Data is stored locally across four versioned keys in [src/lib/storage.ts](src/lib/storage.ts):
- `@routine-avatar/profile/v1` — User nickname, goal, optional age range, onboarding status, timestamps
- `@routine-avatar/entries/v1` — Deduplicated daily entries sorted chronologically
- `@routine-avatar/rest-days/v1` — Recorded weekly rest-day dates
- `@routine-avatar/notifications/v1` — Reminder toggle, chosen time, permission status, scheduled IDs, and welcome-back tracking

---

## Tech Stack

| Layer | Technology | Version |
| --- | --- | --- |
| **Framework** | Expo SDK 52 | `~52.0.49` |
| **Runtime** | React Native / React | `0.76.9` / `18.3.1` |
| **Navigation** | Expo Router v4 | `~4.0.22` |
| **Language** | TypeScript (strict) | `^5.3.3` |
| **Storage** | `@react-native-async-storage/async-storage` | `1.23.1` |
| **Vector Graphics** | `react-native-svg` | `15.8.0` |
| **Notifications** | `expo-notifications` | `~0.29.14` |
| **Testing** | Jest + `ts-jest` | `^29.7.0` / `^29.2.5` |

---

## Getting Started

### Prerequisites

- Node.js `18+` (LTS recommended) and `npm`
- Expo Go app on iOS/Android, Android Emulator, or iOS Simulator (macOS)

### Installation

```bash
git clone https://github.com/Muneebgulistan/Buddyo_avatar_app.git
cd Buddyo_avatar_app
npm install
```

### Running Locally

Start the Expo development server:

```bash
npx expo start
```

Or target a specific platform directly:

| Command | Action |
| --- | --- |
| `npm run android` | Start Metro and launch on Android emulator/device |
| `npm run ios` | Start Metro and launch on iOS simulator/device |
| `npm run web` | Start Expo Web in the browser |

> **Note:** Local scheduled notifications (`expo-notifications`) run on iOS and Android devices/emulators. Web mode runs safely without native notification scheduling.

---

## Testing & Quality Checks

Run the full Jest test suite:

```bash
npm test
```

Run static TypeScript checks and Expo SDK dependency verification:

```bash
npx tsc --noEmit
npx expo install --check
```

### Test Coverage (6 Suites · 74 Tests)

| Suite | File | What It Verifies |
| --- | --- | --- |
| **Scoring** | `__tests__/scoring.test.ts` | Habit point boundaries, percentage thresholds (`0%`, `39%`, `40%`, `69%`, `70%`, `100%`), and rest-day state overrides |
| **Validation** | `__tests__/validation.test.ts` | Missing payloads, empty/whitespace strings, invalid types, negatives, max limits (`24`/`600`/`960`/`30`), and entry integrity |
| **Dates** | `__tests__/dates.test.ts` | Local `YYYY-MM-DD` parsing, Monday–Sunday boundaries, month/year transitions, leap-year Feb 29, and reminder formatting |
| **Storage** | `__tests__/storage.test.ts` | Mocked `AsyncStorage` CRUD, duplicate check-in rejection, rest-day resets, corrupted JSON handling, and write failure rollback |
| **Weekly Logic** | `__tests__/weekly.test.ts` | Zero-entry weeks, active/longest streaks, rest-day average exclusion, habit consistency, reflections, and highlights |
| **Notifications** | `__tests__/notifications.test.ts` | Mocked `expo-notifications` scheduling, Android channels, deduplication, denied permissions, and welcome-back gap limits |

---

## Folder Structure

```text
Buddyo_avatar_app/
├── app/
│   ├── _layout.tsx            # Root Stack navigator, safe area, notification & AppState sync
│   ├── index.tsx              # Startup resolver (/onboarding vs /home)
│   ├── onboarding.tsx         # First-time setup and notification intro
│   ├── home.tsx               # Daily check-in dashboard, avatar, quotes, and actions
│   ├── rest.tsx               # Modal screen for weekly rest-day confirmation
│   ├── summary.tsx            # Weekly stats, streaks, highlights, and habit breakdown
│   └── settings.tsx           # Reminder preferences, policy info, and data reset
├── components/
│   ├── Avatar.tsx             # Minimalist 4-state SVG companion
│   ├── HabitCard.tsx          # Quick-tier pills + numeric input per habit
│   ├── PrimaryButton.tsx      # Accessible button component with variants and loading state
│   ├── ProgressBar.tsx        # Reusable accessible progress indicator
│   ├── ScreenContainer.tsx    # Safe-area, scroll, and keyboard-avoiding container
│   └── SectionHeader.tsx      # Section heading with optional subtitle and action
├── src/
│   ├── constants/
│   │   ├── quotes.ts          # Goal-matched local daily quotes
│   │   └── theme.ts           # Design tokens (colors, spacing, typography, avatar metadata)
│   ├── lib/
│   │   ├── dates.ts           # Local calendar and Monday–Sunday week utilities
│   │   ├── notifications.ts   # Daily reminder and welcome-back local notification service
│   │   ├── scoring.ts         # Check-in scoring and input/entry validation
│   │   └── storage.ts         # Typed AsyncStorage persistence and error types
│   ├── logic/
│   │   ├── scoring.ts         # Scoring module exports
│   │   └── weekly.ts          # Streak, weekly summary, reflection, and highlight logic
│   └── types/
│       └── index.ts           # Shared TypeScript interfaces
├── __mocks__/
│   └── asyncStorageMock.ts    # In-memory AsyncStorage mock for Jest
├── __tests__/                 # Unit test suites (scoring, validation, dates, storage, weekly, notifications)
├── app.json                   # Expo app and Expo Router configuration
├── jest.config.js             # Jest + ts-jest configuration
├── package.json               # Dependencies and npm scripts
└── tsconfig.json              # Strict TypeScript config extending expo/tsconfig.base
```

---

## Roadmap

- Multi-week calendar view for reviewing historical routines
- Exportable local JSON backup and restore
- Home-screen widget preview for today's avatar state
- Localization and custom notification schedule presets
