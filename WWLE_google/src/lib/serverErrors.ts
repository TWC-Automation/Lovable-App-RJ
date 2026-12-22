/** Generic, user-safe failure message. Details stay in the server log. */
export const GENERIC_ERROR = "Something went wrong. Please try again.";

/**
 * Logs the real cause server-side and throws a message that leaks nothing
 * about the database schema or provider internals.
 */
export function failSafely(scope: string, cause: unknown, message = GENERIC_ERROR): never {
  console.error(`[${scope}]`, cause);
  throw new Error(message);
}
