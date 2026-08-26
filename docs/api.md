# OpenTrace API contract

This file is meant to be the source of truth per `CLAUDE.md` §1, but it did not exist when
this client was built. Everything below is transcribed from the contract already described
in `CLAUDE.md` §4/6/7/8 — it has not been independently verified against a live call or a
separate backend-team document. Anything marked **[assumed]** is a gap `CLAUDE.md` didn't
fill and that the client had to infer to compile a working request; confirm these with the
backend before relying on them, and correct this file (per §11 working agreement) once they're
known for certain.

Base URL: `https://api.askadza.com`, prefix `/api`. Web origin (email links): `https://www.askadza.com`.

## Auth

| Method & path | Body | Notes |
|---|---|---|
| `POST /api/auth/signup` | `email, password, name, country` | Country case-insensitive, stored canonically, immutable. Does not log in — sends verification email. |
| `POST /api/auth/login` **[assumed]** | `email, password` | Not named explicitly in `CLAUDE.md`; path/body inferred from REST convention alongside signup. Returns the same auth payload shape as `/auth/google`. Bad credentials presumably `401` with a server message (e.g. `{ message: "Incorrect password" }`) — **[not yet confirmed]**. Two client bugs around this were fixed 2026-07-24: (1) `apiRequest` was calling the global `emitUnauthorized()` sign-out handler on **any** 401, including this endpoint's own "wrong password" response, even though the user was never signed in — it now only fires for non-`skipAuth` requests (i.e. an authenticated route whose session actually went stale). (2) `describeError` hardcoded `401` to "Your session expired…" unconditionally, discarding whatever message the backend actually sent — it now prefers `error.message` first, same as every other status. If login still shows a generic message for a wrong password, the backend isn't sending one in the body — check the `[api] POST /auth/login -> 401` dev-log line to see the raw response. |
| `POST /api/auth/resend-verification` | `email` **[assumed field name]** | Client enforces a 60s cooldown; not stated whether the server also rate-limits. |
| `GET /api/auth/verify-email?token=` | — | |
| `POST /api/auth/google` | `{ idToken }` (also accepts `credential`) | Handles new + returning users, links to existing email/password account on email match. Response includes `profileComplete: boolean`. |
| `POST /api/auth/forgot-password` | `email` | Always returns the same generic message regardless of whether the email exists. |
| `POST /api/auth/reset-password` | `token, password` **[assumed field names]** | Token expires in 1h. Password: min 8 chars, ≥1 uppercase, ≥1 lowercase, ≥1 number. |
| `POST /api/auth/logout` | — | Blacklists token server-side. Client clears local session even if this call fails. |

Auth success payload **[assumed shape]**: `{ token: string, user: { id, email, name, country, hasPassword, profileComplete }, profileComplete: boolean }`. `hasPassword` isn't stated in `CLAUDE.md` but is required to pick the correct account-deletion flow (§ Account deletion) — assumed present so the deletion screen can branch without a second round-trip; if absent, deletion will need to ask the user directly.

## Users

| Method & path | Body | Notes |
|---|---|---|
| `GET /api/users/me` **[assumed]** | — | Not named in `CLAUDE.md`; needed to restore a session on app relaunch from a stored token alone. Assumed to return `{ user: User }` matching the auth-response `user` shape, and to be the endpoint whose `401` triggers the global sign-out interceptor. **Not yet confirmed against a live response** — if the Settings screen's Account card gets stuck on "Loading…", this is the first place to check: `lib/api/users.ts`'s `getMe()` now accepts either `{ user: User }` or a bare `User` at the top level (same pattern as `/subscriptions/plans`) and `console.warn`s the raw body in `__DEV__` if neither matches, so check the Metro logs for that warning. |
| `PATCH /api/users/country` | `{ country }` | The one route reachable while `COUNTRY_REQUIRED` is active. **Confirmed against the live backend:** a second call for an account that already has a country (e.g. one that set it at signup) returns `400 {"error": "Country is already set and cannot be changed"}` — note `error`, not `message`. Since signup already requires `country`, most users hit `select-country` only via the Google sign-in path (`profileComplete: false`), not after email/password signup — the client now treats this specific error as "already done" rather than a failure (see `SessionContext`'s `markCountryConfirmed`). |
| `DELETE /api/users/me` | `{ password }` or `{ idToken }` | Password accounts send `password`; Google-only accounts send a **fresh** `idToken` (re-trigger the Google sheet), which must match the signed-in account. |

## Chats

| Method & path | Body | Notes |
|---|---|---|
| `GET /api/chats?includeArchived=false` | — | Default `includeArchived` is `true` server-side — always pass it explicitly. **Response shape unconfirmed** — given `GET /subscriptions/plans` turned out to return a bare array rather than the assumed `{ plans: [...] }` wrapper, `listChats` now accepts either a bare `Chat[]` or `{ chats: [...] }` and normalizes to the latter, with a dev-only console warning if neither matches. If chats you can see on the web app aren't showing up here, check Metro's console for a line starting `[api] GET /chats returned an unexpected shape:` and report it back — that'll confirm the real shape so this can be tightened. |
| `POST /api/chats` | `{ message, perspective }` | **Confirmed against the live backend (2026-07-24).** Response is the chat's own fields flattened at the top level (`id, title, category, userId, createdAt`) plus a `messages` array containing **both** the new user message and the assistant reply — there is no separate top-level `message`/`chat` wrapper. `usage` is `{ usageCreditsUsed, usageCreditsLimit, usageCreditsRemaining, usagePercent, remainingPercent, isUnlimited }`. `createChat` derives `message` as the last `role: "assistant"` entry in `messages` when no top-level `message` is present, and still logs the raw shape in dev if that derivation fails. See the `category` vs `perspective` and citation `id` notes below — both are normalized in `lib/api/chats.ts` before the app ever sees them. |
| `POST /api/chats/:id/messages` | `{ message, perspective? }` **[assumed]** | If `perspective` omitted (Free/Integrated only), backend reuses the most recent message's category — client sends it explicitly regardless. Same defensiveness as `POST /api/chats` around the response shape; not yet directly confirmed live, but presumed to share `POST /api/chats`'s message/citation quirks since it's the same resource. |
| `PATCH /api/chats/:id` | `{ title }` **[assumed]** | Rename. |
| `POST /api/chats/:id/archive` / `POST /api/chats/:id/unarchive` **[assumed paths]** | — | Not named in `CLAUDE.md`; could plausibly be a single `PATCH { archived }` instead — flagged for confirmation. |
| `DELETE /api/chats/:id` | — | |
| `POST /api/chats/:id/share` **[assumed path]** | — | Returns `{ shareToken, shareLink }`. |
| `GET /api/chats/share/:shareToken` | — | Public, no auth. |

Perspectives, exactly: `Government`, `NGOs`, `Agribusinesses`, `Farmers`. Single-perspective paid plans get `403` for any other value.

Message response includes `usage: { usagePercent, remainingPercent, isUnlimited }` — token-weighted, never raw counts. Assistant messages carry `metadata.citations: { id, kind, text, url }[]`; `metadata` is `null` on user messages. Answer body references citations with inline `[n]` markers matching a citation's `id`.

**Confirmed against the live backend (2026-07-24), both corrected in `lib/api/chats.ts` normalization, not just this doc:**
- Both `Chat` and `ChatMessage` come back with a `category` field, not `perspective` — `CLAUDE.md`'s "backend reuses the most recent message's category" turns out to describe the actual wire field name, not just internal wording. `normalizeChat`/`normalizeMessage` map `category` → `perspective` (preferring `perspective` if a future backend change ever sends both) so every other call site keeps reading `.perspective` as documented.
- Citation `id` comes back as a **JSON number** (e.g. `5`, `13`), not a string, even though `[n]` markers in the message body are matched against it as a string everywhere else in the app (`lib/chat/parseMarkdown.ts` does `citations.find(c => c.id === marker)` against a regex-captured string). Left unnormalized, no citation ever matches and none render as tappable. `normalizeCitation` now coerces `id` to `String(id)` before the app sees it.

**Not yet confirmed, crash observed 2026-07-25:** a message reaching `MessageBubble` had no usable `content`, crashing `content.split(' ')` on the word-reveal animation. The real field name for message text isn't confirmed for at least one response path — `normalizeMessage` (`lib/api/chats.ts`) now falls back through `text`/`answer`/`body` and defaults to `''` rather than `undefined`, with a `__DEV__` warning logging the raw object's keys. **Next time this fires, check the Metro log line `[api] chat message missing 'content' — raw keys:` and report the real key name back here** so the fallback chain can be replaced with the confirmed field.

## Subscriptions & billing

| Method & path | Notes |
|---|---|
| `GET /api/subscriptions/plans?currency=XXX` | **Confirmed against the live backend.** Returns a bare `Plan[]` — **not** `{ plans: [...] }` as originally assumed. Each plan: `{ id, name, price, monthlyPrice, currency, localPrice, billingOptions: [{ billingFrequency, label, interval, intervalCount, billingPeriodMonths, discountPercent, discountLabel, freeMonths?, price, equivalentMonthlyPrice, localPrice, localEquivalentMonthlyPrice }], localPricing: { requestedCurrency, available, isEstimate, reason }, exchangeRate: {...}, queriesPerMonth, usageCreditsPerMonth, description, features[] }`. `id` is the `PlanType`; there is no `singlePerspective` field — the four single-perspective plans (`Farmers`/`Government`/`NGOs`/`Agribusinesses`) are simply named after their perspective (see `lib/subscriptions/planPerspective.ts`). Malformed currency code → `400`. Well-formed but unsupported → `localPricing.available: false`. |
| `GET /api/subscriptions/is-active` | `false` → route to plan selection. `true` for both `active` and `past_due`. |
| `GET /api/subscriptions/current` | Polled after web checkout to detect activation (v1 has no in-app payment — see below). |
| `POST /api/subscriptions/select` | `{ planType, billingFrequency? }` (`monthly` default). Free activates immediately, no payment step. |

**In-app payment (`create-intent`, `confirm`, `upgrade`, `cancel`) is documented in `CLAUDE.md` §7 but intentionally not implemented in this build** — billing was scoped web-only for v1 to avoid the App Store IAP review risk `CLAUDE.md` itself flags. Paid-plan selection in the app opens `https://www.askadza.com/checkout?plan=<planType>&frequency=<billingFrequency>` **[assumed path — not specified anywhere]** and refetches `is-active`/`current` on return.

Plan table (display only — always render from `/api/subscriptions/plans`, never hardcode; these figures matched the live response exactly when confirmed):

| Plan | Credits/mo | Monthly | Quarterly | Yearly |
|---|---|---|---|---|
| Free | 5 | — | — | — |
| Farmers | 50 | $2.99 | $8.07 | $29.90 |
| Government | 200 | $9.99 | $26.97 | $99.90 |
| NGOs | 400 | $14.99 | $40.47 | $149.90 |
| Agribusinesses | 800 | $24.99 | $67.47 | $249.90 |
| Integrated | Unlimited | $39.99 | $107.97 | $399.90 |

Supported currency codes: KES, NGN, UGX, TZS, GHS, ZAR, XOF, XAF (+ USD). `localPricing.reason`: `unsupported_currency` | `exchange_rate_unavailable`. Never send `localPrice` anywhere — Stripe (when built) always charges USD.

## Status codes (client-wide interceptor)

| Status | Behaviour |
|---|---|
| 400 | Inline field errors on the form |
| 401 | Clear session, reset to `/(auth)/login` |
| 402 | Route to plan selection, explanatory banner |
| 403 | `COUNTRY_REQUIRED` code → country screen; otherwise upgrade prompt |
| 404 | Empty state on that screen, not global |
| 429 | Show returned `usage`, disable composer, offer upgrade |
| 500 | Retryable toast, keep the user's draft |

Never auto-retry `POST` requests — a retried chat message would cost credits twice.

## Native config required (cannot be finished in JS alone)

Google Sign-In needs real values only the user/backend team can supply — the app builds and
runs without them, but the Google button stays disabled (`isGoogleSignInAvailable` false) until
they're set:

- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` — the OAuth **web** client ID (from Google Cloud Console),
  used by `@react-native-google-signin/google-signin` on both platforms.
- `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME` — the reversed iOS client ID, wired into `app.config.ts`'s
  plugin config.
- An EAS dev-client build (`expo-dev-client` is already installed) — Google Sign-In is a native
  module and does not run in Expo Go or `expo start --web`.

## Deep links (this build's decision, not backend-specified)

Verification and reset emails point at web URLs. This client uses a **web-bridge**, not universal
links: the web pages (owned by the web team, unchanged) get an "Open in app" button pointing at
`askadza://verify-email?token=...` / `askadza://reset-password?token=...` (scheme already
registered in `app.config.ts`). Both screens also have a manual token-paste fallback regardless,
since deep links fail often enough on Android that it can't be optional. **The web team needs to
add the "Open in app" button** — that half of the bridge is outside this repo.

### Android Google Play Billing (required server contract)

The Android client uses the subscription product IDs in `lib/subscriptions/googlePlay.ts`. Create those exact IDs in Play Console with an active monthly base plan before testing. After Google Play completes a purchase, the client calls:

`POST /api/subscriptions/google-play/verify`

Authenticated JSON body: `{ "productId": string, "purchaseToken": string, "packageName": "com.askadza.app" }`.

The API must verify the purchase token through the Google Play Developer API, determine the plan exclusively from a server-side product-ID allow-list, persist the entitlement, and return `{ subscription }`. Reject invalid, expired, unmapped, or user-mismatched tokens. Configure Real-time Developer Notifications so renewals, cancellations, grace periods, account holds, and refunds update the entitlement even when the app is closed. The client acknowledges the Play transaction only after this endpoint succeeds.
