// Engine error type. exitCode: 1 usage/IO/schema, 2 rule refusal, 3 paused by budget.
export class EngineError extends Error {
  constructor(code, message, exitCode = 1) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.exitCode = exitCode;
  }
}

/** A rule refusal (exit code 2): the request is well-formed but the delivery's rules forbid it. */
export function refuse(code, message) {
  return new EngineError(code, message, 2);
}
