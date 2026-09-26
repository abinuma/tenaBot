import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createIntegrationContext, login } from '../helpers/integration.js';

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL?.trim());

describe.skipIf(!hasTestDatabase)('content API integration', () => {
  let context;
  let managerToken;
  let analystToken;

  beforeAll(async () => {
    context = await createIntegrationContext();
    ({ token: managerToken } = await login(context.app, context.manager.email, context.password));
    ({ token: analystToken } = await login(context.app, context.analyst.email, context.password));
  });

  afterAll(async () => {
    if (context) await context.cleanup();
  });

  it('authenticates staff with valid credentials and rejects invalid credentials', async () => {
    const success = await request(context.app)
      .post('/api/v1/auth/login')
      .send({ email: context.manager.email, password: context.password });
    const failure = await request(context.app)
      .post('/api/v1/auth/login')
      .send({ email: context.manager.email, password: 'wrong-password' });

    expect(success.status).toBe(200);
    expect(success.body.data).toMatchObject({ tokenType: 'Bearer' });
    expect(success.body.data.accessToken).toEqual(expect.any(String));
    expect(failure.status).toBe(401);
  });

  it('requires authentication and enforces roles on administrative endpoints', async () => {
    const anonymous = await request(context.app).get('/api/v1/content');
    const forbidden = await request(context.app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ slug: 'blocked', translations: [{ langCode: 'en', name: 'Blocked' }] });
    const permitted = await request(context.app)
      .get('/api/v1/content')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(anonymous.status).toBe(401);
    expect(forbidden.status).toBe(403);
    expect(permitted.status).toBe(200);
  });

  it('rejects malformed content payloads before database writes', async () => {
    const response = await request(context.app)
      .post('/api/v1/content')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ categoryId: 'not-a-uuid', translations: [] });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.length).toBeGreaterThan(0);
  });

  it('returns only content and translations that are published in the requested language', async () => {
    const response = await request(context.app)
      .get('/api/v1/content/published')
      .set('x-api-key', process.env.BOT_API_KEY)
      .query({ categoryId: context.category.id, lang: 'en' });

    expect(response.status).toBe(200);
    expect(response.body.data.map(item => item.id)).toEqual([context.published.id]);
    expect(response.body.data[0].title).toBe('Visible published item');
    expect(response.body.meta).toMatchObject({ total: 1, page: 1, limit: 20, totalPages: 1 });
  });

  it('requires the bot API key and validates published-content query parameters', async () => {
    const unauthorized = await request(context.app)
      .get('/api/v1/content/published')
      .query({ categoryId: context.category.id, lang: 'en' });
    const invalid = await request(context.app)
      .get('/api/v1/content/published')
      .set('x-api-key', process.env.BOT_API_KEY)
      .query({ categoryId: 'invalid', lang: 'en' });

    expect(unauthorized.status).toBe(401);
    expect(invalid.status).toBe(400);
  });
});
