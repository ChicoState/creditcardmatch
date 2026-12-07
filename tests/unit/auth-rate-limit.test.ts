// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consumeAuthRateLimit } from '../../lib/auth/rate-limit';

const mocks = vi.hoisted(() => ({
  headers: vi.fn(),
  createAuthAdminClient: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('next/headers', () => ({ headers: mocks.headers }));
vi.mock('../../lib/auth/server', () => ({
  createAuthAdminClient: mocks.createAuthAdminClient,
}));

describe('consumeAuthRateLimit', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('NODE_ENV', 'production');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T12:14:59.999Z'));
    mocks.headers.mockResolvedValue(new Headers({ 'x-real-ip': '192.0.2.10' }));
    mocks.createAuthAdminClient.mockReturnValue({ rpc: mocks.rpc });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([
    {
      name: 'the first forwarded IP when both headers are present',
      headers: {
        'x-forwarded-for': ' 192.0.2.20 , 192.0.2.21',
        'x-real-ip': '192.0.2.10',
      },
      ip: '192.0.2.20',
    },
    {
      name: 'the real IP when the forwarded header is missing',
      headers: { 'x-real-ip': '192.0.2.10' },
      ip: '192.0.2.10',
    },
    {
      name: 'the real IP when the first forwarded value is blank',
      headers: {
        'x-forwarded-for': ' , 192.0.2.21',
        'x-real-ip': '192.0.2.10',
      },
      ip: '192.0.2.10',
    },
  ])('uses $name and allows an RPC result of true', async ({ headers, ip }) => {
    mocks.headers.mockResolvedValue(new Headers(Object.entries(headers)));

    await expect(consumeAuthRateLimit('login')).resolves.toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      'consume_auth_rate_limit',
      {
        p_purpose: 'login',
        p_client_ip: ip,
        p_bucket_start: '2026-01-01T12:00:00.000Z',
        p_limit: 10,
      },
    );
  });

  it('uses the loopback address when no IP is available in development', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    mocks.headers.mockResolvedValue(new Headers());

    await expect(consumeAuthRateLimit('signup')).resolves.toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      'consume_auth_rate_limit',
      {
        p_purpose: 'signup',
        p_client_ip: '127.0.0.1',
        p_bucket_start: '2026-01-01T12:00:00.000Z',
        p_limit: 10,
      },
    );
  });

  it('denies requests without an IP in production before calling Supabase', async () => {
    mocks.headers.mockResolvedValue(new Headers());

    await expect(consumeAuthRateLimit('login')).resolves.toBe(false);
    expect(mocks.createAuthAdminClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('starts a new 15-minute bucket exactly at the boundary', async () => {
    await consumeAuthRateLimit('signup');
    vi.setSystemTime(new Date('2026-01-01T12:15:00.000Z'));
    await consumeAuthRateLimit('signup');

    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, 'consume_auth_rate_limit', {
      p_purpose: 'signup',
      p_client_ip: '192.0.2.10',
      p_bucket_start: '2026-01-01T12:00:00.000Z',
      p_limit: 10,
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, 'consume_auth_rate_limit', {
      p_purpose: 'signup',
      p_client_ip: '192.0.2.10',
      p_bucket_start: '2026-01-01T12:15:00.000Z',
      p_limit: 10,
    });
  });

  it.each([
    { name: 'false', data: false, error: null },
    { name: 'null', data: null, error: null },
    { name: 'an error', data: true, error: { message: 'RPC failed' } },
  ])('denies a request when the RPC returns $name', async ({ data, error }) => {
    mocks.rpc.mockResolvedValue({ data, error });

    await expect(consumeAuthRateLimit('login')).resolves.toBe(false);
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });

  it('denies a request when the Supabase client factory throws', async () => {
    mocks.createAuthAdminClient.mockImplementation(() => {
      throw new Error('Unable to create client');
    });

    await expect(consumeAuthRateLimit('login')).resolves.toBe(false);
    expect(mocks.createAuthAdminClient).toHaveBeenCalledOnce();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('denies a request when the RPC rejects', async () => {
    mocks.rpc.mockRejectedValue(new Error('RPC request rejected'));

    await expect(consumeAuthRateLimit('login')).resolves.toBe(false);
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });
});
