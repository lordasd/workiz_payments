# Workiz Payments

Home assignment: a React Native app a field technician uses to collect payments (card or check), backed by a NestJS server that stores payments in Redis. The brief is "Home Assignment – Mobile Full Stack Engineer_ Workiz Payments (final).pdf" in the parent Downloads folder.

## Layout
Two independent npm projects. There is no shared package and no workspace, so run commands inside each folder.
- `api/`: NestJS 12 (TypeScript, ESM: relative imports end in `.js`), ioredis, Zod, Vitest. Deployed to Railway (Root Directory `/api`, managed Redis via `REDIS_URL`).
- `app/`: Expo SDK 58, Expo Router (routes in `src/app/`, other code in `src/`), TypeScript. Shipped as an Android APK via EAS (`eas build -p android --profile preview`, Expo account `lordiasd`). The server URL comes from `EXPO_PUBLIC_API_URL` at build time.

## Commands
- api: `npm run start:dev`, `npm run build`, `npm test` (unit), `npm run test:e2e` (supertest; Redis is `ioredis-mock` in tests)
- app: `npx expo start`, `npx tsc --noEmit`, `npx expo-doctor`

## Rules for working here
- Minimal code. Don't add a library for something a few lines can do. Ask before adding anything heavy (native modules, big dependencies, new infrastructure).
- Check current library docs with Context7 before writing library code; versions here are newer than training data.
- Validation rules exist in both `api` and `app`. Change them in both places and keep each side's tests passing.
- App text the user sees goes in `app/src/copy.ts`, never inline in screens (ready for more languages).
- App screens must work with large phone font sizes: use the `Text` from `app/src/ui.tsx` (font scale capped at 1.5x), no fixed line heights, forms inside a ScrollView, labels that can shrink.
- Never store or log a full card number or CVV. Store only brand, last 4 and expiry; mask check account numbers to the last 4.
- Git: one branch and PR per feature into `main`; the user reviews and merges on GitHub. Never push to `main` directly.
- Keep a running list of possible improvements to report at the end, instead of building extras.
