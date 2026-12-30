import { StickySafetyStore } from './sticky-safety';

function makeStore(row: { kind: string; expiresAt: Date } | null) {
  const upsert = jest.fn().mockResolvedValue(undefined);
  const prisma = {
    ragStickySafety: {
      findUnique: jest.fn().mockResolvedValue(row ? { userId: 'u1', ...row } : null),
      upsert,
      delete: jest.fn().mockResolvedValue(undefined),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  return { store: new StickySafetyStore(prisma as never), upsert };
}

const active = () => new Date(Date.now() + 60_000);

describe('StickySafetyStore.markNoRenew', () => {
  it('sets a lock when none is active', async () => {
    const { store, upsert } = makeStore(null);
    await store.markNoRenew('u1', 'dosage_intent');
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('does not renew the same kind', async () => {
    const { store, upsert } = makeStore({ kind: 'dosage_intent', expiresAt: active() });
    await store.markNoRenew('u1', 'dosage_intent');
    expect(upsert).not.toHaveBeenCalled();
  });

  it('upgrades an active dosage lock to emergency', async () => {
    const { store, upsert } = makeStore({ kind: 'dosage_intent', expiresAt: active() });
    await store.markNoRenew('u1', 'emergency');
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ kind: 'emergency' }),
      }),
    );
  });

  it('never downgrades emergency to dosage', async () => {
    const { store, upsert } = makeStore({ kind: 'emergency', expiresAt: active() });
    await store.markNoRenew('u1', 'dosage_intent');
    expect(upsert).not.toHaveBeenCalled();
  });
});
