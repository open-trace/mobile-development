# OpenTrace API Documentation

Complete reference for the OpenTrace REST API.
Updated 26 August 2026

## 1. Overview

| Property | Value |
|---|---|
| Base URL | `https://api.askadza.com` |
| API Prefix | `/api` |
| Content Type | `application/json` |
| Auth Scheme | `Authorization: Bearer <token>` |
| Stripe Webhook | `POST /api/payments/webhooks/stripe` (raw JSON body) |

---

## 2. Common Response Codes

All public and protected routes return JSON. Standard error codes:

| Status | Description |
|---|---|
| 400 | Validation failures |
| 401 | Missing or invalid auth token |
| 402 | Subscription inactive or payment required for paid plan activation (chat routes) |
| 403 | Forbidden feature usage, or a profile gate. `COUNTRY_REQUIRED` and `ONBOARDING_REQUIRED` both arrive as 403 with a `code` field |
| 404 | Resource not found |
| 410 | Export download link has expired |
| 429 | Monthly usage-credit limit reached |
| 500 | Unexpected server error |
| 503 | Upstream service unavailable: feedback, or the payment provider during account deletion |

### Read the code, not the message
A 403 can mean three different things. Branch on the `code` field: `COUNTRY_REQUIRED` sends the user to country selection, `ONBOARDING_REQUIRED` sends them to the onboarding form, and a 403 with no code is a genuine feature restriction.

---

## 3. Health and Root

### `GET /health`
- **Access**: Public
- Checks whether the server is running.
```json
{
  "status": "OK",
  "message": "Server is running"
}
```

### `GET /api`
- **Access**: Public
- Simple API welcome route.
```json
{
  "message": "Welcome to OpenTrace API"
}
```

---

## 4. Authentication APIs

### `POST /api/auth/signup`
- **Access**: Public
- Registers a new user and sends an email verification link.

**REQUEST BODY**
```json
{
  "email": "user@example.com",
  "password": "StrongPassword123",
  "name": "Jane Doe",
  "country": "Ghana"
}
```
`country` is required. It must be a valid country name (for example Ghana, Kenya, Nigeria). Matching is case-insensitive and the value is stored in canonical form (for example `"usa"` becomes `"United States of America"`). A missing or unrecognized country returns 400. `country` is set once at signup and cannot be changed afterwards.

**SUCCESS RESPONSE (201)**
```json
{
  "success": true,
  "message": "Registration successful! Check your email...",
  "user": {
    "id": "clx...",
    "email": "user@example.com",
    "name": "Jane Doe",
    "country": "Ghana",
    "emailVerified": false,
    "createdAt": "2026-04-10T08:00:00.000Z"
  }
}
```

### `POST /api/auth/login`
- **Access**: Public
- Logs in a verified user and returns a JWT token.

**REQUEST BODY**
```json
{
  "email": "user@example.com",
  "password": "StrongPassword123"
}
```

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "token": "jwt-token",
  "user": {
    "id": "clx...",
    "email": "user@example.com",
    "name": "Jane Doe",
    "country": "Kenya",
    "createdAt": "2026-04-10T08:00:00.000Z"
  },
  "message": "Login successful"
}
```

### `POST /api/auth/google`
- **Access**: Public
- Signs a user in with Google. One endpoint handles both cases: if the Google account is new it registers the user, otherwise it logs them in. If the email already belongs to an email/password account, the Google login is linked to it. Google users are not sent a verification email (Google has already verified the email).

**REQUEST BODY**
```json
{
  "idToken": "<google-id-token>"
}
```
The token field may be named `idToken` or `credential` (Google Identity Services returns it as `credential`). Either is accepted.

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "token": "jwt-token",
  "user": {
    "id": "clx...",
    "email": "user@example.com",
    "name": "Jane Doe",
    "country": null,
    "createdAt": "2026-04-10T08:00:00.000Z"
  },
  "profileComplete": false,
  "message": "Google sign-in successful"
}
```

**Important**: If `profileComplete` is `false`, the user has no country yet. Send them to a country-selection screen and call `PATCH /api/users/country` before entering the app. Until a country is set, all protected routes return 403 with code `COUNTRY_REQUIRED`. Once the country is set, the onboarding gate may still apply. See Onboarding in section 12.

**Errors**: 400, Google ID token is required. 401, Invalid or expired Google token (also returned if the Google email is not verified).

### `GET /api/auth/verify-email?token=<token>`
- **Access**: Public
- Verifies a user email using the token from the email link.
- Frontend email-link page: `https://www.askadza.com/verify-email?token=<token>`.

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "message": "Email verified successfully! You can now log in.",
  "user": {
    "id": "clx...",
    "email": "user@example.com",
    "name": "Jane Doe",
    "emailVerified": true,
    "createdAt": "2026-04-10T08:00:00.000Z"
  }
}
```

### `POST /api/auth/resend-verification`
- **Access**: Public
- Sends a new verification email for an unverified account.
```json
{
  "email": "user@example.com"
}
```

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "message": "Verification email sent. Please check your inbox."
}
```

### `POST /api/auth/logout`
- **Access**: Protected, reachable while gated
- Invalidates the current JWT by adding it to the token blacklist.
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### `POST /api/auth/forgot-password`
- **Access**: Public
- Requests a password reset email. Response is intentionally generic so callers cannot determine whether an email exists.
```json
{
  "email": "user@example.com"
}
```

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "message": "If the email exists, a password reset link has been sent."
}
```
**Errors**: 400, Email is required. 500, Server error during password reset request.

### `POST /api/auth/reset-password`
- **Access**: Public
- Resets a user password using the one-time token from the reset email. Token expires after 1 hour.
- Frontend email-link page: `https://www.askadza.com/reset-password?token=<token>`
```json
{
  "token": "reset-token-from-email",
  "newPassword": "NewStrongPassword123"
}
```
Password requirements: minimum 8 characters, at least one uppercase, one lowercase, and one number.

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "message": "Password has been reset successfully. You can now log in with your new password."
}
```
**Errors**: 400, Reset token is required. 400, New password is required. 400, Invalid or expired reset link. 400, Password validation failure. 500, Server error during password reset.

---

## 5. User APIs

### `GET /api/users/me`
- **Access**: Protected, reachable while gated
- Returns the authenticated user's profile, including the onboarding fields.

**SUCCESS RESPONSE (200)**
```json
{
  "id": "clx...",
  "email": "user@example.com",
  "name": "Jane Doe",
  "country": "Kenya",
  "organization": "Green Valley Cooperative",
  "profession": "Cooperative Leader",
  "intendedUsage": "Tracking maize prices for our members",
  "termsAcceptedAt": "2026-08-24T09:14:22.031Z",
  "acknowledgements": {
    "privacyPolicy": true,
    "termsOfUse": true,
    "knowledgeCentre": true
  }
}
```

**Deciding whether to show the onboarding form**:
`termsAcceptedAt` is null until onboarding is completed and holds a timestamp afterwards. It is the single field to check. `organization` is null when the user left it blank, which is allowed.

### `POST /api/users/onboarding`
- **Access**: Protected, reachable while gated
- Completes the onboarding form shown after a plan is selected. Name, email and country are captured at registration and are read-only on that form, so they are not accepted here.

**REQUEST BODY**
```json
{
  "role": "Cooperative Leader",
  "organization": "Green Valley Cooperative",
  "intendedUsage": "Tracking maize prices for our members",
  "acknowledgements": {
    "privacyPolicy": true,
    "termsOfUse": true,
    "knowledgeCentre": true
  }
}
```

**FIELD RULES**
| Field | Required | Rules |
|---|---|---|
| role | Yes | Must be one of the values listed below. Also accepted as `profession`. Capitalisation and spacing are forgiving, spelling is not. |
| intendedUsage | Yes | 10 to 2000 characters. |
| organization | No | Up to 191 characters. Omit it, or send null or an empty string, to leave it unset. |
| acknowledgements | Yes | An object with all three keys set to boolean true. The string `"true"` is rejected. |

**ACCEPTED ROLE VALUES**
- Farmer
- Cooperative Leader
- Extension Agent
- Policy Analyst
- Government Official
- NGO / Development Practitioner
- Researcher / Academic
- Agribusiness Professional
- Financial / Investment Analyst
- Consultant
- Student
- Journalist / Media Professional
- Technology / Data Professional
- Other

**ACKNOWLEDGEMENT KEYS**
| Key | Checkbox on the form |
|---|---|
| `privacyPolicy` | I've read and agree to the Privacy Policy. |
| `termsOfUse` | I've read and agree to the Terms of Use. |
| `knowledgeCentre` | I've reviewed the Knowledge Centre and understand Ask ADZA outputs include confidence indicators and are not professional advice. |

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "message": "Onboarding completed successfully",
  "user": {
    "id": "clx...",
    "email": "user@example.com",
    "name": "Jane Doe",
    "country": "Kenya",
    "organization": "Green Valley Cooperative",
    "profession": "Cooperative Leader",
    "intendedUsage": "Tracking maize prices for our members",
    "termsAcceptedAt": "2026-08-24T09:14:22.031Z",
    "acknowledgements": {
      "privacyPolicy": true,
      "termsOfUse": true,
      "knowledgeCentre": true
    }
  }
}
```

**UNTICKED BOXES (400)**
When acknowledgements are missing, the response names them so the exact checkboxes can be highlighted:
```json
{
  "error": "All required acknowledgements must be accepted",
  "missing": ["knowledgeCentre"]
}
```

**OTHER ERRORS**
- 400, A valid role / profession is required
- 400, Intended usage is required
- 400, Please describe your intended usage in at least 10 characters
- 400, Intended usage must be 2000 characters or fewer
- 400, Organization must be 191 characters or fewer
- 401, Missing or invalid token
- 404, User not found

**Safe to resubmit**: Calling this twice is not an error. A retry after a timeout, or a double-clicked submit button, updates the fields and returns 200. The original `termsAcceptedAt` is kept rather than moved forward.

### `PUT /api/users/me`
- **Access**: Protected, requires completed onboarding
- Updates the current user's profile. All fields are optional, but any supplied field must pass validation. Use this for later edits from a settings screen, not for onboarding itself.

**REQUEST BODY**
```json
{
  "name": "Jane Updated",
  "email": "updated@example.com",
  "password": "NewStrongPassword123",
  "organization": "Green Valley Cooperative",
  "role": "Agribusiness Professional",
  "intendedUsage": "Monitoring regional price trends"
}
```
The onboarding fields follow the same rules as on the onboarding endpoint. Sending `organization` as `null` or an empty string clears it.

**SUCCESS RESPONSE (200)**
```json
{
  "id": "clx...",
  "email": "updated@example.com",
  "name": "Jane Updated",
  "country": "Kenya",
  "organization": "Green Valley Cooperative",
  "profession": "Agribusiness Professional",
  "intendedUsage": "Monitoring regional price trends",
  "createdAt": "2026-04-10T08:00:00.000Z"
}
```
**Not editable here**: `termsAcceptedAt` and `acknowledgements` are a record of what the user accepted and cannot be changed through this endpoint. `country` remains set-once.

### `DELETE /api/users/me`
- **Access**: Protected, reachable while gated
- Deletes the current user account after identity re-confirmation. Email/password accounts confirm with their password; Google-only accounts confirm with a fresh Google ID token instead. At least one of `password` or `idToken` is required.
```json
{
  "password": "CurrentPassword123"
}
```
Google-only accounts (no password) send a fresh Google ID token instead: `{ "idToken": "<fresh-google-id-token>" }`. The frontend should re-trigger Google sign-in on the delete screen to obtain it. The token must belong to the same Google account, or deletion is refused.

**SUCCESS RESPONSE (200)**
```json
{
  "message": "Account deleted successfully"
}
```

**FAILURE RESPONSE (503)**
Returned when the subscription could not be cancelled with Stripe. The account is not deleted and billing is still active. Keep the user signed in and show the error message.
```json
{
  "error": "We could not cancel your subscription with our payment provider, so your account has not been deleted and your subscription is still active. Please try again in a few minutes, or contact support."
}
```

### `PATCH /api/users/country`
- **Access**: Protected, reachable while gated
- Sets the current user's country. Used mainly by Google users whose country is null right after sign-in (`profileComplete = false`). Country is set once and cannot be changed afterwards.
```json
{
  "country": "Kenya"
}
```
Accepts a country name or ISO code (case-insensitive; stored in canonical form, e.g. "usa" becomes "United States of America").

**SUCCESS RESPONSE (200)**
```json
{
  "success": true,
  "message": "Country set successfully",
  "user": {
    "id": "clx...",
    "email": "user@example.com",
    "name": "Jane Doe",
    "country": "Kenya",
    "createdAt": "2026-04-10T08:00:00.000Z"
  }
}
```
**Errors**: 400, A valid country is required. 400, Country is already set and cannot be changed.

### `GET /api/users/settings`
- **Access**: Protected, reachable while gated
- Gets the current user's settings.

**DEFAULT SETTINGS SHAPE**
```json
{
  "theme": "light",
  "notifications": true,
  "chatHistoryEnabled": true,
  "language": "en",
  "modelTemperature": 0.7,
  "exportFormat": "json"
}
```

### `PUT /api/users/settings`
- **Access**: Protected, reachable while gated
- Updates user settings by merging supplied values with existing settings. Reachable before onboarding so the theme toggle works on the onboarding page.
```json
{
  "theme": "dark",
  "notifications": false,
  "modelTemperature": 0.5,
  "exportFormat": "pdf"
}
```

**VALIDATION RULES**
| Field | Valid values |
|---|---|
| theme | `light`, `dark` |
| notifications | `boolean` |
| chatHistoryEnabled | `boolean` |
| language | `en`, `es`, `fr`, `de`, `pt`, `zh` |
| modelTemperature | number between 0 and 1 |
| exportFormat | `json`, `pdf`, `csv` |

---

## 6. Prompt APIs

### `GET /api/prompts`
- **Access**: Protected
- Returns extracted Q&A pairs from the authenticated user's chats.
```json
[
  {
    "id": "msg_1",
    "question": "How is food security changing?",
    "answer": "Food security trends show...",
    "chatId": "chat_1",
    "createdAt": "2026-04-10T08:00:00.000Z"
  }
]
```

---

## 7. Chat APIs

### `GET /api/chats?includeArchived=false`
- **Access**: Protected
- Returns the authenticated user's chats. `includeArchived` is optional and defaults to true; pass false to exclude archived chats.
```json
[
  {
    "id": "chat_1",
    "title": "How is maize production changing?",
    "category": "Government",
    "archived": false,
    "createdAt": "2026-04-10T08:00:00.000Z"
  }
]
```

### `GET /api/chats/:id`
- **Access**: Protected
- Returns a specific chat and all of its messages. Message records include the category/perspective used.
```json
{
  "id": "chat_1",
  "title": "How is maize production changing?",
  "category": "Government",
  "messages": [
    { "id": "msg_1", "role": "user", "content": "How is maize production changing?", "category": "Government" },
    { "id": "msg_2", "role": "assistant", "content": "Production is changing due to...", "category": "Government" }
  ]
}
```

### `POST /api/chats`
- **Access**: Protected
- Creates a new chat by sending the first user message and returning the AI response.
- **Requirement**: user must have an active or `past_due` subscription and remaining monthly usage credits.

**PERSPECTIVE RULES**
- Free and Integrated users may choose `Government`, `NGOs`, `Agribusinesses`, or `Farmers`.
- Single-perspective paid plans may only query their own perspective.
- Valid perspective values: `Government`, `NGOs`, `Agribusinesses`, `Farmers`.

**USAGE CREDIT LIMITS BY PLAN**
| Plan | Usage credits / month |
|---|---|
| Free | 5 |
| Farmers | 50 |
| Government | 200 |
| NGOs | 400 |
| Agribusinesses | 800 |
| Integrated | Unlimited (fair use) |

Usage credits are token-weighted rather than fixed message counts. Short requests may allow more messages, while token-heavy requests may reach the monthly limit sooner. The frontend displays the returned usage percentages instead of estimating remaining queries.

**REQUEST BODY**
```json
{
  "message": "How is maize production changing?",
  "perspective": "Government"
}
```

**SUCCESS RESPONSE (201)**
```json
{
  "id": "chat_1",
  "title": "How is maize production changing?",
  "category": "Government",
  "userId": "clx...",
  "createdAt": "2026-04-10T08:00:00.000Z",
  "messages": [
    { "id": "msg_1", "role": "user", "content": "...", "category": "Government" },
    { "id": "msg_2", "role": "assistant", "content": "...", "category": "Government" }
  ],
  "usage": {
    "usageCreditsUsed": 1.366,
    "usageCreditsLimit": 5,
    "usageCreditsRemaining": 3.634,
    "usagePercent": 27,
    "remainingPercent": 73,
    "isUnlimited": false
  }
}
```

**ASSISTANT MESSAGE CITATIONS**
Each assistant message includes a metadata object containing a citations array of the sources used for the answer. The answer text references them with inline markers such as `[3]` that match each citation's `id`.
```json
"metadata": {
  "citations": [
    { "id": 3, "kind": "academic", "text": "Author (2023). Journal, DOI ...", "url": "https://doi.org/..." }
  ]
}
```

**ANSWER CONFIDENCE**
Every assistant message also carries an `acf` object describing how much evidence supports the answer. `band` is one of `very_strong`, `strong`, `moderate`, `limited`, `low`, `no_evidence`, and `score` runs from 0 to 100. Use `band_label` and `explanation` for display.
```json
"acf": {
  "band": "strong",
  "band_label": "Strong confidence",
  "score": 78,
  "explanation": "Multiple independent sources agree on the trend."
}
```

**DOWNLOADABLE EXPORTS**
Agribusinesses and Integrated answers may include an `artifacts` array when the user asked for an export such as a CSV, chart, DOCX or PDF.
```json
"artifacts": [
  {
    "id": "art_7f3a",
    "kind": "csv",
    "filename": "kenya-maize-prices.csv",
    "mime_type": "text/csv",
    "summary": "Monthly maize prices, Kenya, 2020-2025",
    "citation_ids": [1],
    "byte_size": 20480
  }
]
```

### `POST /api/chats/:id/messages`
- **Access**: Protected
- Adds a new message to an existing chat and returns the updated chat with usage.
- Perspective fallback: for Free and Integrated users, if perspective is omitted, the backend uses the most recent message category in that chat.
```json
{
  "message": "Can you summarize this by region?",
  "perspective": "Government"
}
```
**Errors**: 429, Monthly usage-credit limit reached; response includes the `usage` object. 403, Single-perspective paid user requested another perspective.

### `PATCH /api/chats/:id`
- **Access**: Protected
- Updates a chat title.
```json
{
  "title": "Regional maize production summary"
}
```

### `POST /api/chats/:id/archive`
- **Access**: Protected
- Archives a chat.

### `POST /api/chats/:id/unarchive`
- **Access**: Protected
- Restores an archived chat.

### `POST /api/chats/:id/share`
- **Access**: Protected
- Generates a public share link for a chat.
```json
{
  "message": "Chat shared successfully",
  "shareToken": "chat1234-abcd1234abcd1234",
  "shareLink": "https://api.askadza.com/api/chats/share/..."
}
```

### `POST /api/chats/:id/unshare`
- **Access**: Protected
- Revokes the public share link for a chat.

### `GET /api/chats/share/:shareToken`
- **Access**: Public
- Returns a shared chat without requiring authentication. Messages expose citations and acf inside metadata (artifacts and feedback are removed).

### `DELETE /api/chats/:id`
- **Access**: Protected
- Deletes a chat and its messages.

### `POST /api/chats/messages/:messageId/feedback`
- **Access**: Protected
- Records a thumbs up (1) or thumbs down (0) on an AI answer.
```json
{
  "score": 1,
  "comment": "Optional note, maximum 500 characters"
}
```

**SUCCESS RESPONSE (200)**
```json
{
  "message": "Feedback recorded",
  "feedback": {
    "score": 1,
    "comment": null,
    "submittedAt": "2026-08-17T09:20:00.000Z"
  }
}
```

### `GET /api/chats/messages/:messageId/artifacts/:artifactId/download`
- **Access**: Protected
- Downloads an export attached to an AI answer (returns 302 redirect to file).
- Errors: 404, Artifact not found. 410, The download has expired.

---

## 8. Subscription APIs

### `GET /api/subscriptions/plans?currency=KES`
- **Access**: Public
- Returns all subscription plans, usage-credit limits, features, USD prices, billing options, and optional approximate local-currency display prices.
- `currency` query parameter is optional (defaults to USD). Supports 3-letter currency codes (e.g. KES, NGN, UGX, TZS, GHS, ZAR, XOF, XAF).

**PRICE MATRIX (USD)**
| Plan | Monthly | Quarterly | Yearly |
|---|---|---|---|
| Farmers | $2.99 | $8.07 | $29.90 |
| Government | $9.99 | $26.97 | $99.90 |
| NGOs | $14.99 | $40.47 | $149.90 |
| Agribusinesses | $24.99 | $67.47 | $249.90 |
| Integrated | $39.99 | $107.97 | $399.90 |

### `POST /api/subscriptions/select`
- **Access**: Protected, reachable while gated
- Selects a plan and billing frequency. Free activates immediately; paid plans create a pending subscription that must be paid.
```json
{
  "planType": "Farmers",
  "billingFrequency": "quarterly"
}
```

### `GET /api/subscriptions/current`
- **Access**: Protected, reachable while gated
- Returns current subscription with plan details, billing information, query count, usage-credit percentages, and `isActive` flag.

### `GET /api/subscriptions/is-active`
- **Access**: Protected, reachable while gated
- Returns `{ "isActive": true }` if user has active or `past_due` subscription.

---

## 9. Payment APIs

### `POST /api/payments/create-intent`
- **Access**: Protected, reachable while gated
- Creates Stripe payment details for a pending paid subscription.

**SUCCESS RESPONSE (200)**
```json
{
  "message": "Payment intent created",
  "status": "requires_payment",
  "requiresPayment": true,
  "stripeCustomerId": "cus_123",
  "stripeSubscriptionId": "sub_123",
  "clientSecret": "pi_123_secret_abc",
  "paymentIntentId": "pi_123",
  "publishableKey": "pk_test_123"
}
```

**ALTERNATIVE RESPONSE (200), NO PAYMENT REQUIRED**
```json
{
  "message": "Subscription activated from your existing Stripe balance",
  "status": "activated",
  "requiresPayment": false,
  "stripeCustomerId": "cus_123",
  "stripeSubscriptionId": "sub_123",
  "subscription": { },
  "publishableKey": "pk_test_123"
}
```

### `POST /api/payments/confirm`
- **Access**: Protected, reachable while gated
```json
{
  "paymentIntentId": "pi_123"
}
```

### `POST /api/payments/cancel`
- **Access**: Protected
- Cancels a subscription. Active subscriptions cancel at period end; `past_due` cancel immediately.
```json
{
  "message": "Subscription scheduled to cancel...",
  "cancellation": {
    "cancelAtPeriodEnd": true,
    "expiresAt": "2026-05-10T08:00:00.000Z"
  }
}
```

### `POST /api/payments/upgrade`
- **Access**: Protected, reachable while gated
- Changes subscription plan and/or billing frequency using server-side pricing and Stripe proration.
```json
{
  "planType": "Farmers",
  "billingFrequency": "yearly"
}
```

### `POST /api/payments/webhooks/stripe`
- **Access**: Public (verified via `stripe-signature` header)

---

## 10. Authentication Header

Use this header on all protected routes:
```
Authorization: Bearer <your-jwt-token>
```

---

## 11. Protected Routes Reference

| Method | Route | Before onboarding |
|---|---|---|
| POST | `/api/auth/logout` | Open |
| GET | `/api/users/me` | Open |
| POST | `/api/users/onboarding` | Open |
| PATCH | `/api/users/country` | Open |
| PUT | `/api/users/me` | Blocked |
| DELETE | `/api/users/me` | Open |
| GET | `/api/users/settings` | Open |
| PUT | `/api/users/settings` | Open |
| GET | `/api/prompts` | Blocked |
| GET | `/api/chats` | Blocked |
| GET | `/api/chats/:id` | Blocked |
| POST | `/api/chats` | Blocked |
| POST | `/api/chats/:id/messages` | Blocked |
| PATCH | `/api/chats/:id` | Blocked |
| POST | `/api/chats/:id/archive` | Blocked |
| POST | `/api/chats/:id/unarchive` | Blocked |
| POST | `/api/chats/:id/share` | Blocked |
| POST | `/api/chats/:id/unshare` | Blocked |
| DELETE | `/api/chats/:id` | Blocked |
| POST | `/api/chats/messages/:messageId/feedback` | Blocked |
| GET | `/api/chats/messages/:messageId/artifacts/:artifactId/download` | Blocked |
| POST | `/api/subscriptions/select` | Open |
| GET | `/api/subscriptions/current` | Open |
| GET | `/api/subscriptions/is-active` | Open |
| POST | `/api/payments/create-intent` | Open |
| POST | `/api/payments/confirm` | Open |
| POST | `/api/payments/upgrade` | Open |
| POST | `/api/payments/cancel` | Blocked |

---

## 12. Notes for Frontend Integration

- **Onboarding**: After a plan is chosen, show the onboarding form and submit it to `POST /api/users/onboarding`. Until it is completed, protected routes return 403 with `code: "ONBOARDING_REQUIRED"`. Catch that code and redirect to the onboarding page. `termsAcceptedAt` on `GET /api/users/me` indicates whether onboarding is complete (null until then).
- **Subscription plans**: Use `GET /api/subscriptions/plans?currency=<CODE>` to render monthly, quarterly, and yearly choices with optional local-currency estimates. USD price is the source price.
- **Payment flow**: Call `/api/subscriptions/select` before `/api/payments/create-intent`. Use `/api/payments/upgrade` for active users. Free activates immediately.
- **Chat access**: Requires active or `past_due` subscription and remaining monthly usage credits. Free and Integrated subscribers can choose any perspective; single-perspective plans query only their own perspective.
- **Confidence & Artifacts**: Display `metadata.acf` as confidence indicator (`band_label`, `score`, `explanation`). Download artifacts via `/api/chats/messages/:messageId/artifacts/:artifactId/download`.
