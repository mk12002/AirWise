# 🌫️ AirWise: Family Clean-Air Assistant

A Generative-AI assistant that helps **families and communities get through severe winter smog**. You tell it where you
live and how your household runs. AirWise then reads the **live air-quality forecast**, finds the **cleanest hours**
to go outside, and ranks **low-emission routines, budget-tiered indoor air hacks and cleaner swaps** by how much they
cut your family's exposure. Every recommendation comes with a **quantified impact** (PM2.5 exposure, inhaled dose,
cigarette equivalents, CO2) that **Google Gemini explains in plain language**.

Built for PromptWars Challenge 6: Urban Air Quality Assistant.

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)
· 121 tests (incl. end-to-end controller tests) · 100% line and function coverage, 93% branch · fully strict TypeScript checking (`strict` + `noImplicitAny`) on every file, 0 errors · 0 axe-core WCAG 2.2 AA violations (jsdom + real Chrome, light and dark, colour contrast included) · 0 npm audit vulnerabilities

| Challenge requirement                                        | How AirWise delivers it                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Context-aware hyper-personalisation**                      | City search or **"use my location"** (named automatically, e.g. "Pune, Maharashtra, India") pulls **live AQI, PM2.5, PM10, NO2, wind, temperature and a 24-hour hourly forecast** (Open-Meteo / CAMS). The household profile covers adults, children, older adults, asthma/heart conditions, pregnancy, commute mode and distance, home size (**m² or sq ft**), ventilation, cooking fuel, heating, purifiers, incense, smoking, exercise habits, budget and free-text notes.                 |
| **Low-emission daily routines**                              | The cleanest and worst **2-hour daytime windows** come from the hourly forecast, so you know when to move workouts, errands, outdoor play and window-airing. Also covers carpooling, switching off when idling, and cutting standby power.                                                                                                                                                                                                                                                    |
| **Indoor air quality hacks (budget-tiered)**                 | Grouped **Free → Low cost → Medium → Investment**: wet mopping, pausing incense, capturing kitchen smoke, sealing drafts, a DIY box-fan + MERV-13 cleaner, a sized HEPA purifier, smart purifier scheduling and filtered fresh air. It also busts the "plants clean the air" myth.                                                                                                                                                                                                            |
| **Sustainable alternatives**                                 | Metro, bus or cycling vs. car; EV; induction vs. gas or biomass; wood or kerosene → LPG; angithi → electric heating; "heat people, not rooms"; swapping aerosol sprays for simple cleaners.                                                                                                                                                                                                                                                                                                   |
| **Quantified impact explanations**                           | A physics-based exposure model computes every number: _"−34% PM2.5 for your child (75 → 50 µg/m³)", "1,236 µg less smog inhaled by the family each day", "77 kg CO2 saved / month"_. Each member's exposure is shown before and after, **as a multiple of the WHO guideline**, as **cigarette equivalents** and as **life expectancy gained if sustained** (Air Quality Life Index). There is also a "free actions only" scenario. Gemini explains _why_ each action matters for this family. |
| **What-if simulator ("the direct impact of their choices")** | Every action card has an **Add to my plan / In my plan** toggle. Removing or adding actions recalculates the whole-plan impact live, so families can see exactly what each choice is worth before they commit. Selections are saved on the device.                                                                                                                                                                                                                                            |
| **Community & family focus**                                 | A **family checklist** for today (tickable, saved on the device) assigned to Everyone, Kids, Grandparents or the Commuter at real forecast times. A **kid-friendly alert** to read out at breakfast. **Neighbourhood ideas** (carpool boards, filter bulk-buys, no-idling school gates, reporting garbage burning) and a **one-click air alert message** to paste into the building or school group.                                                                                          |
| **Conversational follow-ups**                                | **Ask AirWise** answers questions such as _"Is it safe for grandpa to walk at 6 am tomorrow?"_ using the live forecast and your profile, and suggests follow-up questions.                                                                                                                                                                                                                                                                                                                    |
| **Severe-smog & inclusive by design**                        | **Smog-emergency mode** at AQI 301+ (clean room, N95s, postpone outings). **Advice in 7 languages** (English, Hindi, Urdu, Bengali, Punjabi, Chinese, Spanish), with AI text tagged by `lang` for screen readers. A **printable fridge checklist**. Works without AI: if Gemini is overloaded it **fails over to a second model**, then to templates.                                                                                                                                         |

## Screenshots

These show real output for the demo family in New Delhi (live CAMS data, Gemini `gemini-3.5-flash-lite`).

| Live air & 24-hour forecast                                                                                                | Plan impact                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![AQI dial, pollutant readings, kid alert and hourly PM2.5 chart with best and worst windows](docs/screenshots/02-air.jpg) | ![Per-member exposure before and after, cigarette equivalents, CO2 saved](docs/screenshots/03-impact.jpg) |
| **Indoor hacks by budget**                                                                                                 | **Cleaner swaps**                                                                                         |
| ![Indoor actions grouped Free, Low cost, Medium with measured impact chips](docs/screenshots/05-indoor.jpg)                | ![Commute, induction and heating swaps with CO2 and exposure impact](docs/screenshots/06-swaps.jpg)       |
| **Family checklist**                                                                                                       | **Ask AirWise**                                                                                           |
| ![Tickable checklist assigned to kids, grandparents and adults at forecast times](docs/screenshots/07-family.jpg)          | ![Chat answering whether grandpa can walk at 6 am](docs/screenshots/09-chat.jpg)                          |
| **Advice in Hindi, with the what-if toggles**                                                                              | **Household form**                                                                                        |
| ![Indoor hacks explained in Hindi with Add to my plan toggles](docs/screenshots/10-hindi.jpg)                              | ![Household profile form](docs/screenshots/01-form.jpg)                                                   |

---

## Architecture

```mermaid
flowchart LR
  UI[Browser<br/>vanilla ES modules] -- POST /api/plan --> API
  UI -- POST /api/chat --> API
  UI -- POST /api/simulate<br/>(what-if) --> API
  UI -- GET /api/geocode<br/>/api/reverse-geocode --> API
  subgraph Server [Node.js / Express 5]
    API[Routes<br/>Zod validation<br/>rate limit + Helmet CSP] --> ADV[Advisor]
    ADV --> AIR[Air data client<br/>+ TTL cache]
    ADV --> WIN[Forecast windows]
    ADV --> ACT[Action catalogue]
    ACT --> EXP[Exposure & CO2 model<br/>mass balance, dose]
    ADV --> G[Gemini client<br/>2 parallel structured calls<br/>primary → fallback model]
    ADV --> F[Template fallback]
  end
  AIR --> OM[(Open-Meteo<br/>air quality + weather + geocoding)]
  AIR --> OSM[(OpenStreetMap Nominatim<br/>names 'use my location')]
  G --> Gemini[(Google Gemini API)]
```

**The key design decision: the model calculates, the AI explains.** LLMs are good at empathy and local context but
unreliable with numbers. So:

1. **Live data**: [`airData.js`](src/services/airData.js) fetches current readings and a 24-hour hourly forecast,
   cached per ~1 km grid cell for 10 minutes. [`windows.js`](src/services/windows.js) finds the cleanest and worst
   daytime windows.
2. **Exposure model**: [`exposure.js`](src/services/exposure.js) applies a standard indoor mass balance
   `C_in = (P·a·C_out + G) / (a + k + CADR/V)` and a closed-bedroom zone. It then weights time spent in the bedroom,
   the rest of the home, outdoors and on the commute, using breathing rates for each age group.
   See **[docs/methodology.md](docs/methodology.md)** for every constant and its source.
3. **Actions as model changes**: each item in [`actions.js`](src/services/actions.js) is a set of `mods` (for
   example `{ bedroomCadr: 300 }` or `{ cookingFuel: 'induction' }`). The model runs before and after, so impact is
   a real difference. Actions are filtered by applicability and budget. Anything that would _raise_ exposure (such as
   sealing drafts in a home that burns incense) is dropped.
4. **Gemini personalises**: two **parallel** calls with **structured output** (`responseJsonSchema`, with action ids
   as a per-request enum) return priorities and "why it matters" text for each action, plus the headline, kid alert,
   checklist, community ideas and health notes, in the family's chosen language. Splitting the work keeps a full plan to about 5–12 s. Output is
   re-validated with Zod: unknown ids are dropped, over-long text is truncated, and unknown enums fall back.
5. **Whole-plan impact** merges all mods (strongest purifier, cleanest fuel, and so on) and runs the model once
   more, so overlapping actions are never double-counted.
6. **What-if simulation**: `POST /api/simulate` reruns step 5 for whichever actions the family toggles. It is pure
   maths on cached air data (no AI call, about 5 ms), so the impact card updates as they click.
7. **Graceful degradation**: an overloaded or slow primary model fails over to `GEMINI_FALLBACK_MODEL`. Each attempt
   gets half the time budget, so one hung call can't use up the deadline. With no key or no usable output, each part
   falls back to template text built from the same numbers. Upstream calls retry a brief blip once, and a weather
   outage only removes wind and temperature. If the server's own requests are refused (free cloud hosts share IP
   addresses, which can hit the provider's per-IP limits), the server replies `502 AIR_UNAVAILABLE`, and the browser
   fetches the same open Open-Meteo data itself and sends it along. The server validates every value, runs the same
   model on it and never caches it. Only if both fail does the family see a friendly "try again" notice, never a
   stack trace.

### Project structure

Every module has one job; ESLint keeps functions under 60 lines and complexity under 10.

```
server.js                    Entry point (config → air client → Gemini → advisor → app)
src/
  app.js                     Express composition: security, request context, rate limits, routes, errors
  config.js                  Env parsing with safe defaults
  constants.js               Emission factors, ventilation, sources, breathing rates, health constants
  types.js                   Shared JSDoc domain types (profile inferred from the Zod schema)
  utils/math.js              Rounding, percentages, clamping and means used across the model
  validation.js              Zod schemas: profile, live air data, chat, simulate, query strings
  middleware/                security.js (CSP + Trusted Types), requestContext.js, rateLimits.js, errorHandler.js
  routes/api.js              Declarative, validated routes: /health /geocode /reverse-geocode /air /plan /simulate /chat
  services/
    advisor.js               Orchestration: analysis → AI wording → plan; what-if; chat
    aiWriter.js              The only Gemini caller: two parallel structured calls + chat, template-safe
    planAssembly.js          Pillars, family content and the API plan shape
    impact.js                Whole-plan impact, WHO multiples, AQLI life expectancy
    actionCatalogue.js       The 24 actions (data): when each applies and which model mods it represents
    actions.js               Action evaluation, ranking and mod merging
    exposure.js              Indoor mass balance, personal exposure, dose, CO2
    conditions.js            Open-Meteo payload normalisation
    airData.js               Air, weather and place client (Open-Meteo + Nominatim)
    http.js, coalesce.js     Upstream JSON with timeout + retry; cache with request coalescing
    places.js, windows.js    Place mapping; cleanest / worst daytime windows
    aqi.js                   EPA PM2.5 → AQI, bands, kid messages, emergency steps
    prompts.js               System prompts + tagged, injection-safe prompt builders
    geminiSchemas.js         Response JSON schemas + lenient Zod parsers
    gemini.js                Gemini client (per-attempt deadline, retry, fallback model)
    fallback.js              Template wording when AI is unavailable
    cache.js, errors.js      TTL/LRU cache; UpstreamError
public/
  index.html                 Page shell: semantic landmarks, labelled form, tabs, live regions
  css/                       base, forms, results, panels, preferences (reduced motion, print)
  js/main.js                 Entry: wires controls to controller modules, restores the session
  js/controller/             state, location, plan, simulate (what-if), chat, views
  js/panels/                 air, forecast, impact, actions, pillars, family, chat
  js/shared/airScale.js      Shared by server and browser: AQI scale + colours, Open-Meteo requests
  js/render.js, form.js, tabs.js, dom.js, api.js, storage.js, labels.js, types.js
tests/                       node:test suites: model, advisor, API, Gemini, support, UI + axe, browser units,
                             end-to-end controller
docs/methodology.md          Model equations, constants and sources
```

## Running locally

Requires Node 22 or later.

```bash
npm install
cp .env.example .env        # add GEMINI_API_KEY (free at https://aistudio.google.com/apikey)
npm start                   # http://localhost:8080
```

Without a key, AirWise still works fully in template mode: live data, every number and every action stay the same;
only the wording is generic.

| Variable                              | Default                 | Purpose                                                           |
| ------------------------------------- | ----------------------- | ----------------------------------------------------------------- |
| `GEMINI_API_KEY`                      | –                       | Enables Gemini explanations and chat                              |
| `GEMINI_MODEL`                        | `gemini-3.5-flash-lite` | Any Gemini model with structured output                           |
| `GEMINI_FALLBACK_MODEL`               | `gemini-3.1-flash-lite` | Used when the primary is overloaded or slow (`none` disables it)  |
| `AI_TIMEOUT_MS` / `AI_THINKING_LEVEL` | `40000` / `LOW`         | Total AI budget per call (split across attempts), reasoning depth |
| `AIR_TIMEOUT_MS`                      | `8000`                  | Open-Meteo timeout                                                |
| `RATE_LIMIT_PER_MINUTE`               | `20`                    | Per-IP limit on data and AI endpoints                             |
| `CACHE_TTL_MS`                        | `600000`                | Air-data and plan cache                                           |

## Quality

```bash
npm run check   # lint + format + typecheck + tests with coverage gates + npm audit
```

- **Testing**: 121 tests in 10 suites:
  - **Model**: exposure physics (mass balance, purifier zones, the condition under which sealing helps), AQI
    breakpoints, forecast windows, action rules and budget filters.
  - **Advisor**: AI merge, partial and total AI failure, the what-if simulator, WHO/AQLI framing, emergency mode,
    language tagging, prompt-injection framing, caching and request coalescing.
  - **HTTP stack**: validation, 400/413/415/429/502, 500 hygiene and security headers.
  - **Gemini client**: retries, fallback model, timeouts.
  - **UI**: rendering, XSS, `lang` attributes, toggles and keyboard tabs in jsdom.
  - **End-to-end controller tests**: the real `index.html` and `main.js` run in jsdom against the real advisor,
    covering search, geolocation with place naming, m²/sq ft conversion, outage retry, the browser air-data fallback, plan, what-if, checklist, print, copy, chat, errors and session restore.
  - **Browser units**: storage resilience, the direct Open-Meteo fallback, impact chips and DOM helpers.
  - **Shared modules**: the AQI scale and Open-Meteo requests shared by server and browser, numeric helpers, and
    rejection of malformed upstream data.

  Coverage gates are 99% lines, 90% branches and 99% functions; current figures are 100%, 93% and 100%.

- **Accessibility**: axe-core audits the form and every rendered panel against WCAG 2.2 AA in the test suite. They
  were also audited in real Chrome in light and dark themes with colour contrast enabled, with 0 violations. The page
  has a skip link, labelled fields, the WAI-ARIA tabs pattern (arrow, Home and End keys), `aria-pressed` toggles,
  live regions for chat, status and impact recalculation, an error summary that links to each field, a chart with a
  text alternative plus a data table, `lang` on AI text in other languages, 44 px touch targets, visible focus, dark
  mode, reduced-motion support and a print stylesheet.
- **Security**: see [SECURITY.md](SECURITY.md). It covers the strict CSP with Trusted Types, the server-only key,
  text-node rendering, tagged untrusted input, schema-constrained AI output, bounded validation of browser-supplied
  air data, enum-only language selection, rate limits, no stored personal data, and CodeQL + Dependabot in CI.
- **Efficiency**: two parallel AI calls, a model fallback within a fixed deadline, coalesced concurrent upstream
  requests, cached air data and plans, a debounced what-if simulator with no AI cost, compression, and a
  dependency-free frontend (no framework, no build step).

## Deploy

- **Render**: New + → Blueprint → select this repo ([`render.yaml`](render.yaml)), then set `GEMINI_API_KEY`.
- **Docker / Cloud Run**: `docker build -t airwise . && docker run -p 8080:8080 -e GEMINI_API_KEY=… airwise`

## Limitations

The impact figures come from a model for **comparing options**, not a measurement of your home. CAMS data is about
11 km resolution, so busy streets can be worse. AirWise is not medical advice.

## License

MIT
