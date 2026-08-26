# CLAUDE.md — OpenTrace Mobile (Expo)

Instructions for Claude Code working in this repository. Read this file fully before writing code.

---

## 1. What we are building

OpenTrace is an AI research assistant for African agriculture and food systems. Users ask questions and get cited, evidence-backed answers written from one of four **perspectives**: Government, NGOs, Agribusinesses, or Farmers. Access is gated by a subscription plan; each plan has a monthly usage-credit allowance.

This repo is a **React Native app built with Expo**, shipping to iOS and Android. The backend is already built and deployed — never mock, stub, or reimplement backend behaviour. Call the real API.

**Base URL:** `https://api.askadza.com`
**API prefix:** `/api`
**Web origin (email links):** `https://www.askadza.com`

The full endpoint contract lives in `docs/api.md`. Treat it as the source of truth. If this file and the API doc disagree, the API doc wins — then update this file.

> **Status note (kept current per §11):** several sections below have been superseded by decisions made and confirmed against the live backend during initial build. Where that happened, this file has been updated in place rather than left to drift — see `docs/api.md` and `docs/design.md` for the full detail behind each change.

---

## 2. Stack

- Expo SDK (managed workflow) + TypeScript, strict mode
- **expo-router** for file-based navigation
- **TanStack Query** for all server state — no Redux, no Zustand
- **expo-secure-store** for the JWT (never AsyncStorage for tokens)
- React Hook Form + Zod for every form
- **`@stripe/stripe-react-native` is NOT installed in v1** — billing was scoped web-only to avoid the App Store IAP review risk (see §7). Revisit this stack line if/when in-app payment is greenlit.
- **@react-native-google-signin/google-signin** for Google auth (needs a dev build, not Expo Go) — installed and wired, but only functions once real Google Cloud OAuth credentials are supplied (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME`, see `.env.example` and `docs/api.md` "Native config required"). Degrades to an inline "not configured" notice otherwise.
- **expo-linking** + universal/app links for email verification and password reset
- Vitest or Jest + React Native Testing Library; Maestro for critical-path E2E

### Build reality — read before you plan

Google Sign-In and Stripe both use native modules. **They do not work in Expo Go.** Use `expo-dev-client` and EAS development builds from day one. If a feature can't be tested in the current build, say so rather than writing code that silently fails on device.

### Non-negotiables

- No `any`. No `@ts-ignore` without a comment explaining why.
- Every API call goes through the typed client in `lib/api/`. No bare `fetch` in screens.
- No secrets in the bundle. Anything in `app.config.ts` extra or `EXPO_PUBLIC_*` is readable by anyone who downloads the app. The Stripe publishable key arrives in the create-intent response — treat it as the source.
- All touch targets ≥ 44pt. All screens tested on a small Android viewport (360dp).

---

## 3. Project structure

**Superseded (confirmed with the product owner via reference screenshots):** there is no bottom tab
bar. `chat/new` is the app's home screen after onboarding; chat history and Settings are reached
through a hamburger sidebar (`ChatDrawer`), matching Claude/ChatGPT's mobile IA rather than a
tabs-based one. `(tabs)/chats.tsx` and `(tabs)/settings.tsx` were removed; `settings.tsx` is now a
top-level route. `AuthGate` in `app/_layout.tsx` redirects fully-onboarded users to `/chat/new`,
not a tabs route.

```
app/                       expo-router routes
  (auth)/                  login, signup, verify-pending, verify-email, forgot-password, reset-password
  (onboarding)/            select-country, select-plan   (no checkout screen — billing is web-only, see §7)
  chat/[id].tsx            also serves as home ("new") — hamburger sidebar for history + Settings
  share/[token].tsx        public shared chat, no auth
  settings.tsx             top-level, reached from the sidebar footer, not a tab
  delete-account.tsx
  _layout.tsx              providers: Query, Session, SafeArea, GestureHandlerRoot; no Stripe provider (deferred)
lib/
  api/                     client.ts + one module per resource (auth, users, chats, subscriptions) — no payments.ts yet
  auth/                    secure token storage, session context, guards, googleSignIn.ts
  linking/                 deep-link handling for email tokens (askadza:// scheme, see §4)
  subscriptions/           planPerspective.ts — derives a plan's locked perspective from its id
  types/                   API types (kept in sync with confirmed backend shapes, see docs/api.md)
components/
  ui/                      primitives (Screen, Button, TextField, Card, Badge, Banner, CountryPicker, BackButton, Logo)
  auth/                    GoogleSignInButton
  chat/                    ChatDrawer (sidebar), Composer, MessageBubble (word-by-word reveal), ThinkingBubble,
                            CitationSheet, PerspectiveCards, PerspectiveSuggestions, ChatListItem, UsageMeterBar
  billing/                 PlanCard (display only — no payment sheet, billing is web-only)
docs/api.md                the backend contract, kept current against confirmed live responses
docs/design.md              token system — see the note there: the chat screen follows a separate,
                            exact reference design that takes precedence for that screen only
```

---

## 4. Auth — get this exactly right

JWT bearer token, sent as `Authorization: Bearer <token>` on every protected route.

**Storage:** `expo-secure-store` (Keychain / Keystore), mirrored into a React context for synchronous reads. Restore it during the splash screen with `expo-splash-screen` held until the session resolves — no flash of the login screen. On `401` from any endpoint: delete the stored token, clear the query cache, reset navigation to `/(auth)/login`. On logout, call `POST /api/auth/logout` (it blacklists the token server-side) before clearing locally — but clear locally even if that call fails.

### Signup (email/password)

`POST /api/auth/signup` requires `email`, `password`, `name`, **and `country`**. Country is matched case-insensitively, stored canonically, and **can never be changed**. Use a searchable picker, not a free-text field, and put a plain "this can't be changed later" line under it.

Signup does not log the user in. It sends a verification email. Show a "check your inbox" screen with a resend button wired to `POST /api/auth/resend-verification`, with a 60-second cooldown.

### Email links on mobile — decided

**Decided:** option 2 below, using the `askadza://` scheme (already registered in `app.config.ts`) — not `opentrace://`. The web team still needs to add the "Open in app" button on their side; that half is outside this repo.

The verification email points at `https://www.askadza.com/verify-email?token=<token>`, and password reset at `https://www.askadza.com/reset-password?token=<token>`. These are **web URLs**, so on a phone they open the browser, not the app.

1. ~~Universal links / App Links.~~ Not used — would need web-team coordination on `apple-app-site-association`/`assetlinks.json` that hasn't happened.
2. **Web page bridges into the app (chosen).** The web page keeps working as-is and offers an "Open in app" button pointing at `askadza://verify-email?token=...` / `askadza://reset-password?token=...`.

The app parses the token with `expo-linking` (`lib/linking/handleAuthLink.ts` + `hooks/use-auth-deep-link.ts`) and calls `GET /api/auth/verify-email?token=<token>` or posts to `POST /api/auth/reset-password`. Both screens (`verify-email.tsx`, `reset-password.tsx`) also have a **manual token-paste fallback** — deep links fail often enough on Android that this is not optional.

### Google sign-in

`POST /api/auth/google` handles both new and returning users, and links to an existing email/password account if the email matches. Send the token from `@react-native-google-signin` as `idToken` (the API also accepts `credential`).

**The critical branch:** the response includes `profileComplete`. If it is `false`, the user has no country. Route to country selection and call `PATCH /api/users/country` before they enter the app. Until the country is set, **every protected route returns 403 with code `COUNTRY_REQUIRED`** — except `PATCH /api/users/country` itself.

Handle this in two places: the post-login branch, *and* the global error interceptor. A restored stale session hits this too.

### Password reset

`POST /api/auth/forgot-password` always returns the same generic message whether or not the email exists — don't write copy implying the email was found. Token expires in one hour. Password rules: min 8 chars, at least one uppercase, one lowercase, one number. Mirror those in the Zod schema.

### Account deletion

`DELETE /api/users/me` needs re-confirmation. Email/password accounts send `password`; Google-only accounts send a **fresh** `idToken`, which means re-triggering the Google sign-in sheet on the delete screen. The token must belong to the same Google account. Track at login whether the account has a password so you know which flow to show — this relies on a `hasPassword` field on the `User` object that isn't documented anywhere in the backend contract; it's marked `[assumed]` in `docs/api.md` and needs confirming against a real response before the delete screen's branch can be trusted. Both app stores require in-app account deletion, so this screen ships in v1, not later.

---

## 5. Navigation guards

Three gates, in this order, implemented in the root `_layout.tsx` with expo-router redirects:

1. **Authenticated?** No token → `/(auth)/login`.
2. **Country set?** No country / `COUNTRY_REQUIRED` → `/(onboarding)/select-country`. Gate reads a `countryConfirmed` flag from `SessionContext`, not just `user.country` — the live backend's `PATCH /users/country` "already set" error (confirmed, see `docs/api.md`) is treated as confirmation too, so a returning user whose country the client can't otherwise see isn't asked twice.
3. **Subscription active?** `GET /api/subscriptions/is-active` false → `/(onboarding)/select-plan`. True for both `active` and `past_due`.

Once past all three gates, the destination is `/chat/new` (see §3 — there is no tabs route to land on). Only `/share/[token]` and the `(auth)` group bypass all three gates.

---

## 6. Chat

### Perspectives

Valid values, exactly: `Government`, `NGOs`, `Agribusinesses`, `Farmers`. There's no separate `singlePerspective` field anywhere in the backend contract — confirmed against the live `/subscriptions/plans` response — the four single-perspective plans are simply *named* after their perspective (`Farmers`, `Government`, `NGOs`, `Agribusinesses`); `Free`/`Integrated` are the only plans without a lock. See `lib/subscriptions/planPerspective.ts`.

- **Free** and **Integrated** users pick any of the four — **only on a brand-new chat**. The picker is not a bottom sheet: it's a full "Hi {name}, how can I help you today?" home screen (`app/chat/[id].tsx` when `id === 'new'`) with one description card per perspective (`PerspectiveCards`), each using product-supplied copy, not backend content. Tapping a card opens a matching set of example prompts (`PerspectiveSuggestions` + `constants/perspectiveQuestions.ts`) — tapping one fills the composer, it doesn't auto-send.
- **Superseded:** an **existing** chat never shows a perspective picker of any kind, even for Free/Integrated — the perspective is silently carried over from the chat's own `perspective` field (falling back to the most recent message's) via a `useEffect` in `chat/[id].tsx`, and sent explicitly on every follow-up message regardless.
- **Single-perspective paid plans** can only query their own — the "locked" state is simply `PerspectiveCards`/`PerspectiveSuggestions` rendering just the one card and skipping the "back to categories" affordance (via `usePerspectiveAccess().lockedPerspective`). Sending another perspective returns `403`.

### Usage credits

Credits are **token-weighted**, not message counts. A long question costs more than a short one, so you cannot compute "X messages remaining" — never show one.

Every `POST /api/chats` and `POST /api/chats/:id/messages` response includes `usage` with `usagePercent`, `remainingPercent`, and `isUnlimited`. Drive the meter from those fields only. **Never display raw token counts** — the backend deliberately withholds them. For `isUnlimited: true` (Integrated), show "Unlimited" with a fair-use note instead of a bar.

Write the returned `usage` back into the query cache on every chat response so the meter stays live without an extra fetch.

### Citations

Each assistant message carries `metadata.citations`: `{ id, kind, text, url }[]`. The answer body references them with inline markers like `[3]` matching each citation's `id`.

Parse markers and render them as tappable superscripts that open a citation sheet. Guard for all of: `metadata` is `null` on user messages; `citations` can be empty; any `url` can be `null` (render as non-tappable text). A marker with no matching citation renders as literal text — never crash. Open external URLs with `expo-web-browser`, not `Linking.openURL`, so users stay in-app.

### Response presentation — added, not in the original spec

Product direction (reference screenshots): assistant replies reveal word-by-word rather than
appearing all at once (`MessageBubble`'s `animate` prop, ~40ms/word, skipped entirely when
`AccessibilityInfo.isReduceMotionEnabled()`), and only for the message that just arrived in the
current session — never re-animates history loaded from `GET /api/chats/:id`. While a
create/send request is in flight, a `ThinkingBubble` cycles through "Thinking…" / "Analyzing your
question…" / "Gathering sources…" / "Loading…" as a placeholder assistant row. The backend has no
real streaming endpoint (SSE/websocket) — this is a client-side illusion over the existing
request/response calls, not an actual streaming API integration.

### Chat list and management

`GET /api/chats?includeArchived=false` for the list — the default is `true`, so pass it explicitly. **The response shape is unconfirmed and has been unreliable elsewhere** (`/subscriptions/plans` turned out to be a bare array, not `{ plans: [...] }`, and `/users/country` uses `{ error }` not `{ message }` — see `docs/api.md`), so `lib/api/chats.ts` accepts either a bare `Chat[]` or `{ chats: [...] }` for this endpoint and warns in dev (`__DEV__`) if neither matches, rather than assuming the wrapped shape and silently showing an empty list. The same defensiveness applies to `POST /chats` and `POST /chats/:id/messages` — accept either the assumed `{ chat, message, usage }` / `{ message, usage }` wrapper or the resource's fields flattened at the top level.

There is no dedicated chat-list screen/tab (see §3) — the list lives in the hamburger sidebar (`ChatDrawer`), which reuses `ChatListItem` for swipe-to-archive/delete, rename, and share. Use `FlashList`, not `FlatList`, for the message thread itself. Archive, unarchive, rename (`PATCH`), delete, and share are one-call operations — optimistically update and roll back on error.

Sharing returns `shareToken` and `shareLink`. Hand `shareLink` to the native `Share` API. `/share/[token]` reads the public `GET /api/chats/share/:shareToken` and renders with no auth, no composer, and no usage meter.

---

## 7. Billing

### Plans and pricing

| Plan | Credits/mo | Monthly | Quarterly | Yearly |
|---|---|---|---|---|
| Free | 5 | — | — | — |
| Farmers | 50 | $2.99 | $8.07 | $29.90 |
| Government | 200 | $9.99 | $26.97 | $99.90 |
| NGOs | 400 | $14.99 | $40.47 | $149.90 |
| Agribusinesses | 800 | $24.99 | $67.47 | $249.90 |
| Integrated | Unlimited | $39.99 | $107.97 | $399.90 |

Do **not** hardcode these. Render from `GET /api/subscriptions/plans`; keep this table only as a review sanity check — it matched the live response exactly when confirmed. Quarterly is ~10% off, yearly ~17%. Credits reset monthly regardless of billing frequency — say so on the plan cards, because it's the thing users misread.

**Confirmed real response shape** (differs from what was originally assumed here — see `docs/api.md`): `GET /subscriptions/plans` returns a **bare `Plan[]`**, not `{ plans: [...] }`. Each plan is far richer than the table above: `{ id, name, price, monthlyPrice, currency, localPrice, billingOptions: [{ billingFrequency, label, price, equivalentMonthlyPrice, discountLabel, ... }], localPricing: { requestedCurrency, available, isEstimate, reason }, exchangeRate: {...}, queriesPerMonth, usageCreditsPerMonth, description, features[] }`. `id` is the `PlanType`; `description`/`features` are real backend copy and are now shown on `PlanCard`. Types live in `lib/types/api.ts`, kept in sync with this confirmed shape.

### App store policy — resolved

**Decided: web-only billing for v1.** The app never opens Stripe Checkout in-app. `Free` still activates in-app (`POST /api/subscriptions/select`, no payment step). Paid plans open `https://www.askadza.com/checkout?plan=<planType>&frequency=<billingFrequency>` (**`[assumed path]`** — not specified anywhere, needs confirming) via `expo-web-browser`, and the app refetches `is-active`/`current` on return and on screen focus rather than polling continuously. `@stripe/stripe-react-native` and the entire payment flow below are **not implemented** — this avoided the App Store IAP review risk without needing a decision on IAP-vs-anti-steering right now. Revisit if/when in-app payment becomes a requirement.

### Local currency

`GET /api/subscriptions/plans?currency=KES` returns approximate local prices alongside USD. Supported codes include KES, NGN, UGX, TZS, GHS, ZAR, XOF, XAF. Malformed codes (`KE`, `KENYA`) return `400`; well-formed but unsupported codes return USD with `localPricing.available: false`.

- USD is the source price; `localPrice` is a display estimate, always labelled approximate.
- If `localPricing.available` is false or `localPrice` is null, show USD only and say nothing about conversion.
- `localPricing.reason`: `unsupported_currency` → "Local pricing isn't available for this currency yet." `exchange_rate_unavailable` → "Local pricing is temporarily unavailable."
- **Never send `localPrice` to a payment endpoint.** Stripe always charges USD. State this near the pay button.

Default the currency from the user's country; let them switch it.

### Payment flow — deferred, not built in v1

Kept below for when in-app payment is greenlit (see "App store policy" above for why it isn't now). None of steps 3–5 exist in this codebase today; only step 1 (`POST /api/subscriptions/select`) and step 2 (Free activates immediately) are implemented.

Strict order:

1. `POST /api/subscriptions/select` with `planType` and optional `billingFrequency` (`monthly` | `quarterly` | `yearly`, defaults monthly).
2. Free activates immediately — stop here, no payment intent.
3. `POST /api/payments/create-intent` → `clientSecret`, `paymentIntentId`, `publishableKey`.
4. Confirm with `@stripe/stripe-react-native`. `StripeProvider` needs the publishable key at mount, but the key arrives in step 3 — resolve this by initialising the provider once the key is known (fetch it before rendering the checkout screen) rather than re-mounting mid-flow.
5. **Webhooks are the source of truth.** After confirmation, poll `GET /api/subscriptions/current` until it goes active rather than trusting the client result. `POST /api/payments/confirm` is the fallback if the poll stalls.

Handle app backgrounding during 3DS — the user leaves and returns, so the confirmation screen must survive an `AppState` round trip and resume the poll.

Upgrades via `POST /api/payments/upgrade` return **one of two shapes**: `status: "updated"` (done, refetch subscription) or `status: "pending_payment"` with a `clientSecret` (run Stripe confirmation again). Handle both — this is the most commonly missed branch.

Cancellation via `POST /api/payments/cancel`: active plans cancel at period end and keep access until `expiresAt`; `past_due` cancels immediately. The confirmation dialog must say which applies.

---

## 8. Error handling

Central interceptor in `lib/api/client.ts`. Map every status to a specific, actionable message — never "Something went wrong."

| Status | Meaning | Behaviour |
|---|---|---|
| 400 | Validation | Inline field errors on the form |
| 401 | Bad/missing token | Clear session, reset to login |
| 402 | Subscription inactive | Route to plan selection with an explanatory banner |
| 403 | Forbidden | `COUNTRY_REQUIRED` → country screen. Otherwise → upgrade prompt |
| 404 | Not found | Empty state on that screen, not a global error |
| 429 | Credits exhausted | Show returned `usage`, disable the composer, offer upgrade |
| 500 | Server | Retryable toast, keep the user's draft |

**Confirmed:** error response bodies are inconsistent across endpoints — `PATCH /users/country` sends `{ error: "..." }`, not `{ message: "..." }` like the rest of the contract implies. `lib/api/client.ts`'s `ApiError` checks `message`, then `error`, then the first `errors[field]` entry, in that order, so a real backend message is never dropped in favour of a generic fallback string.

Add a network layer above that: users are on mid-range Android over patchy mobile data. Detect offline with `@react-native-community/netinfo`, queue nothing silently, and tell the user plainly when a send failed because they were offline — with the draft preserved.

Never auto-retry `POST` requests. A retried chat message costs the user credits twice.

---

## 9. Design and copy

The audience is policy analysts, NGO programme staff, agribusiness operators, and farmer co-op leads across Africa — largely mid-range Android on unreliable connections. Design for that device, not for a simulator on a fast laptop: skeletons over spinners, optimistic updates, no layout shift when data lands, and keep the bundle lean.

Make deliberate typographic and palette choices grounded in the subject rather than reaching for defaults. Avoid the current AI-design clichés: cream background with serif display and terracotta accent; near-black with one acid-green accent; broadsheet hairline rules. Pick a direction, write it into `docs/design.md` as a token system (4–6 named hex values, a display face, a body face, a utility face for data and captions), load fonts once with `expo-font`, and derive every colour and type decision from it. Spend boldness in one place — one signature element, everything else disciplined.

**Superseded for the chat screen specifically:** `app/chat/[id].tsx` and `ChatDrawer` follow an exact reference design supplied directly by the product owner (dark-first, "Ask ADZA" header branding, description cards per perspective, pill composer) — see the note at the top of `docs/design.md`. That screen takes precedence over the token system above; auth, onboarding, and settings screens still use `docs/design.md`'s tokens unchanged. A manual light/dark toggle was added on top of the system-preference default (`hooks/use-theme-toggle.ts`, persisted via `expo-secure-store`) since the reference design shows an explicit sun/moon control in the header — every `useColorScheme()` call in the app reads this override transparently, no call sites needed to change.

Copy rules: name things by what the user controls, not how the system works. Active voice on every control, same verb through the whole flow ("Share" → "Shared"). Empty states invite an action. Errors explain the fix, in the interface's voice — no apologies, no vagueness.

Quality floor, unannounced: safe-area insets respected on both platforms, keyboard avoidance on the composer, dynamic type honoured, `prefers-reduced-motion` via `AccessibilityInfo`, screen-reader labels on every icon-only button, WCAG AA contrast. The usage meter needs a text equivalent, not just a coloured bar.

---

## 10. Definition of done

A feature is not complete until:

- It handles loading, empty, error, and offline states.
- Every error status from §8 is handled on that screen.
- It works on a 360dp Android viewport and with a screen reader.
- Types derive from the real API response shape, not guesses.
- It has been run on a **device or emulator via a dev build**, not just typechecked.
- No raw token counts, no computed "messages remaining", no `localPrice` sent to Stripe.

---

## 11. Working agreement

- Before building a feature, restate the endpoints it touches and the branches it must handle. Get that confirmed, then write code.
- If the API doc is silent or ambiguous, ask — don't invent behaviour and don't fall back to mocks.
- Flag anything needing native config (`app.config.ts` plugins, entitlements, URL schemes, EAS credentials) explicitly, since it can't be fixed in JS alone.
- Commit in small, working increments with meaningful messages.
- When you learn something about the API that isn't written down, add it to `docs/api.md` in the same commit.
- **Established pattern (from real mismatches hit during initial build):** for any endpoint whose response shape is `[assumed]` in `docs/api.md`, don't trust a single guessed wrapper key — accept the plausible alternate shape too (e.g. a bare array vs. `{ key: [...] }`) and `console.warn` the raw body in `__DEV__` when neither matches, so a wrong guess degrades to an empty/graceful state with a diagnosable log line instead of a crash (`Cannot read property 'X' of undefined`). See `lib/api/subscriptions.ts` and `lib/api/chats.ts` for the pattern.
