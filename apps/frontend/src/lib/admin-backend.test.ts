import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as listProducts, POST as createProduct } from '@/app/api/admin/products/route';
import { GET as getProduct, PUT as updateProduct, DELETE as archiveProduct } from '@/app/api/admin/products/[productId]/route';
import { PATCH as updateStatus } from '@/app/api/admin/products/[productId]/status/route';
import { PATCH as updateStock } from '@/app/api/admin/products/[productId]/stock/route';
import { POST as uploadImage } from '@/app/api/admin/uploads/images/route';
import { ADMIN_SESSION_COOKIE } from './admin-session';

const TOKEN = `es1.${'a'.repeat(43)}`;

const origin = 'https://store.example.invalid';
const productId = '507f1f77bcf86cd799439011';
const routes = [
  { name: 'list', method: 'GET', path: '/api/admin/products?limit=10', backendPath: '/products/admin/?limit=10', handler: listProducts },
  { name: 'create', method: 'POST', path: '/api/admin/products', backendPath: '/products/admin/', handler: createProduct },
  { name: 'detail', method: 'GET', path: `/api/admin/products/${productId}`, backendPath: `/products/admin/${productId}`, handler: getProduct },
  { name: 'edit', method: 'PUT', path: `/api/admin/products/${productId}`, backendPath: `/products/admin/${productId}`, handler: updateProduct },
  { name: 'archive', method: 'DELETE', path: `/api/admin/products/${productId}`, backendPath: `/products/admin/${productId}`, handler: archiveProduct },
  { name: 'status', method: 'PATCH', path: `/api/admin/products/${productId}/status`, backendPath: `/products/admin/${productId}/status`, handler: updateStatus },
  { name: 'stock', method: 'PATCH', path: `/api/admin/products/${productId}/stock`, backendPath: `/products/admin/${productId}/stock`, handler: updateStock },
  { name: 'upload', method: 'POST', path: '/api/admin/uploads/images', backendPath: '/v1/admin/uploads/images', handler: uploadImage },
] as const;

const makeRequest = (route: (typeof routes)[number], cookie?: string, requestOrigin?: string) =>
  new Request(`${origin}${route.path}`, {
    method: route.method,
    headers: {
      ...(cookie ? { cookie: `${ADMIN_SESSION_COOKIE}=${cookie}` } : {}),
      ...(requestOrigin ? { origin: requestOrigin } : {}),
      ...(route.method === 'GET' ? {} : { 'content-type': 'application/json' }),
    },
    ...(route.method === 'GET' ? {} : { body: JSON.stringify({ fixture: true }) }),
  });

describe('admin API proxy authorization', () => {
  const oldUrl = process.env.NEXT_PUBLIC_API_URL;
  const fetchMock = vi.fn();

  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = 'https://backend.example.invalid';
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = oldUrl;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(routes)('blocks anonymous $name without calling the backend', async (route) => {
    expect((await route.handler(makeRequest(route, undefined, origin))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(routes)('blocks malformed sessions on $name without calling the backend', async (route) => {
    expect((await route.handler(makeRequest(route, 'forged-session', origin))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(routes)('relays the backend verdict on a revoked or expired session for $name and clears the dead cookie', async (route) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ detail: 'Invalid administrative credentials' }), { status: 401, headers: { 'content-type': 'application/json' } }));
    const response = await route.handler(makeRequest(route, TOKEN, origin));
    expect(response.status).toBe(401);
    expect(response.headers.get('set-cookie')).toMatch(new RegExp(`${ADMIN_SESSION_COOKIE}=;.*Max-Age=0`, 'i'));
  });

  it.each(routes)('relays a role denial for $name unchanged and keeps the session cookie', async (route) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ detail: 'Your role does not permit this action' }), { status: 403, headers: { 'content-type': 'application/json' } }));
    const response = await route.handler(makeRequest(route, TOKEN, origin));
    expect(response.status).toBe(403);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it.each(routes.filter((route) => route.method !== 'GET'))('blocks cross-origin $name without calling the backend', async (route) => {
    expect((await route.handler(makeRequest(route, TOKEN, 'https://other.example.invalid'))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(routes.filter((route) => route.method !== 'GET'))('blocks $name with no Origin without calling the backend', async (route) => {
    expect((await route.handler(makeRequest(route, TOKEN))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the public Host when Next.js canonicalizes the request URL', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    const request = new Request('http://localhost:3200/api/admin/products', {
      method: 'POST',
      headers: {
        host: '127.0.0.1:3200',
        origin: 'http://127.0.0.1:3200',
        cookie: `${ADMIN_SESSION_COOKIE}=${TOKEN}`,
      },
    });

    expect((await createProduct(request)).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('rejects an Origin that matches the internal URL but not the public Host', async () => {
    const request = new Request('http://localhost:3200/api/admin/products', {
      method: 'POST',
      headers: {
        host: '127.0.0.1:3200',
        origin: 'http://localhost:3200',
        cookie: `${ADMIN_SESSION_COOKIE}=${TOKEN}`,
      },
    });

    expect((await createProduct(request)).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(routes)('forwards signed-in same-origin $name with only the session token', async (route) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }));
    const response = await route.handler(makeRequest(route, TOKEN, origin));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0].toString()).toBe(`https://backend.example.invalid${route.backendPath}`);
    expect(fetchMock.mock.calls[0][1].method).toBe(route.method);
    const sent = fetchMock.mock.calls[0][1].headers as Headers;
    expect(sent.get('X-Admin-Session')).toBe(TOKEN);
    expect(sent.get('X-Admin-Key')).toBeNull();
    expect(sent.get('cookie')).toBeNull();
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(await response.text()).not.toContain(TOKEN);
  });

  it('forwards an uploaded image byte for byte, with its multipart boundary', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ url: 'https://cdn.example.invalid/products/a.png' }), { status: 201, headers: { 'content-type': 'application/json' } }));
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xd8, 0xfe, 0x80, 0x00, 0xc3, 0x28]);   // not valid UTF-8: text decoding would corrupt it
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: 'image/png' }), 'a.png');
    const request = new Request(`${origin}/api/admin/uploads/images`, { method: 'POST', headers: { origin, cookie: `${ADMIN_SESSION_COOKIE}=${TOKEN}` }, body: form });

    const response = await uploadImage(request);

    expect(response.status).toBe(201);
    const [, init] = fetchMock.mock.calls[0];
    expect(String((init.headers as Headers).get('content-type'))).toMatch(/^multipart\/form-data; boundary=/);
    const sent = Buffer.from(init.body as ArrayBuffer);
    expect(sent.includes(Buffer.from(bytes))).toBe(true);
  });
});
