# Workiz Payments

A mobile app a field technician uses to collect a payment on the job (card or check), backed by an API that stores payments in Redis.

- **Android APK:** [download from EAS](https://expo.dev/accounts/lordiasd/projects/workiz-payments/builds/b971b1cb-767f-4c62-9d38-3cfd719be302) (open the link on the phone, or scan its QR code)
- **Live API:** https://workizpayments-production.up.railway.app (`/health` answers without login)
- **Demo login:** `tech@workiz.com` / `Workiz123!`

| Folder | What                                               | Stack                                |
| ------ | -------------------------------------------------- | ------------------------------------ |
| `app/` | React Native app                                   | Expo SDK 58, Expo Router, TypeScript |
| `api/` | REST API, deployed on Railway with a managed Redis | NestJS 12, ioredis, Zod, Vitest      |

Each folder is an independent npm project: run commands inside it.

## Features

- **Login** with a session that survives app restarts (token in the phone's secure storage, session in Redis for 7 days). A "Use demo account" link fills in the demo credentials.
- **Home:** collected today and this week, a 7-day chart, and the latest payments.
- **Add payment**
  - **Card:** scan with the camera or type it in. Brand is detected from the number; the Luhn check, expiry and CVV are validated.
  - **Check:** scan only. The routing number checksum is validated.
  - A result screen: approved, declined or pending.
- **Reports:** all payments by default, filterable by date (presets or a custom range in a calendar), method and status, with totals per status and the matching payments.
- **Validation on both sides** with the same rules (`app/src/validation.ts`, `api/src/validation.ts`), each with its own tests.
- Works with large phone font sizes (text grows up to 1.5x, forms scroll, chips wrap).

### Camera and OCR

The camera is real (`expo-camera`). Reading the photo is mocked behind an interface (`app/src/ocr.ts`): each scan returns the next test card or check. Swapping in real on-device OCR changes only that file.

Test cards cycle in this order: Visa, Mastercard, Amex, Discover, and Visa `4000 0000 0000 0002`, which the simulated processor always **declines**.

### Simulated processor

- Cards are approved, except numbers ending in `0002` (declined). Checks stay **pending** until they clear.
- Every request (except `/health`) waits 300–1200 ms, and creating a payment fails about 5% of the time with a 503, before or after saving. Set `CHAOS=0` to turn both off (the tests do).

## How it works

### Paying twice is not possible

The app sends an `Idempotency-Key` header with each payment. Retrying the same payment reuses the key; changing anything makes a new one.

On the server:

1. The first request claims `idem:{key}` atomically (`SET NX`). A second request with the same key gets the original payment back instead of a new charge.
2. The payment, its index entry and the key's link to it are written in one `MULTI`.
3. If the request fails before saving, the claim is released and a retry goes through. If it fails after saving, the retry returns the saved payment.
4. Reusing a key for a different payment is refused (422). The key is compared by a hash of the stored fields only.

### Card data

Never stored or logged: the full card number and the CVV. Stored: brand, last 4, expiry and name on card. Check account numbers are stored masked to the last 4.

### Redis

| Key               | Holds                                                       |
| ----------------- | ----------------------------------------------------------- |
| `payment:{id}`    | the payment as JSON                                         |
| `payments`        | sorted set of payment ids by creation time, for date ranges |
| `idem:{key}`      | the request's fingerprint and payment id, for 24 hours      |
| `session:{token}` | the logged-in user, for 7 days                              |

### API

All routes except login and health need `Authorization: Bearer <token>`.

| Route                 | Does                                                                             |
| --------------------- | -------------------------------------------------------------------------------- |
| `POST /auth/login`    | `{ email, password }` → `{ token, user }`                                        |
| `POST /auth/logout`   | ends the session                                                                 |
| `GET /auth/me`        | the logged-in user                                                               |
| `POST /payments`      | creates a card or check payment; needs an `Idempotency-Key` header               |
| `GET /payments`       | `?from&to` (epoch ms, inclusive) `&method&status` → matching payments and totals |
| `GET /payments/stats` | `?tz=` → today, this week, the 7-day chart and the latest 5 (Home)               |
| `GET /health`         | `{ ok: true }`                                                                   |

Day boundaries are the phone's: the app sends its time zone for stats and local-midnight bounds for reports.

## Run it locally

**API** (needs Redis, e.g. `docker run -p 6379:6379 redis`)

```bash
cd api
npm install
npm run start:dev      # http://localhost:3000; REDIS_URL defaults to redis://localhost:6379
npm test               # unit tests
npm run test:e2e       # HTTP tests (in-memory Redis, no server needed)
```

**App**

```bash
cd app
npm install
npx expo start         # open in Expo Go
npm test               # unit tests
npx tsc --noEmit
```

The app talks to the live API. To use a local one, start it with `EXPO_PUBLIC_API_URL=http://<your computer's IP>:3000 npx expo start`.

## Deploy

- **API:** Railway service with Root Directory `/api` (build and start commands in `api/railway.json`) and a Railway Redis; `REDIS_URL` is set from it.
- **APK:** `cd app && eas build -p android --profile preview`. The `preview` profile in `app/eas.json` builds an installable APK against the live API.

## Choices

- **Two plain npm projects, no monorepo tooling:** the app and API share no code, so the validation rules are written twice, each side with its own tests.
- **Redis only:** a sorted set by time covers the date range queries; there's no relational data to justify a database.
- **Totals are computed from the matching payments** on each request, so they always agree with the list.
- **"Collected" leaves out declined payments** and includes pending checks, on Home and in Reports.
- **No UI or date libraries:** the calendar, chart and chips are a few small components.
