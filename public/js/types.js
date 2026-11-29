/*
 * Browser-side JSDoc types. The plan shape is taken from the server function
 * that builds it, so the type checker verifies the UI against the real API
 * response. Type-only module: it exports no runtime values.
 */

/** @typedef {import('../../src/types.js').Profile} Profile */
/** @typedef {import('../../src/types.js').Location} Location */
/** @typedef {import('../../src/types.js').LiveAir} LiveAir */
/** @typedef {ReturnType<typeof import('../../src/services/planAssembly.js').assemblePlan>} Plan */
/** @typedef {Plan['pillars'][string][number]} PlanAction */
/** @typedef {Plan['impact']} Impact */
/** @typedef {Impact['groups'][number]} GroupImpact */
/** @typedef {Plan['checklist'][number]} ChecklistItem */
/** @typedef {Plan['community'][number]} CommunityIdea */
/** @typedef {{role: 'user' | 'assistant', text: string, lang?: string, pending?: boolean}} ChatMessage */
/** @typedef {{id: string, message: string}} FormProblem */
/**
 * What is saved on this device between visits.
 * @typedef {{profile?: Profile, plan?: Plan, done?: Record<string, boolean>, chat?: ChatMessage[],
 *            selected?: string[], areaUnit?: string}} Session
 */

/**
 * Callbacks and live state the rendered panels read.
 * @typedef {object} Handlers
 * @property {Record<string, boolean>} done          checklist ticks
 * @property {Set<string>} selected                  action ids in the family's plan
 * @property {Impact | null} [impact]                what-if impact for `selected` (defaults to the plan's)
 * @property {(id: string, checked: boolean) => void} onToggle
 * @property {(id: string) => void} onSelect
 * @property {(text: string) => void} onCopy
 * @property {() => void} [onPrint]
 */

export {};
