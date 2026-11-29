/** Error raised when the upstream air/weather provider cannot be reached. */
export class UpstreamError extends Error {
  /** @param {string} message names the host and status only, never request data */
  constructor(message) {
    super(message);
    this.name = 'UpstreamError';
  }
}
