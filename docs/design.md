# Design system — "Field ledger"

> **Note:** the chat screen (`app/chat/[id].tsx`) and its sidebar now follow an exact reference
> design supplied directly by the product owner — dark-first, "Ask ADZA" branding, description
> cards per perspective, pill composer — which takes precedence over the from-scratch direction
> below for that screen. Auth/onboarding/settings still use the tokens below unchanged. The app's
> navigation also diverges from `CLAUDE.md` §3's tab-bar structure: there is no bottom tab bar —
> the chat screen is the app's home, and Settings/chat history are reached through a hamburger
> sidebar (`ChatDrawer`), matching Claude/ChatGPT's mobile IA per explicit direction.

Audience: policy analysts, NGO programme staff, agribusiness operators, farmer co-op leads
across Africa — largely mid-range Android, outdoor light, patchy connectivity. Optimise for
legibility in bright sunlight and one-handed use, not simulator aesthetics.

Direction: the product's core act is turning a question into an *evidence-backed, cited*
answer. The visual language leans into that — a field notebook / evidence ledger, not a
generic chat-app skin. Explicitly avoided: cream+serif+terracotta, near-black+acid-green,
broadsheet hairline rules.

## Tokens

Defined in `constants/theme.ts`, light is the default (outdoor legibility), dark follows
`prefers-color-scheme` / system setting.

| Token | Light | Dark | Use |
|---|---|---|---|
| `ink` | `#1C2321` | `#EDEFEE` | Primary text |
| `paper` | `#FFFFFF` | `#14181A` | Background |
| `paperMuted` | `#F3F3F1` | `#1C2224` | Cards, inputs |
| `field` | `#2F6F4E` | `#4C9873` | Primary — CTAs, active states, growth/positive |
| `ledger` | `#1F3B4D` | `#6C93AC` | Secondary — links, government/authority tone |
| `harvest` | `#E1A339` | `#E1A339` | Accent, used **sparingly**: usage meter fill, active perspective card border |
| `signal` | `#B3261E` | `#E5847C` | Errors only |
| `border` | `#E2E1DC` | `#2A3134` | Card/input borders, citation index chips — no hairline rules elsewhere |

**Light mode is plain white (2026-07 update)**, not the earlier cream (`#F7F4EC`) — direct
feedback that a warm/tinted background read as dated rather than clean. `paperMuted`/`border`
were desaturated to match (light neutral grays instead of tan) so the white background doesn't
clash with them.

All body text pairings verified ≥ 4.5:1 (`ink` on `paper`/`paperMuted` is ~19:1 in light mode
now). UI-only elements (focus rings, borders) target the 3:1 non-text minimum. Re-check with
`(L1+0.05)/(L2+0.05)` before changing any token.

## Type

- **Display / body:** Manrope (`@expo-google-fonts/manrope`) — humanist geometric, wide
  language coverage. Weights loaded: 500 (body), 700 (headings/buttons).
- **Utility / data:** IBM Plex Mono (`@expo-google-fonts/ibm-plex-mono`) — citation numbers,
  usage percentages, currency figures, credit counts. Weight: 500.
- Loaded once via `expo-font` behind the splash-screen hold in `app/_layout.tsx`.
- Base body size 17pt; never below 15pt. Dynamic type / font scaling honoured (no fixed
  `lineHeight` without a matching scalable `fontSize`).

## Signature element

The usage meter fill and the active perspective card border render in `harvest` — the one place
amber appears; everywhere else stays disciplined `ink`/`paper`/`field`/`ledger`.

**Citation markers (2026-07 update):** no longer amber — feedback was that a bright accent-colour
pill on every inline citation read as loud and cramped rather than modern. They now render as
small neutral `border`-filled index chips (`ink` text, IBM Plex Mono, ~13pt) both inline in
message text (`components/chat/MarkdownText.tsx`) and as the numbered badge in the Sources sheet
(`components/ui/Badge.tsx`) — closer to how current AI chat products (ChatGPT/Claude/Perplexity)
present footnote-style citation numbers: quiet until tapped, not a bold accent.

Primary CTA buttons (including the composer's send button and the sidebar's "New chat" action)
use `field` fill with white text; `outline` actions use `field` text/border, `danger` actions use
`signal` fill.

## Layout & motion

- Cards (`paperMuted` fill + `border` 1px + 12px radius) replace hairline dividers as the
  primary separation device.
- Touch targets ≥ 44pt, primary actions 52–56pt.
- Motion is minimal regardless (colour/border transitions only, no transform/scale), and every
  transition is wrapped so `AccessibilityInfo.isReduceMotionEnabled` disables it.
- No colour-only signalling: correct/incorrect and error states always pair with text/icon,
  colour is reinforcement only.
