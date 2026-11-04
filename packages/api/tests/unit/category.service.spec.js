import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repo, audit } = vi.hoisted(() => ({
  repo: {
    findActiveLocalized: vi.fn(), findMany: vi.fn(), findById: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(),
    createTranslation: vi.fn(), updateTranslation: vi.fn(), deleteTranslation: vi.fn(), isLanguageActive: vi.fn(),
  },
  audit: { log: vi.fn() },
}));
vi.mock('../../src/modules/category/category.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));
const { CategoryService } = await import('../../src/modules/category/category.service.js');
const { ConflictError, NotFoundError, ValidationError } = await import('../../src/utils/apiError.js');

describe('CategoryService', () => {
  let service;
  beforeEach(() => {
    vi.clearAllMocks(); service = new CategoryService();
    repo.isLanguageActive.mockResolvedValue({ code: 'en' });
    repo.findById.mockResolvedValue({ id: 'category-1', slug: 'health' });
    audit.log.mockResolvedValue(undefined);
  });

  it('lists localized categories and verifies the requested language', async () => {
    repo.findActiveLocalized.mockResolvedValue([{ id: 'category-1', slug: 'health', translations: [{ name: 'Health' }] }]);
    await expect(service.listLocalized('en')).resolves.toEqual([{ id: 'category-1', slug: 'health', name: 'Health' }]);
    const categories = [{ id: 'category-1', slug: 'health' }]; repo.findMany.mockResolvedValue(categories);
    await expect(service.list()).resolves.toBe(categories);
  });

  it('keeps parent topics visible when a matching child is targeted to the profile', async () => {
    repo.findActiveLocalized.mockResolvedValue([
      {
        id: 'root',
        parentCategoryId: null,
        targetAgeGroups: [],
        targetGenders: [],
        targetReligions: [],
        translations: [{ name: 'Root' }],
      },
      {
        id: 'child-match',
        parentCategoryId: 'root',
        targetAgeGroups: ['18_24'],
        targetGenders: ['female'],
        targetReligions: [],
        translations: [{ name: 'Matching child' }],
      },
      {
        id: 'child-hidden',
        parentCategoryId: 'root',
        targetAgeGroups: ['45_plus'],
        targetGenders: ['male'],
        targetReligions: [],
        translations: [{ name: 'Other child' }],
      },
    ]);
    repo.findProfileByTelegramChatId.mockResolvedValue({
      profile: { age: '18_24', gender: 'female', religion: null },
    });

    const result = await service.listLocalized('en', '123');

    expect(result.map(category => category.id)).toEqual(['root', 'child-match']);
  });

  it('delegates category listing and gets a category by id', async () => {
    const rows = [{ id: 'category-1' }]; repo.findMany.mockResolvedValue(rows);
    await expect(service.list()).resolves.toBe(rows);
    await expect(service.get('category-1')).resolves.toEqual({ id: 'category-1', slug: 'health' });
  });

  it('creates categories and writes audit metadata', async () => {
    const data = { slug: 'health', translations: [{ langCode: 'en', name: 'Health' }] };
    repo.create.mockResolvedValue({ id: 'category-1', slug: 'health', translations: data.translations });
    await service.create(data, 'staff-1');
    expect(repo.create).toHaveBeenCalledWith(data);
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'CATEGORY_CREATED', 'Category', 'category-1', {
      slug: 'health', translationLanguages: ['en'],
    });
  });

  it('maps duplicate category creation and rejects inactive languages', async () => {
    repo.create.mockRejectedValue({ code: 'P2002' });
    const data = { slug: 'health', translations: [{ langCode: 'en' }] };
    await expect(service.create(data, 'staff-1')).rejects.toBeInstanceOf(ConflictError);
    repo.create.mockClear(); repo.isLanguageActive.mockResolvedValue(null);
    await expect(service.create(data, 'staff-1')).rejects.toBeInstanceOf(ValidationError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('updates categories and maps duplicate slugs', async () => {
    repo.update.mockResolvedValue({ id: 'category-1', slug: 'wellness' });
    await service.update('category-1', { slug: 'wellness' }, 'staff-1');
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'CATEGORY_UPDATED', 'Category', 'category-1', { changedFields: ['slug'] });
    repo.update.mockRejectedValue({ code: 'P2002' });
    await expect(service.update('category-1', { slug: 'taken' }, 'staff-1')).rejects.toBeInstanceOf(ConflictError);
  });

  it('deletes categories and prevents deletion when content references them', async () => {
    repo.delete.mockResolvedValue(undefined);
    await service.remove('category-1', 'staff-1');
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'CATEGORY_DELETED', 'Category', 'category-1', { slug: 'health' });
    repo.delete.mockRejectedValue({ code: 'P2003' });
    await expect(service.remove('category-1', 'staff-1')).rejects.toBeInstanceOf(ConflictError);
  });

  it('creates category translations and maps duplicates', async () => {
    repo.createTranslation.mockResolvedValue({ langCode: 'en' });
    await service.createTranslation('category-1', { langCode: 'en', name: 'Health' }, 'staff-1');
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'CATEGORY_TRANSLATION_CREATED', 'Category', 'category-1', { langCode: 'en' });
    repo.createTranslation.mockRejectedValue({ code: 'P2002' });
    await expect(service.createTranslation('category-1', { langCode: 'en' }, 'staff-1')).rejects.toBeInstanceOf(ConflictError);
  });

  it('updates and removes category translations, mapping missing translations', async () => {
    repo.updateTranslation.mockResolvedValue({ name: 'Wellness' });
    await service.updateTranslation('category-1', 'en', { name: 'Wellness' }, 'staff-1');
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'CATEGORY_TRANSLATION_UPDATED', 'Category', 'category-1', { langCode: 'en', changedFields: ['name'] });
    repo.updateTranslation.mockRejectedValue({ code: 'P2025' });
    await expect(service.updateTranslation('category-1', 'en', {}, 'staff-1')).rejects.toBeInstanceOf(NotFoundError);
    repo.deleteTranslation.mockResolvedValue(undefined);
    await service.removeTranslation('category-1', 'en', 'staff-1');
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'CATEGORY_TRANSLATION_DELETED', 'Category', 'category-1', { langCode: 'en' });
    repo.deleteTranslation.mockRejectedValue({ code: 'P2025' });
    await expect(service.removeTranslation('category-1', 'en', 'staff-1')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('reports missing categories and inactive languages', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(service.get('missing')).rejects.toBeInstanceOf(NotFoundError);
    repo.findById.mockResolvedValue({ id: 'category-1' }); repo.isLanguageActive.mockResolvedValue(null);
    await expect(service.createTranslation('category-1', { langCode: 'xx' }, 'staff-1')).rejects.toBeInstanceOf(ValidationError);
  });
});
