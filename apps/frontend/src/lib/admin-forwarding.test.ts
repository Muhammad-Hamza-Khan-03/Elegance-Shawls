import { describe, expect, it } from 'vitest';
import { forwardedClientHeaders } from './admin-backend';

describe('forwardedClientHeaders', () => {
  it('passes the visitor address on so the backend limits per client, not per frontend server', () => {
    const request = new Request('https://x.invalid/api/admin/products', { headers: { 'x-forwarded-for': '203.0.113.9' } });
    expect(forwardedClientHeaders(request)).toEqual({ 'x-forwarded-for': '203.0.113.9' });
  });
  it('adds nothing when there is no forwarded address', () => {
    expect(forwardedClientHeaders(new Request('https://x.invalid/'))).toEqual({});
  });
});
