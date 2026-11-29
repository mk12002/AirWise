# Contributing

Thanks for helping families breathe cleaner air. This project is small on purpose, so a few conventions keep it that
way.

## Setup

```bash
npm ci
cp .env.example .env   # add GEMINI_API_KEY to enable AI wording (optional)
npm run dev            # http://localhost:8080
```

Node 22 or newer is required (`.nvmrc`).

## Before you open a pull request

```bash
npm run check
```

This runs ESLint, Prettier, the TypeScript checker (fully `strict`, including `noImplicitAny`, on JSDoc-typed JavaScript; the browser code is checked against the server's real response types), the test suite with coverage
gates, and `npm audit`. CI runs the same command on Node 22 and 24, and CodeQL scans every push.

## Ground rules

- **The model calculates, the AI explains.** Numbers shown to users come from `src/services/exposure.js` and
  `impact.js`, never from Gemini. AI output is schema-constrained (`geminiSchemas.js`) and re-validated.
- **Validate at the edge.** Every API input has a Zod schema in `src/validation.js`; routes are declared in
  `src/routes/api.js` and all go through the same validation and error path.
- **No HTML strings in the UI.** Build DOM with `h()`/`svg()` from `public/js/dom.js`. The CSP enforces Trusted Types,
  so `innerHTML` and friends will fail in the browser.
- **Small, focused modules.** ESLint caps complexity at 10, functions at 60 lines and files at 300 lines.
- **Accessibility is a feature.** New UI must pass the axe checks in `tests/ui.test.js` and work by keyboard alone.
- **Tests for behaviour.** Add a test with every change; the end-to-end controller tests in
  `tests/controller.test.js` are the best place for UI flows.

## Project layout

See the "Project structure" section of the [README](README.md#project-structure).
