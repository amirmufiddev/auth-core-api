import { APIError } from 'better-auth';
import { buildStrongPasswordPlugin } from './strong-password.plugin';
import {
  CREDENTIAL_PASSWORD_ALREADY_SET,
  applyInitialCredentialPassword,
  buildSetPasswordPlugin,
} from './set-password.plugin';

describe('applyInitialCredentialPassword', () => {
  it('links a credential account when the user has none', async () => {
    const linkAccount = jest.fn().mockResolvedValue({ id: 'acc_1' });
    const updateAccount = jest.fn();

    await applyInitialCredentialPassword({
      userId: 'usr_1',
      passwordHash: 'hashed',
      findCredentialAccount: async () => null,
      linkAccount,
      updateAccount,
    });

    expect(linkAccount).toHaveBeenCalledWith({
      userId: 'usr_1',
      providerId: 'credential',
      accountId: 'usr_1',
      password: 'hashed',
    });
    expect(updateAccount).not.toHaveBeenCalled();
  });

  it('stores a password on a credential account that does not have one yet', async () => {
    const updateAccount = jest.fn().mockResolvedValue(undefined);

    await applyInitialCredentialPassword({
      userId: 'usr_1',
      passwordHash: 'hashed',
      findCredentialAccount: async () => ({ id: 'acc_1', password: null }),
      linkAccount: jest.fn(),
      updateAccount,
    });

    expect(updateAccount).toHaveBeenCalledWith('acc_1', { password: 'hashed' });
  });

  it('rejects when a password is already set', async () => {
    await expect(
      applyInitialCredentialPassword({
        userId: 'usr_1',
        passwordHash: 'hashed',
        findCredentialAccount: async () => ({
          id: 'acc_1',
          password: 'existing',
        }),
        linkAccount: jest.fn(),
        updateAccount: jest.fn(),
      }),
    ).rejects.toBeInstanceOf(APIError);

    await expect(
      applyInitialCredentialPassword({
        userId: 'usr_1',
        passwordHash: 'hashed',
        findCredentialAccount: async () => ({
          id: 'acc_1',
          password: 'existing',
        }),
        linkAccount: jest.fn(),
        updateAccount: jest.fn(),
      }),
    ).rejects.toMatchObject({
      message: CREDENTIAL_PASSWORD_ALREADY_SET,
    });
  });
});

describe('buildSetPasswordPlugin', () => {
  it('registers POST /set-password behind a session', () => {
    const plugin = buildSetPasswordPlugin();
    const endpoint = plugin.endpoints.setCredentialPassword;

    expect(plugin.id).toBe('tenauth-set-password');
    expect(endpoint.path).toBe('/set-password');
    expect(endpoint.options.method).toBe('POST');
  });
});

describe('strong password coverage for set-password', () => {
  it('treats /set-password as a new-password endpoint', () => {
    const plugin = buildStrongPasswordPlugin({
      minLength: 8,
      maxLength: 128,
    });
    const matcher = plugin.hooks.before[0]?.matcher;

    expect(matcher?.({ path: '/set-password' })).toBe(true);
  });
});
