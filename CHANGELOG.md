# Changelog

## 1.4.0

- One source of truth for the AQI scale, band colours and Open-Meteo requests, shared by server and browser.
- Shared numeric helpers replace five copies of rounding code; no `any` types remain.
- Server validates its own upstream air data with the same bounded schema as browser-supplied data.
- Stylesheet split into five focused files.

## 1.3.0

- Refactored into small, single-purpose modules (AI writer, plan assembly, impact, HTTP client, request coalescing,
  places, conditions, middleware, declarative API routes, browser controller modules).
- Shared JSDoc domain types, with the profile type inferred from the Zod schema; fully strict TypeScript checking (including `noImplicitAny`) on server and browser code, with the UI typed against the server's plan shape.
- Stricter ESLint (complexity, function and file length, async and parameter rules).
- CSP now enforces Trusted Types and denies workers, frames and media. Added CodeQL and Dependabot.

## 1.2.0

- "Use my location" shows the city name (Nominatim, rounded to ~1 km, cached and rate-limited).
- Home size in m² or sq ft.
- Upstream resilience: one retry, weather treated as optional, and a browser fallback that fetches open air data
  when the server's own requests are refused.
- Service outages shown as a "try again" notice rather than a form error.

## 1.1.0

- What-if simulator: toggle any action and the whole-plan impact recalculates.
- WHO-guideline multiples and AQLI life-expectancy framing, smog-emergency mode, printable checklist.
- Advice in seven languages, with `lang` tags on AI text.
- Gemini model fallback and request coalescing.

## 1.0.0

- First release: live AQI and forecast, physics-based exposure model, three pillars of personalised actions, family
  checklist, community ideas and chat.
