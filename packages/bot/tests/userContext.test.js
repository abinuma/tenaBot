import { beforeEach, describe, expect, it, vi } from 'vitest';

const { client, languages } = vi.hoisted(() => ({
  client: { getUser: vi.fn(), registerUser: vi.fn() },
  languages: { getLanguages: vi.fn() },
}));

vi.mock('../src/apiClient.js', () => ({
  default: client,
  ApiClientError: class ApiClientError extends Error {
    constructor(message, { status } = {}) {
      super(message);
      this.name = 'ApiClientError';
      this.status = status;
    }
  },
}));
vi.mock('../src/utils/languages.js', () => languages);

const { ApiClientError } = await import('../src/apiClient.js');
const { userContext, forgetCachedUser } = await import('../src/middleware/userContext.js');

function telegramContext({ from, ...overrides } = {}) {
  return {
    chat: { type: 'private', id: 41001 },
    from: {
      id: 41001,
      username: 'tena_user',
      first_name: 'Abebe',
      last_name: 'Bekele',
      ...from,
    },
    state: {},
    ...overrides,
  };
}

describe('userContext Telegram profile collection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    forgetCachedUser('41001');
    languages.getLanguages.mockResolvedValue([{ code: 'am' }]);
  });

  it('stores the Telegram profile on the first lookup of an existing user', async () => {
    client.getUser.mockResolvedValue({
      id: 'user-1',
      telegramChatId: '41001',
      langCode: 'en',
      telegramUserId: null,
      telegramUsername: null,
      firstName: null,
      lastName: null,
    });
    client.registerUser.mockResolvedValue({
      id: 'user-1',
      telegramChatId: '41001',
      langCode: 'en',
      telegramUserId: '41001',
      telegramUsername: 'tena_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    });

    const ctx = telegramContext();
    let nextCalled = false;
    await userContext(ctx, async () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(true);
    expect(client.registerUser).toHaveBeenCalledWith('41001', 'en', {
      telegramUserId: '41001',
      telegramUsername: 'tena_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    });
    expect(ctx.state.user).toMatchObject({
      telegramUserId: '41001',
      telegramUsername: 'tena_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    });
  });

  it('registers a new user with the profile from ctx.from', async () => {
    client.getUser.mockRejectedValue(new ApiClientError('User not found', { status: 404 }));
    client.registerUser.mockResolvedValue({
      id: 'user-2',
      telegramChatId: '41001',
      langCode: 'am',
      telegramUserId: '41001',
      telegramUsername: 'tena_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    });

    await userContext(telegramContext(), async () => {});

    expect(client.registerUser).toHaveBeenCalledWith('41001', 'am', {
      telegramUserId: '41001',
      telegramUsername: 'tena_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    });
  });

  it('refreshes a changed username without calling the API when nothing changed', async () => {
    const stored = {
      id: 'user-3',
      telegramChatId: '41001',
      langCode: 'en',
      telegramUserId: '41001',
      telegramUsername: 'tena_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    };
    client.getUser.mockResolvedValue(stored);

    const ctx = telegramContext();
    await userContext(ctx, async () => {});
    expect(client.registerUser).not.toHaveBeenCalled();

    client.registerUser.mockResolvedValue({
      ...stored,
      telegramUsername: 'updated_user',
    });
    const changed = telegramContext({ from: { username: 'updated_user' } });
    await userContext(changed, async () => {});

    expect(client.registerUser).toHaveBeenCalledWith('41001', 'en', {
      telegramUserId: '41001',
      telegramUsername: 'updated_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    });
    expect(changed.state.user.telegramUsername).toBe('updated_user');
  });

  it('clears optional Telegram names when Telegram no longer returns them', async () => {
    const stored = {
      id: 'user-4',
      telegramChatId: '41001',
      langCode: 'en',
      telegramUserId: '41001',
      telegramUsername: 'tena_user',
      firstName: 'Abebe',
      lastName: 'Bekele',
    };
    client.getUser.mockResolvedValue(stored);

    await userContext(telegramContext(), async () => {});
    client.registerUser.mockResolvedValue({
      ...stored,
      telegramUsername: null,
      lastName: null,
    });

    const changed = telegramContext({ from: { username: null, last_name: null } });
    await userContext(changed, async () => {});

    expect(client.registerUser).toHaveBeenCalledWith('41001', 'en', {
      telegramUserId: '41001',
      telegramUsername: null,
      firstName: 'Abebe',
      lastName: null,
    });
  });
});
