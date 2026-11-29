import { askAdvisor } from '../api.js';
import { STARTER_QUESTIONS, appendMessage, renderSuggestions } from '../panels/chat.js';
import { $, $field, messageOf, persist, state, withAirFallback } from './state.js';

/*
 * "Ask AirWise": follow-up questions answered from the live forecast and the
 * household profile.
 */

/** Sends a question and appends the answer (or a friendly error) to the conversation. */
/** @param {string} question */
export async function ask(question) {
  const message = question.trim();
  if (!message || !state.profile) return;
  const log = $('chat-log');
  const history = state.chat.slice(-8);
  state.chat.push({ role: 'user', text: message });
  appendMessage(log, { role: 'user', text: message });
  const pending = appendMessage(log, { role: 'assistant', text: 'Thinking…', pending: true });
  $field('chat-input').value = '';
  try {
    const { profile } = state;
    const result = await withAirFallback(profile.location, (liveAir) => askAdvisor(profile, message, history, liveAir));
    pending.remove();
    const reply = { role: /** @type {const} */ ('assistant'), text: result.reply, lang: result.lang };
    state.chat.push(reply);
    appendMessage(log, reply);
    renderSuggestions($('chat-suggestions'), result.followUps?.length ? result.followUps : STARTER_QUESTIONS, ask);
    persist();
  } catch (error) {
    pending.remove();
    appendMessage(log, { role: 'assistant', text: `Sorry, ${messageOf(error)}` });
  }
}
