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

1. Put your real support email in `src/lib/appInfo.ts` and
   `public/privacy.html` (search for `YOUR-EMAIL`).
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
| Name | `Do It: Habits & Reminders` (must be unique on the store; "Do It" alone is probably taken) |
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

## 5. Fill in the listing

**App Information**
- Category: Productivity (secondary: Lifestyle)
- Content rights: no third-party content
- Age rating: answer "No" to everything → 4+

**App Privacy**
- Privacy policy URL: `https://<your-site>/privacy`
- Data collection: **"No, we do not collect data from this app"**.
  This matches the code: no accounts, servers, analytics or tracking.

**Pricing and Availability**: Free, all countries (or pick some).

**Version 1.0 page**
- Screenshots: iPhone 6.9" (1320 × 2868), 3 to 10 of them. The app is
  iPhone-only, so no iPad screenshots are needed. Easiest: take them on a
  big iPhone from the TestFlight build.
- Promotional text (170 max): *Small habits, gentle reminders and a focus
  timer for the days you'd rather put it off.*
- Description:
  > Do It is a calm planner for people who forget things and put them off,
  > and want to do better.
  >
  > • Small daily habits with streaks that forgive a missed day
  > • Reminders you can snooze instead of ignore
  > • A focus timer for when starting is the hard part
  > • Goals broken into small steps
  > • Countdowns to the days that matter
  > • Notes for lists, ideas and things to keep
  > • Themes, colours and fonts to make it yours, light and dark
  >
  > Everything stays on your phone. No account, no ads, no tracking.
  > Back up to a file whenever you like.
- Keywords (100 max): `habit,tracker,reminder,todo,planner,focus,timer,routine,adhd,procrastination,goals,streak`
- Support URL: your site's address (or a page with your email)
- Copyright: `2026 <your name>`
- Build: pick the one you uploaded

**App Review Information**
- Sign-in required: No
- Notes: *No account needed. All data is stored on the device. Reminders
  use local notifications only.*

Then **Add for Review → Submit**. First reviews usually take 1–3 days.

## Later updates

Bump `"version"` in `app.json` for a new store version (e.g. 1.0.1), then
`npm run build:ios` and `npm run submit:ios` again. Build numbers go up
automatically.
