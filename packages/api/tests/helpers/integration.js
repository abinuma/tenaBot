import bcrypt from 'bcryptjs';
import { assertTestDatabase } from './testDatabase.js';

const password = 'integration-test-password';

export async function createIntegrationContext() {
  assertTestDatabase();
  const [{ default: app }, { default: db }] = await Promise.all([
    import('../../src/app.js'),
    import('../../src/config/database.js'),
  ]);

  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const manager = await db.staff.create({
    data: {
      email: `integration-manager-${suffix}@example.test`,
      passwordHash: await bcrypt.hash(password, 4),
      name: 'Integration Manager',
      roles: { create: [{ role: 'CONTENT_MANAGER' }] },
    },
  });
  const analyst = await db.staff.create({
    data: {
      email: `integration-analyst-${suffix}@example.test`,
      passwordHash: await bcrypt.hash(password, 4),
      name: 'Integration Analyst',
      roles: { create: [{ role: 'ANALYST' }] },
    },
  });
  const language = await db.language.upsert({
    where: { code: 'en' },
    update: { isActive: true, name: 'English' },
    create: { code: 'en', name: 'English' },
  });
  const category = await db.category.create({
    data: {
      slug: `integration-${suffix}`,
      translations: { create: [{ langCode: language.code, name: 'Integration' }] },
    },
  });

  async function createContent(status, translationStatus, title) {
    return db.content.create({
      data: {
        status,
        categoryId: category.id,
        authorId: manager.id,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
        translations: {
          create: [{ langCode: language.code, title, body: `${title} body`, status: translationStatus }],
        },
      },
      include: { translations: true },
    });
  }

  const published = await createContent('PUBLISHED', 'PUBLISHED', 'Visible published item');
  const draft = await createContent('DRAFT', 'DRAFT', 'Hidden draft item');
  const unpublishedTranslation = await createContent('PUBLISHED', 'DRAFT', 'Hidden translation item');

  return {
    app,
    db,
    password,
    manager,
    analyst,
    language,
    category,
    published,
    draft,
    unpublishedTranslation,
    async cleanup() {
      const contentIds = [published.id, draft.id, unpublishedTranslation.id];
      await db.auditLog.deleteMany({ where: { actorId: { in: [manager.id, analyst.id] } } });
      await db.contentTranslation.deleteMany({ where: { contentId: { in: contentIds } } });
      await db.content.deleteMany({ where: { id: { in: contentIds } } });
      await db.categoryTranslation.deleteMany({ where: { categoryId: category.id } });
      await db.category.deleteMany({ where: { id: category.id } });
      await db.staffSession.deleteMany({ where: { staffId: { in: [manager.id, analyst.id] } } });
      await db.staffRole.deleteMany({ where: { staffId: { in: [manager.id, analyst.id] } } });
      await db.staff.deleteMany({ where: { id: { in: [manager.id, analyst.id] } } });
      await db.$disconnect();
    },
  };
}

export async function login(app, email, password) {
  const { default: request } = await import('supertest');
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  return { response, token: response.body.data?.accessToken };
}
