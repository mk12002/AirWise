/** Error raised when the upstream air/weather provider cannot be reached. */
export class UpstreamError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UpstreamError';
  }
}
