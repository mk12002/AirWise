import { silentLogger } from '../logger.js';
import {
  CHAT_RESPONSE_SCHEMA,
  FAMILY_RESPONSE_SCHEMA,
  actionsResponseSchema,
  aiActionsParser,
  aiChatParser,
  aiFamilyParser,
} from './geminiSchemas.js';
import { CHAT_SYSTEM, PLAN_SYSTEM, buildActionsPrompt, buildChatPrompt, buildFamilyPrompt } from './prompts.js';

/*
 * The only place Gemini is called. It writes words, never numbers: every call
 * receives the computed analysis, is constrained by a JSON schema, and is
 * re-validated. Any failure resolves to null so the caller uses templates.
 */

/**
 * @param {{ai: ReturnType<import('./gemini.js').createGeminiClient> | null, logger?: typeof silentLogger}} deps
 */
export function createAiWriter({ ai, logger = silentLogger }) {
  /**
   * One structured plan call; any failure resolves to null (template fallback).
   * @template T
   * @param {NonNullable<typeof ai>} client
   * @param {string} label
   * @param {{prompt: string, schema: object}} request
   * @param {import('zod').ZodType<T>} parser
   * @returns {Promise<T | null>}
   */
  async function ask(client, label, request, parser) {
    try {
      return parser.parse(await client.generateJson({ system: PLAN_SYSTEM, temperature: 0.6, ...request }));
    } catch (error) {
      logger.warn(`AI ${label} failed; using templates`, error);
      return null;
    }
  }

  return {
    model: ai?.model ?? null,

    /**
     * Plan wording in two smaller parallel calls (action explanations | family
     * content), which roughly halves latency versus one large response; each
     * part falls back to templates independently.
     * @param {import('../types.js').Analysis} analysis
     * @param {import('../types.js').Profile} profile
     */
    async planWording(analysis, profile) {
      if (!ai) return null;
      const input = { profile, ...analysis };
      const [actionsPart, familyPart] = await Promise.all([
        ask(
          ai,
          'actions',
          { prompt: buildActionsPrompt(input), schema: actionsResponseSchema(analysis.actions.map((a) => a.id)) },
          aiActionsParser,
        ),
        ask(ai, 'family', { prompt: buildFamilyPrompt(input), schema: FAMILY_RESPONSE_SCHEMA }, aiFamilyParser),
      ]);
      if (!actionsPart && !familyPart) return null;
      // Record which parts are AI-written so the UI can tag their language (templates are English).
      const language = profile.lifestyle.language ?? 'en';
      return {
        ...familyPart,
        actions: actionsPart?.actions ?? [],
        lang: { actions: actionsPart ? language : 'en', family: familyPart ? language : 'en' },
      };
    },

    /**
     * A chat answer, or null when AI is off or its reply is unusable.
     * @param {{profile: import('../types.js').Profile, message: string, history: Array<{role: string, text?: string}>}
     *          & import('../types.js').Analysis} input
     */
    async chatReply(input) {
      if (!ai) return null;
      try {
        const raw = await ai.generateJson({
          system: CHAT_SYSTEM,
          prompt: buildChatPrompt(input),
          schema: CHAT_RESPONSE_SCHEMA,
          temperature: 0.5,
        });
        const parsed = aiChatParser.parse(raw);
        return parsed.reply ? { ...parsed, lang: input.profile.lifestyle.language ?? 'en' } : null;
      } catch (error) {
        logger.warn('AI chat failed; using rule-based answer', error);
        return null;
      }
    },
  };
}
