export type ErrorContext = Record<string, unknown>;
export type ErrorRecord = { name: string; message: string; context: ErrorContext };

export interface ErrorReporter { report(record: ErrorRecord): void }
class NoopErrorReporter implements ErrorReporter { report(): void {} }
let reporter: ErrorReporter = new NoopErrorReporter();
const REDACTED = '[redacted]';
const scrub = (value: string): string => value
  .replace(/bearer\s+[\w.~+/=-]+/gi, REDACTED)
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, REDACTED)
  .replace(/\b[A-Za-z0-9_-]{32,}\b/g, REDACTED);

export const setErrorReporter = (next: ErrorReporter): void => { reporter = next; };
export const reportError = (error: unknown, context: ErrorContext = {}): void => {
  try {
    const exception = error instanceof Error ? error : new Error(String(error));
    const safeContext: ErrorContext = {};
    for (const [key, value] of Object.entries(context)) {
      const lowered = key.toLowerCase();
      if (lowered.includes('header') || lowered.includes('cookie') || lowered.includes('body') || lowered.includes('query')) continue;
      if (typeof value === 'string') safeContext[key] = scrub(value.split('?')[0]);
    }
    reporter.report({ name: exception.name, message: scrub(exception.message), context: safeContext });
  } catch { /* reporting must never affect rendering */ }
};
export const __resetErrorReporterForTests = (): void => { reporter = new NoopErrorReporter(); };