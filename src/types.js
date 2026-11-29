/*
 * Shared JSDoc types for the domain model. Type-only module: it exports no
 * runtime values. The profile types are inferred from the Zod schemas, so the
 * validated request and the types the model uses can never drift apart.
 */

/** @typedef {import('zod').infer<typeof import('./validation.js').profileSchema>} Profile */
/** @typedef {Profile['location']} Location */
/** @typedef {Profile['household']} Household */
/** @typedef {Profile['home']} Home */
/** @typedef {import('zod').infer<typeof import('./validation.js').liveAirSchema>} LiveAir */

/** @typedef {'free' | 'low' | 'medium' | 'high'} BudgetTier */
/** @typedef {'adult' | 'child' | 'elderly'} GroupId */
/** @typedef {'routine' | 'indoor' | 'swap'} PillarId */

/**
 * One forecast hour.
 * @typedef {object} HourlyPoint
 * @property {string} time         local ISO hour, e.g. "2026-11-18T14:00"
 * @property {number} hour         0–23
 * @property {number} pm25         µg/m³
 * @property {number} aqi          US AQI
 * @property {number | null} windKmh
 */

/**
 * Normalised live conditions for one location.
 * @typedef {object} Conditions
 * @property {string} source       "open-meteo", or "open-meteo-browser" for browser-fetched data
 * @property {string} timezone
 * @property {string} observedAt
 * @property {{aqi: number, band: string, pm25: number | null, pm10: number | null, no2: number | null,
 *             o3: number | null, co: number | null, temperatureC: number | null, humidity: number | null,
 *             windKmh: number | null}} current
 * @property {number} avgPm25      mean PM2.5 over the next 24 forecast hours
 * @property {HourlyPoint[]} hourly
 */

/**
 * A contiguous daytime forecast window.
 * @typedef {{start: string, label: string, pm25: number, aqi: number}} ForecastWindow
 */

/** @typedef {{best: ForecastWindow | null, worst: ForecastWindow | null, spreadPct: number}} Windows */

/** Outdoor air inputs to the exposure model. */
/** @typedef {{avgPm25: number, exercisePm: number}} AirSummary */

/**
 * Everything an action's `applies`/`mods` rules may read.
 * @typedef {{profile: Profile, best: ForecastWindow | null, air: AirSummary}} ActionContext
 */

/**
 * Computed before/after metrics for one action or scenario.
 * @typedef {object} ActionMetrics
 * @property {string} group              household group that benefits most
 * @property {number} beforeUgM3
 * @property {number} afterUgM3
 * @property {number} pctReduction
 * @property {number} doseSavedUgPerDay
 * @property {number} co2KgPerMonth
 */

/**
 * An applicable, affordable action with its computed impact.
 * @typedef {object} EvaluatedAction
 * @property {string} id
 * @property {PillarId} pillar
 * @property {BudgetTier} tier
 * @property {string} title
 * @property {string[]} steps
 * @property {string} why
 * @property {import('./services/exposure.js').Mods} mods
 * @property {ActionMetrics} metrics
 * @property {number} score
 */

/**
 * The shared analysis behind a plan, what-if run or chat answer.
 * @typedef {{conditions: Conditions, windows: Windows, air: AirSummary, actions: EvaluatedAction[]}} Analysis
 */

export {};
