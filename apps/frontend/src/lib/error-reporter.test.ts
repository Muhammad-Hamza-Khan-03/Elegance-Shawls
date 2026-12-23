import { afterEach, describe, expect, it } from 'vitest';
import { __resetErrorReporterForTests, reportError, setErrorReporter } from './error-reporter';

afterEach(() => __resetErrorReporterForTests());

describe('error reporter', () => {
  it('reports through an injected reporter with scrubbed context', () => {
    const records: unknown[] = [];
    setErrorReporter({ report: (record) => records.push(record) });

    reportError(new Error('failed for customer@example.com with token secret-token-value'), {
      route: '/products/private?token=private-query',
      requestId: 'request-12345678',
      headers: { Cookie: 'private-cookie' },
      body: 'private-body',
    });

    expect(records).toHaveLength(1);
    expect(JSON.stringify(records[0])).not.toContain('customer@example.com');
    expect(JSON.stringify(records[0])).not.toContain('private-query');
    expect(JSON.stringify(records[0])).not.toContain('private-cookie');
    expect(JSON.stringify(records[0])).not.toContain('private-body');
    expect(JSON.stringify(records[0])).toContain('[redacted]');
  });

  it('is a no-op by default', () => {
    expect(() => reportError(new Error('private'))).not.toThrow();
  });
});