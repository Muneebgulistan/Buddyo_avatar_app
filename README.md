# Routine Avatar

A calm, minimalist habit and wellness app built with Expo and React Native. Track four daily habits—Sleep, Movement, Study / Work, and Water—and care for a simple SVG companion whose state reflects your routine without calories, weight tracking, or guilt.

---

## 1. Project Overview

Routine Avatar is designed around consistency rather than perfection. Each day you check in across four core habits (up to 2 points each, 8 points maximum), see your companion's current state (`energized`, `steady`, `tired`, or `recovering`), and view your weekly consistency from Monday to Sunday. Rest is treated as an active part of progress: you receive one weekly rest day that preserves your streak and avoids pulling down your average score.

---

## 2. Features

- **Four daily habits:** Sleep, Movement, Study / Work, and Water with quick tier pills and custom numeric inputs.
- **Deterministic scoring & validation:** 0–2 points per habit (8 points max), strict empty/negative/upper-bound validation, and percentage-based avatar states (`>= 70%` energized, `40%–69%` steady, `< 40%` tired, `recovering` on rest days).
- **Weekly rest day (Monday–Sunday):** One rest day per calendar week that sets the avatar to `recovering`, preserves consecutive-day streaks, and excludes unlogged scores from weekly averages.
- **Original SVG companion:** Four distinct, balanced visual states (`energized`, `steady`, `tired`, `recovering`) rendered cleanly with `react-native-svg` and no body-shape distortion.
- **Weekly summary & honest highlights:** Real local statistics for check-in days, average score, current and longest streaks, per-habit consistency bars, and data-backed wins when 3+ days are logged.
- **Local notifications:** Optional single daily check-in reminder (default 8:00 PM) and a non-repetitive gentle welcome-back notification after two consecutive missed calendar days via `expo-notifications`.
- **On-device persistence:** All profile data, entries, rest days, and reminder preferences are stored locally with `@react-native-async-storage/async-storage`.

---

## 3. Screens

| Route | Purpose |
| --- | --- |
| `/` (`app/index.tsx`) | Startup resolver that checks onboarding status and routes cleanly to Onboarding or Home |
| `/onboarding` (`app/onboarding.tsx`) | Introduces the four habits and rest-day philosophy, collects nickname, focus goal, optional age range, and initial reminder preferences |
| `/home` (`app/home.tsx`) | Daily dashboard with greeting, weekly progress bar, live SVG avatar and score, four habit cards, daily goal quote, and Rest Day action |
| `/rest` (`app/rest.tsx`) | Modal presentation explaining the weekly rest-day rule and confirming recovery for the current week |
| `/summary` (`app/summary.tsx`) | Weekly overview, streaks, data-backed highlights, habit breakdown bars, and rest-day availability |
| `/settings` (`app/settings.tsx`) | Daily reminder toggle and time controls, permission status, rest-day policy explanation, and confirmed data reset |

---

## 4. Tech Stack

- **Framework:** Expo SDK 52 (`expo` ~52.0.49), React Native `0.76.9`, React `18.3.1`
- **Navigation:** Expo Router v4 (`expo-router` ~4.0.22)
- **Language:** TypeScript (strict mode)
- **Storage:** `@react-native-async-storage/async-storage`
- **Graphics:** `react-native-svg`
- **Notifications:** `expo-notifications`
- **Testing:** Jest + `ts-jest`

---

## 5. Installation

1. Clone the repository and move into the project directory:
   ```bash
   git clone <your-repo-url>
   cd Avatar-app
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

---

## 6. Running Locally

Start the Expo development server:

```bash
npx expo start
```

Or launch directly on a target platform:

```bash
npm run android
npm run ios
npm run web
```

> Note: Local scheduled notifications require running on iOS or Android (Expo Go / development build). Web degrades gracefully without scheduling native notifications.

---

## 7. Testing

Run the Jest unit test suites:

```bash
npm test
```

Run TypeScript type checking:

```bash
npx tsc --noEmit
```

Verify Expo SDK dependency alignment:

```bash
npx expo install --check
```

Unit tests cover:
- `__tests__/scoring.test.ts` — habit point thresholds, percentage boundaries (`0%`, `39%`, `40%`, `69%`, `70%`, `100%`), and rest-day overrides
- `__tests__/validation.test.ts` — missing, non-numeric, negative, upper-bound, and daily-entry integrity validation
- `__tests__/dates.test.ts` — local calendar arithmetic, Monday–Sunday weeks, month/year/leap-day transitions, and time formatting
- `__tests__/storage.test.ts` — mocked `AsyncStorage` persistence, duplicate prevention, weekly rest-day boundaries, and corrupted JSON recovery
- `__tests__/weekly.test.ts` — streak continuity, rest-day average exclusion, habit consistency, reflections, and highlights
- `__tests__/notifications.test.ts` — mocked `expo-notifications` scheduling, deduplication, permissions, missed-day detection, and welcome-back guards

---

## 8. Folder Structure

```text
Avatar-app/
├── app/
│   ├── _layout.tsx          # Root Stack navigator, safe area, notification foreground & AppState sync
│   ├── index.tsx            # Startup route resolver
│   ├── onboarding.tsx       # First-time user setup and reminder permission intro
│   ├── home.tsx             # Daily check-in dashboard and avatar display
│   ├── rest.tsx             # Modal screen for confirming the weekly rest day
│   ├── summary.tsx          # Weekly overview, streaks, and habit breakdown
│   └── settings.tsx         # Reminder settings, policy info, and app data reset
├── components/
│   ├── Avatar.tsx           # Minimalist 4-state SVG companion
│   ├── HabitCard.tsx        # Quick-tier pills + numeric input card per habit
│   ├── PrimaryButton.tsx    # Accessible button variants with loading/disabled states
│   ├── ProgressBar.tsx      # Reusable progress bar indicator
│   ├── ScreenContainer.tsx  # Safe-area, scroll, and keyboard-avoiding layout wrapper
│   └── SectionHeader.tsx    # Section title, subtitle, and optional action link
├── src/
│   ├── constants/
│   │   ├── quotes.ts        # Local goal-matched daily quotes
│   │   └── theme.ts         # Centralized palette, spacing, typography, and avatar metadata
│   ├── lib/
│   │   ├── dates.ts         # Local YYYY-MM-DD calendar and Monday–Sunday week helpers
│   │   ├── notifications.ts # Daily reminder and welcome-back local notification logic
│   │   ├── scoring.ts       # Core check-in scoring and validation logic
│   │   └── storage.ts       # Typed AsyncStorage persistence layer
│   ├── logic/
│   │   ├── scoring.ts       # Scoring module exports
│   │   └── weekly.ts        # Streak, weekly summary, reflection, and highlight calculations
│   └── types/
│       └── index.ts         # Shared TypeScript interfaces and types
├── __mocks__/
│   └── asyncStorageMock.ts  # In-memory AsyncStorage mock for Jest tests
├── __tests__/               # Jest unit test suites
├── app.json
├── jest.config.js
├── package.json
└── tsconfig.json
```

---

## 9. Future Plans

- Historical multi-week calendar view for browsing past routines
- Exportable local JSON backup and restore
- Home-screen widget preview for today's avatar state
- Custom notification sound and multi-language localization support
