# Shipping Do It to the App Store

The app is built with Expo, so you don't need a Mac or Xcode. EAS (Expo's
cloud service) builds, signs and uploads the iOS app for you. Everything
in `app.json` is already set: bundle ID `app.doit.planner`, version 1.0.0,
build numbers that count up on their own, icon, splash screen, privacy
manifest, and "no special encryption" so you skip the export questions.

## 1. Accounts (once)

1. **Apple Developer Program**: enrol at developer.apple.com/programs
   ($99 a year). Approval can take a day or two.
2. **Expo account**: sign up free at expo.dev.

## 2. Before the first build

1. Support email is set in `src/lib/appInfo.ts` and `public/privacy.html`.
2. Deploy the web version (see the README) so `https://<your-site>/privacy`
   is live. App Store Connect needs that link.
3. In a terminal, in this folder:
   ```bash
   npm install
   npx eas-cli@latest login
   npx eas-cli@latest init        # links the project, adds its id to app.json
   ```
   Commit the change `init` makes to `app.json`.

## 3. Create the app in App Store Connect

appstoreconnect.apple.com → **Apps → + → New App**

| Field | Value |
| --- | --- |
| Platform | iOS |
| Name | `Do It: Daily Planner & Habits` (29 of Apple's 30 characters; must be unique on the store, and "Do It" alone is probably taken). Under the app icon on the phone it still shows just "Do It". |
| Primary language | English (U.K.) or (U.S.) |
| Bundle ID | `app.doit.planner` (if it isn't in the list, the first build registers it, or add it under Certificates, IDs & Profiles → Identifiers). The widget has its own ID, `app.doit.planner.widgets`, which the build sets up for you. |
| SKU | `doit-ios` (anything, only you see it) |

## 4. Build and upload

```bash
npm run build:ios     # cloud build, ~15–25 min. Sign in with your Apple ID
                      # when asked and let EAS create the certificates.
npm run submit:ios    # uploads that build to App Store Connect
```

The build shows up under **TestFlight** after Apple processes it
(10–30 min). Add yourself as an internal tester to install it on your
iPhone with the TestFlight app. Test reminders and notifications there:
they only work in a real build.

### What to check in the TestFlight build

TestFlight internal testing is private: no App Review and no public
listing. The support email and website can wait until you go public.

**Notifications**
- Onboarding asks for permission. Say Allow.
- Add a plan for 2–3 minutes from now with "At time" reminder. Lock the
  phone: the notification should arrive. Tap it: the app opens on that plan.
- Do it again with the app fully closed (swipe it away first). The tap
  should still open that plan.
- Start a short focus session, leave the app: "Focus session complete"
  arrives when it ends.
- Leave that plan unticked and go to the Home Screen: the app's icon has a
  red 1. Tick the plan and the number goes. (Settings → Notifications → Do It
  → Badges has to be on.)
- Settings → Notifications off, then on: nothing arrives while off.
- Change the language, then tap a notification: it should still open the
  right screen.
- Known limit: nudges are planned a week ahead each time you open the app,
  so they stop if the app isn't opened for over a week.

**Home-screen widget**
- Long-press the home screen → + → search "Do It" → add **Today** (small
  or medium).
- It shows the date, what's left today (untimed plans first, like the
  Today tab), and your streak from 2 days.
- Tick a plan in the app, go home: the widget updates.
- After midnight it switches to the new day on its own.
- Tapping it opens the app.

**App icon**
- Hold the app's icon on the Home Screen: New plan, New habit, New note and
  Start timer (with your usual focus length under it). They come after setup,
  not before.
- Tap each one, with the app open and fully closed. The first three open with
  the keyboard up; Start timer starts right away, full screen.
- iPhone shows four at most. "Send Beta Feedback" is TestFlight's own and
  isn't there in the App Store version.

## 5. Fill in the listing

**App Information**
- Name: `Do It: Daily Planner & Habits`
- Subtitle (30 max): `Beat procrastination daily` (26). Other option:
  `Reminders, focus & to-do list` (29). Words in the name and subtitle
  already count for search, so don't repeat them in the keywords.
- Category: Productivity (secondary: Lifestyle)
- Content rights: no third-party content
- Age rating: answer "No" to everything → 4+

**App Privacy**
- Privacy policy URL: `https://<your-site>/privacy`
- Data collection: **"Yes, we collect data from this app"**. Nothing people
  add to the app is collected, but looking for updates (`expo-updates`) sends
  Expo a random number for the install and, after a failed start, the error.
  Pick these two, as [Expo's own page](https://docs.expo.dev/eas-update/store-privacy-declarations/) says:
  - Identifiers → Device ID, for App Functionality and Analytics
  - Diagnostics → Crash Data, for App Functionality
  - For both: not linked to the user's identity, not used for tracking

**Pricing and Availability**: Free, all countries (or pick some).

**Version 1.0 page**
- Screenshots: iPhone 6.9" (1320 × 2868), 3 to 10 of them. The app is
  iPhone-only, so no iPad screenshots are needed. Easiest: take them on a
  big iPhone from the TestFlight build.
- Promotional text (170 max): *Plan your day, keep your word to yourself,
  and stop putting things off. Reminders that nudge, a focus timer and
  habits that stick.*
- Description:
  > Do It is a daily planner for people who put things off, and want to
  > become more disciplined. Things you delay get forgotten, so Do It
  > helps you plan the day and then actually do it.
  >
  > • Plan your day: tasks with times, lengths and repeats, laid out on Today
  > • Reminders that keep nudging until it's done, not one you swipe away
  > • A focus timer and stopwatch for when starting is the hard part
  > • Small daily habits with streaks that forgive a missed day
  > • Goals broken into small steps, in folders
  > • Countdowns to the days that matter, and quick notes for ideas
  > • Home-screen widgets and a Today card on the Lock Screen
  > • Themes, colours and fonts to make it yours, light and dark
  >
  > Everything stays on your phone or in your own iCloud. No account, no
  > ads, no tracking. Back up to a file whenever you like.
- Keywords (100 max): `to-do,todo,schedule,routine,reminder,focus,timer,tracker,adhd,goals,streak,tasks,organizer,agenda`
  (97). "Daily", "planner", "habits" and "procrastination" are left out
  because the name and subtitle already cover them.
- Support URL: your site's address (or a page with your email)
- Copyright: `2026 <your name>`
- Build: pick the one you uploaded

**App Review Information**
- Sign-in required: No
- Notes: *No account needed. All data stays on the device or in the user's
  own iCloud. Reminders are local notifications. Widgets and the Lock Screen
  focus timer work after adding them from the Home Screen or starting a
  focus session.*

Then **Add for Review → Submit**. First reviews usually take 1–3 days.

## Renaming the app in App Store Connect

1. appstoreconnect.apple.com → **Apps** → the app (it shows as "Do It (3a21fa)" for now).
2. In the left menu, under **General**, open **App Information**.
3. At the top, set **Name** to `Do It: Daily Planner & Habits` and
   **Subtitle** to the one above. Press **Save** (top right).
4. If Apple says the name is in use, try `Do It – Daily Planner & Habits`
   or `Do It: Daily Planner, Habits`.

The name can only be edited while a version is waiting to be submitted
(it is now, before the first public release). After launch, a new name
goes live with the next version you submit.

## Later updates

Bump `"version"` in `app.json` for a new store version (e.g. 1.0.1), then
`npm run build:ios` and `npm run submit:ios` again. Build numbers go up
automatically.
