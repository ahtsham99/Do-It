This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint, typecheck, `npm test` and `npm run i18n:check` before declaring any task done. New user-facing strings go through `t()` and need an entry in every file in `src/lib/i18n/locales/`.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link` and `router` from `expo-router`. Read what a link asked for with `useLinkParams` (`src/hooks/useLinkParams.ts`), not `useLocalSearchParams`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## This project

- Routes in `src/app`, domain code in `src/features/*`, state in `src/store` (write only via `src/store/actions`).
- Persist only through `src/lib/storage` (StorageDriver) so sync can be added later.
- Never lose saved progress: a slice that fails to load is never written over (see `blocked` in `src/store/store.ts`), failed saves are retried, and restore points (`src/store/snapshots.ts`) are taken daily, before a schema change and before a restore. Bump `SCHEMA_VERSION` and add a step to `migrate()` for any shape change; only `resetAll()` removes data.
- Check anything that comes from outside the app on its way in. Saved data, backups and other tabs: field by field in `src/store/safeData.ts` (a new field needs a line there). Links: `useLinkParams`, then `isDayKey`/`isTimeKey`. A colour, icon, tone or category used to look something up: `own()` from `src/lib/own.ts`.
- Platform splits use `.web.ts(x)` files (see `src/lib/notifications`, `src/components/pickers`).
- `useStore` selectors must return stable references; derive lists with `useMemo`.
- Web is a single-page PWA export: `public/index.html` is the HTML template; `npm run build:web` → `dist/`. It may only run and load its own files (Content-Security-Policy in `vercel.json` and `netlify.toml`), so no scripts written in the page and nothing from other sites.

## Shipping (EAS Workflows + EAS Update)

- Every merge to `main` runs `.eas/workflows/deploy-ios.yml` on EAS. It fingerprints the native project: if a finished iOS production build has the same fingerprint, the merge goes out as an over-the-air update on the `production` channel; if not (native change), it builds iOS and sends it to TestFlight. Don't start a manual production build for a merge; the workflow already does.
- `runtimeVersion` uses the `fingerprint` policy, so an update only reaches builds whose native code matches. Anything that changes native code (new native package, native fields in `app.json`, `patches/`, SDK upgrade) needs a new build, which the workflow makes by itself.
- Updates download in the background and apply on the next cold start of the app.
