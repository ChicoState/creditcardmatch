// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loginAction, signupAction } from '../../lib/auth/actions';
import { EMPTY_AUTH_STATE } from '../../lib/auth/types';

const mocks = vi.hoisted(() => ({
  consumeAuthRateLimit: vi.fn(),
  createUser: vi.fn(),
  signInWithPassword: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('../../lib/auth/rate-limit', () => ({
  consumeAuthRateLimit: mocks.consumeAuthRateLimit,
}));
vi.mock('../../lib/auth/server', () => ({
  createAuthAdminClient: () => ({
    auth: { admin: { createUser: mocks.createUser } },
  }),
  createAuthServerClient: async () => ({
    auth: { signInWithPassword: mocks.signInWithPassword },
  }),
}));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

const username = 'Test_user';
const credentials = {
  email: '546573745f75736572@accounts.invalid',
  password: 'example123',
};
const redirectSignal = new Error('Mock redirect');

function authForm() {
  const form = new FormData();
  form.set('username', username);
  form.set('password', credentials.password);
  return form;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.consumeAuthRateLimit.mockResolvedValue(true);
  mocks.createUser.mockResolvedValue({ error: null });
  mocks.signInWithPassword.mockResolvedValue({ error: null });
  mocks.redirect.mockImplementation(() => {
    throw redirectSignal;
  });
});

describe.each([
  { purpose: 'login', action: loginAction, fallback: '/results' },
  { purpose: 'signup', action: signupAction, fallback: '/' },
])('$purpose action', ({ purpose, action, fallback }) => {
  it.each([
    {
      name: 'an invalid',
      value: 'bad name',
      returnedUsername: 'bad name',
      error: 'Username may contain only letters, numbers, and underscores.',
    },
    {
      name: 'a missing',
      value: null,
      returnedUsername: '',
      error: 'Username must be 3–30 characters.',
    },
    {
      name: 'a file-valued',
      value: new File(['user'], 'username.txt'),
      returnedUsername: '',
      error: 'Username must be 3–30 characters.',
    },
  ])(
    'rejects $name username before using Supabase Auth',
    async ({ value, returnedUsername, error }) => {
      const form = authForm();
      form.delete('username');
      if (value !== null) form.set('username', value);

      await expect(action(EMPTY_AUTH_STATE, form)).resolves.toEqual({
        username: returnedUsername,
        fieldErrors: { username: error },
      });
      expect(mocks.createUser).not.toHaveBeenCalled();
      expect(mocks.signInWithPassword).not.toHaveBeenCalled();
      expect(mocks.redirect).not.toHaveBeenCalled();
    },
  );

  it('stops before using Supabase Auth when rate limited', async () => {
    mocks.consumeAuthRateLimit.mockResolvedValue(false);

    await expect(action(EMPTY_AUTH_STATE, authForm())).resolves.toEqual({
      username,
      fieldErrors: {},
      formError: 'Too many attempts. Try again later.',
    });
    expect(mocks.consumeAuthRateLimit).toHaveBeenCalledExactlyOnceWith(purpose);
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'a local path with query and hash',
      value: '/account/../catalog?filter=travel#cards',
      expected: '/catalog?filter=travel#cards',
    },
    { name: 'a missing next field', value: null, expected: fallback },
    {
      name: 'an absolute URL',
      value: 'https://evil.com',
      expected: fallback,
    },
    {
      name: 'a protocol-relative URL',
      value: '//evil.com',
      expected: fallback,
    },
    {
      name: 'a current-directory path that normalizes to a protocol-relative URL',
      value: '/.//evil.com',
      expected: fallback,
    },
    {
      name: 'a parent-directory path that normalizes to a protocol-relative URL',
      value: '/..//evil.com',
      expected: fallback,
    },
    {
      name: 'a file-valued next field',
      value: new File(['/catalog'], 'next.txt'),
      expected: fallback,
    },
  ])(
    'redirects after authentication with $name',
    async ({ value, expected }) => {
      const form = authForm();
      if (value !== null) form.set('next', value);

      await expect(action(EMPTY_AUTH_STATE, form)).rejects.toBe(redirectSignal);
      expect(mocks.consumeAuthRateLimit).toHaveBeenCalledExactlyOnceWith(
        purpose,
      );
      expect(mocks.signInWithPassword).toHaveBeenCalledExactlyOnceWith(
        credentials,
      );
      expect(mocks.redirect).toHaveBeenCalledExactlyOnceWith(expected);
    },
  );
});

describe('signup account creation', () => {
  it.each([
    {
      name: 'short',
      value: 'short1',
      error: 'Password must be at least 8 characters.',
    },
    {
      name: 'digitless',
      value: 'lettersOnly',
      error: 'Password must contain at least one digit.',
    },
    {
      name: 'missing',
      value: null,
      error: 'Password must be at least 8 characters.',
    },
    {
      name: 'file-valued',
      value: new File([credentials.password], 'password.txt'),
      error: 'Password must be at least 8 characters.',
    },
  ])(
    'rejects a $name password before using Supabase Auth',
    async ({ value, error }) => {
      const form = authForm();
      form.delete('password');
      if (value !== null) form.set('password', value);

      await expect(signupAction(EMPTY_AUTH_STATE, form)).resolves.toEqual({
        username,
        fieldErrors: { password: error },
      });
      expect(mocks.createUser).not.toHaveBeenCalled();
      expect(mocks.signInWithPassword).not.toHaveBeenCalled();
      expect(mocks.redirect).not.toHaveBeenCalled();
    },
  );

  it.each([
    { code: 'email_exists' },
    { code: 'user_already_exists' },
    { message: 'User already registered' },
    { message: 'An account ALREADY EXISTS' },
  ])('maps duplicate provider error %j to a taken username', async (error) => {
    mocks.createUser.mockResolvedValue({ error });

    await expect(signupAction(EMPTY_AUTH_STATE, authForm())).resolves.toEqual({
      username,
      fieldErrors: { username: 'Username already taken.' },
    });
    expect(mocks.createUser).toHaveBeenCalledOnce();
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('returns a generic message when account creation fails', async () => {
    mocks.createUser.mockResolvedValue({
      error: { code: 'unexpected_failure' },
    });

    await expect(signupAction(EMPTY_AUTH_STATE, authForm())).resolves.toEqual({
      username,
      fieldErrors: {},
      formError: 'We could not create your account. Try again later.',
    });
    expect(mocks.createUser).toHaveBeenCalledOnce();
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('asks the user to log in when account creation succeeds but sign-in fails', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      error: { message: 'Could not establish a session' },
    });

    await expect(signupAction(EMPTY_AUTH_STATE, authForm())).resolves.toEqual({
      username,
      fieldErrors: {},
      formError: 'Your account was created. Please login to continue.',
    });
    expect(mocks.createUser).toHaveBeenCalledExactlyOnceWith({
      ...credentials,
      email_confirm: true,
      user_metadata: { username },
    });
    expect(mocks.signInWithPassword).toHaveBeenCalledExactlyOnceWith(
      credentials,
    );
    expect(mocks.createUser).toHaveBeenCalledBefore(mocks.signInWithPassword);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

describe('login credential errors', () => {
  it.each([
    { code: 'invalid_credentials', message: 'Incorrect password' },
    { code: 'user_not_found', message: 'User not found' },
  ])('returns the same generic message for $code', async (error) => {
    mocks.signInWithPassword.mockResolvedValue({ error });

    await expect(loginAction(EMPTY_AUTH_STATE, authForm())).resolves.toEqual({
      username,
      fieldErrors: {},
      formError: 'Invalid username or password.',
    });
    expect(mocks.signInWithPassword).toHaveBeenCalledExactlyOnceWith(
      credentials,
    );
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'a missing', value: null },
    { name: 'an empty', value: '' },
    { name: 'a file-valued', value: new File(['password'], 'password.txt') },
  ])('rejects $name password before calling sign-in', async ({ value }) => {
    const form = authForm();
    form.delete('password');
    if (value !== null) form.set('password', value);
    mocks.signInWithPassword.mockResolvedValue({
      error: { code: 'invalid_credentials' },
    });

    const state = await loginAction(EMPTY_AUTH_STATE, form);

    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(state).toEqual({
      username,
      fieldErrors: { password: 'Password is required.' },
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('passes a short, digitless password through to sign-in', async () => {
    const form = authForm();
    const password = 'legacy';
    form.set('password', password);

    await expect(loginAction(EMPTY_AUTH_STATE, form)).rejects.toBe(
      redirectSignal,
    );
    expect(mocks.signInWithPassword).toHaveBeenCalledExactlyOnceWith({
      ...credentials,
      password,
    });
  });
});
