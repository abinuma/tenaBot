import { AuthorizationError, NotFoundError, ValidationError } from '../../utils/apiError.js';
import { parsePagination } from '../../utils/pagination.js';
import auditService from '../audit/audit.service.js';
import contentRepository from './content.repository.js';

const TRANSITIONS = Object.freeze({
  DRAFT: { UNDER_REVIEW: { roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] } },
  UNDER_REVIEW: {
    APPROVED: { roles: ['HEALTH_REVIEWER', 'SUPER_ADMIN'], reviewed: true },
    REJECTED: { roles: ['HEALTH_REVIEWER', 'SUPER_ADMIN'], nextStatus: 'DRAFT' },
  },
  APPROVED: { PUBLISHED: { roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'], published: true } },
  PUBLISHED: {
    UNPUBLISHED: { roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] },
    ARCHIVED: { roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] },
  },
  UNPUBLISHED: { DRAFT: { roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] } },
});

function toPublishedContent(content) {
  const [translation] = content.translations;
  return {
    id: content.id,
    categoryId: content.categoryId,
    contentType: content.contentType,
    publishedAt: content.publishedAt,
    ...translation,
  };
}

export class ContentService {
  async listPublished(query) {
    await this.requireActiveLanguage(query.lang);
    const pagination = parsePagination(query);
    const [content, total] = await contentRepository.findPublished({
      categoryId: query.categoryId,
      categoryIds: query.categoryIds,
      contentType: query.contentType,
      rootContent: query.rootContent === 'true',
      langCode: query.lang,
      ...pagination,
    });
    return {
      content: content.map(toPublishedContent),
      pagination: { page: pagination.page, limit: pagination.limit, total },
    };
  }

  async list(query) {
    const pagination = parsePagination(query);
    const [content, total] = await contentRepository.findMany({
      ...pagination,
      categoryId: query.categoryId,
      contentType: query.contentType,
    });
    return { content, pagination: { page: pagination.page, limit: pagination.limit, total } };
  }

  async get(id) {
    return this.requireContent(id);
  }

  async create(data, actorId) {
    if (data.categoryId) await this.requireCategory(data.categoryId, data.contentType);
    else if (data.contentType !== 'INTRODUCTION') {
      throw new ValidationError('Articles must be assigned to a leaf topic.', [
        { field: 'categoryId', message: 'Choose a leaf topic for article content.' },
      ]);
    }
    await Promise.all(data.translations.map(({ langCode }) => this.requireActiveLanguage(langCode)));
    const content = await contentRepository.create({ ...data, authorId: actorId });
    await auditService.log(actorId, 'CONTENT_CREATED', 'Content', content.id, {
      categoryId: content.categoryId,
      translationLanguages: content.translations.map(({ langCode }) => langCode),
    });
    return content;
  }

  async update(id, data, actorId) {
    const content = await this.requireContent(id);
    if (data.categoryId) await this.requireCategory(data.categoryId, content.contentType);
    if (data.categoryId === null && content.contentType !== 'INTRODUCTION') {
      throw new ValidationError('Articles must be assigned to a leaf topic.', [
        { field: 'categoryId', message: 'Only introductory content can be placed at the root level.' },
      ]);
    }
    const updatedContent = await contentRepository.update(id, data);
    await auditService.log(actorId, 'CONTENT_UPDATED', 'Content', updatedContent.id, {
      changedFields: Object.keys(data),
    });
    return updatedContent;
  }

  async updateStatus(id, requestedStatus, staff) {
    const content = await this.requireContent(id);
    const transition = TRANSITIONS[content.status]?.[requestedStatus];
    if (!transition) {
      throw new ValidationError(`Cannot transition content from ${content.status} to ${requestedStatus}.`);
    }
    if (!staff.roles.some(role => transition.roles.includes(role))) {
      throw new AuthorizationError('You do not have permission for this content transition.');
    }

    const status = transition.nextStatus ?? requestedStatus;
    const updateData = { status };
    if (transition.reviewed) {
      updateData.reviewerId = staff.id;
      updateData.reviewedAt = new Date();
    }
    if (transition.published) updateData.publishedAt = new Date();
    if (requestedStatus === 'REJECTED') {
      updateData.reviewerId = null;
      updateData.reviewedAt = null;
    }

    const updated = await contentRepository.update(id, updateData);
    await auditService.log(staff.id, 'CONTENT_STATUS_CHANGED', 'Content', id, {
      from: content.status,
      requestedStatus,
      to: status,
    });
    return updated;
  }

  async remove(id, actorId) {
    await this.requireContent(id);
    await contentRepository.delete(id);
    await auditService.log(actorId, 'CONTENT_DELETED', 'Content', id);
  }

  async requireContent(id) {
    const content = await contentRepository.findById(id);
    if (!content) throw new NotFoundError('Content not found.');
    return content;
  }

  async requireCategory(id, contentType = 'ARTICLE') {
    const category = await contentRepository.categoryExists(id);
    if (!category) {
      throw new ValidationError('categoryId must reference an existing category.', [
        { field: 'categoryId', message: 'Category not found.' },
      ]);
    }
    if (category.actionType !== 'TOPIC') {
      throw new ValidationError('Special actions cannot contain content.', [
        { field: 'categoryId', message: 'Choose a topic category instead.' },
      ]);
    }
    if (contentType === 'ARTICLE' && category.subcategories.length) {
      throw new ValidationError('Articles must be assigned to a leaf topic.', [
        { field: 'categoryId', message: 'Choose one of this topic’s subtopics.' },
      ]);
    }
  }

  async requireActiveLanguage(code) {
    if (!(await contentRepository.isLanguageActive(code))) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'lang', message: `Unsupported or inactive language code: ${code}` },
      ]);
    }
  }
}

export default new ContentService();
