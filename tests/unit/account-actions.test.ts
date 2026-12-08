// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { saveAccountDetails } from '../../lib/account/actions';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  updateUserById: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('../../lib/auth/rate-limit', () => ({
  consumeAuthRateLimit: async () => true,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('../../lib/auth/server', () => ({
  createAuthAdminClient: () => ({
    auth: { admin: { updateUserById: mocks.updateUserById } },
  }),
  createAuthServerClient: async () => ({
    auth: {
      getUser: mocks.getUser,
      signInWithPassword: mocks.signInWithPassword,
      updateUser: mocks.updateUser,
    },
    storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
  }),
}));

describe('account save authorization and failure recovery', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id,
          email: 'internal@accounts.invalid',
          user_metadata: {
            username: 'login',
            avatar_path: `${id}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp`,
          },
        },
      },
    });
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id } },
      error: null,
    });
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.updateUserById.mockResolvedValue({ error: null });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.remove.mockResolvedValue({ error: null });
  });
  function fields(field: string, value: string) {
    const form = new FormData();
    form.set('field', field);
    form.set('value', value);
    return form;
  }
  async function photo() {
    const bytes = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#155c45' },
    })
      .png()
      .toBuffer();
    const form = new FormData();
    form.set('field', 'photo');
    form.set(
      'photo',
      new File([new Uint8Array(bytes)], 'photo.png', { type: 'image/png' }),
    );
    return form;
  }
  it('rejects expired sessions without writing', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    expect(await saveAccountDetails(fields('name', 'New name'))).toHaveProperty(
      'error',
    );
    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  function passwordForm(password = 'newpass2', confirmation = password) {
    const form = fields('password', '');
    form.set('currentPassword', 'oldpass1');
    form.set('password', password);
    form.set('confirmation', confirmation);
    return form;
  }
  it('changes password after verifying the current password', async () => {
    expect(await saveAccountDetails(passwordForm())).toEqual({ success: true });
    expect(mocks.updateUser).toHaveBeenCalledWith({
      password: 'newpass2',
      current_password: 'oldpass1',
    });
  });
  it('rejects wrong current passwords without updating', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: {},
    });
    expect(await saveAccountDetails(passwordForm())).toHaveProperty('error');
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it('rejects weak or mismatched new passwords before verifying', async () => {
    for (const form of [
      passwordForm('short'),
      passwordForm('nodigitsplease'),
      passwordForm('newpass2', 'otherpass3'),
    ]) {
      expect(await saveAccountDetails(form)).toHaveProperty('error');
    }
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it('rejects the removed display name field', async () => {
    expect(
      await saveAccountDetails(fields('name', 'Other name')),
    ).toHaveProperty('error');
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  function usernameForm(value = 'new_login') {
    const form = fields('username', value);
    form.set('currentPassword', 'oldpass1');
    form.set('userId', 'someone-else');
    return form;
  }
  it('updates the session owner’s login identity and username together', async () => {
    expect(await saveAccountDetails(usernameForm())).toEqual({ success: true });
    expect(mocks.updateUserById).toHaveBeenCalledWith(id, {
      email: '6e65775f6c6f67696e@accounts.invalid',
      email_confirm: true,
      user_metadata: { username: 'new_login' },
    });
  });
  it('rejects invalid usernames and incorrect passwords without admin writes', async () => {
    expect(await saveAccountDetails(usernameForm('bad name'))).toHaveProperty(
      'error',
    );
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: {},
    });
    expect(await saveAccountDetails(usernameForm())).toHaveProperty('error');
    expect(mocks.updateUserById).not.toHaveBeenCalled();
  });
  it('reports a taken username without claiming success', async () => {
    mocks.updateUserById.mockResolvedValue({ error: { code: 'email_exists' } });
    expect(await saveAccountDetails(usernameForm())).toEqual({
      error: 'Username already taken.',
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
  it('allows clearing contact email', async () => {
    expect(await saveAccountDetails(fields('email', ''))).toEqual({
      success: true,
    });
    expect(mocks.updateUser).toHaveBeenCalledWith({
      data: { contact_email: '' },
    });
  });
  it('rejects malformed or unknown fields without writing', async () => {
    expect(await saveAccountDetails(fields('email', 'bad'))).toHaveProperty(
      'error',
    );
    expect(await saveAccountDetails(fields('username', 'bad'))).toHaveProperty(
      'error',
    );
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it('rejects invalid image bytes before uploading or writing metadata', async () => {
    const form = fields('photo', '');
    form.set(
      'photo',
      new File(['invalid image'], 'photo.png', { type: 'image/png' }),
    );

    expect(await saveAccountDetails(form)).toEqual({
      error:
        'Choose a valid, still JPEG, PNG, or WebP photo up to 2 MB (maximum 16 megapixels).',
    });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
  it('uploads under the authenticated owner and removes the old photo after saving', async () => {
    let startMetadataWrite!: () => void;
    const metadataStarted = new Promise<void>((resolve) => {
      startMetadataWrite = resolve;
    });
    let finishMetadataWrite!: () => void;
    const metadataResult = new Promise<{ error: null }>((resolve) => {
      finishMetadataWrite = () => resolve({ error: null });
    });
    mocks.updateUser.mockImplementationOnce(() => {
      startMetadataWrite();
      return metadataResult;
    });
    const save = saveAccountDetails(await photo());

    try {
      await Promise.race([metadataStarted, save]);
      expect(mocks.updateUser).toHaveBeenCalledOnce();
      expect(mocks.remove).not.toHaveBeenCalled();
    } finally {
      finishMetadataWrite();
    }

    expect(await save).toEqual({ success: true });
    const path = mocks.upload.mock.calls[0][0];
    expect(path).toMatch(new RegExp(`^${id}/.+\\.webp$`));
    expect(mocks.updateUser).toHaveBeenCalledWith({
      data: { avatar_path: path },
    });
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith([
      `${id}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp`,
    ]);
    expect(mocks.remove).toHaveBeenCalledAfter(mocks.updateUser);
  });
  it('keeps a previous avatar in another user’s folder out of storage deletion', async () => {
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id,
          user_metadata: {
            avatar_path:
              '22222222-2222-4222-8222-222222222222/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp',
          },
        },
      },
    });

    expect(await saveAccountDetails(await photo())).toEqual({ success: true });
    expect(mocks.updateUser).toHaveBeenCalledOnce();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it('removes only the new upload when metadata saving fails', async () => {
    mocks.updateUser.mockResolvedValue({ error: new Error('failure') });
    expect(await saveAccountDetails(await photo())).toHaveProperty('error');
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith([
      mocks.upload.mock.calls[0][0],
    ]);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
  it('does not replace metadata when upload fails', async () => {
    mocks.upload.mockResolvedValue({ error: new Error('failure') });
    expect(await saveAccountDetails(await photo())).toHaveProperty('error');
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
});
