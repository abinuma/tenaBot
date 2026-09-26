import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repo, audit, notification } = vi.hoisted(() => ({
  repo: { findUserByTelegramChatId: vi.fn(), create: vi.fn(), findMany: vi.fn(), findById: vi.fn(), isLanguageActive: vi.fn(), createResponse: vi.fn(), updateStatus: vi.fn() },
  audit: { log: vi.fn() }, notification: { sendQuestionResponse: vi.fn() },
}));
vi.mock('../../src/modules/question/question.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));
vi.mock('../../src/modules/notification/notification.service.js', () => ({ default: notification }));
const { QuestionService } = await import('../../src/modules/question/question.service.js');
const { NotFoundError, ValidationError } = await import('../../src/utils/apiError.js');

describe('QuestionService', () => {
  let service;
  beforeEach(() => {
    vi.clearAllMocks(); service = new QuestionService();
    repo.findUserByTelegramChatId.mockResolvedValue({ id: 'user-1' });
    repo.isLanguageActive.mockResolvedValue({ code: 'en' });
    audit.log.mockResolvedValue(undefined); notification.sendQuestionResponse.mockResolvedValue(undefined);
  });
  it('creates questions for registered users using an active language', async () => {
    repo.create.mockResolvedValue({ id: 'question-1' });
    await expect(service.create({ telegramChatId: '123', langCode: 'en', body: 'Question?' })).resolves.toEqual({ id: 'question-1' });
    expect(repo.create).toHaveBeenCalledWith({ userId: 'user-1', langCode: 'en', body: 'Question?' });
    expect(audit.log).toHaveBeenCalledWith(null, 'QUESTION_CREATED', 'Question', 'question-1', { userId: 'user-1', telegramChatId: '123', langCode: 'en' });
  });
  it('rejects unknown users and inactive question languages', async () => {
    repo.findUserByTelegramChatId.mockResolvedValue(null);
    await expect(service.create({ telegramChatId: 'missing', langCode: 'en' })).rejects.toBeInstanceOf(NotFoundError);
    repo.findUserByTelegramChatId.mockResolvedValue({ id: 'user-1' }); repo.isLanguageActive.mockResolvedValue(null);
    await expect(service.create({ telegramChatId: '123', langCode: 'xx' })).rejects.toBeInstanceOf(ValidationError);
    expect(repo.create).not.toHaveBeenCalled();
  });
  it('lists questions with filter and pagination, and gets a question', async () => {
    repo.findMany.mockResolvedValue([[{ id: 'question-1' }], 1]);
    await expect(service.list({ status: 'PENDING', page: '2', limit: '5' })).resolves.toEqual({
      questions: [{ id: 'question-1' }], pagination: { page: 2, limit: 5, total: 1 },
    });
    expect(repo.findMany).toHaveBeenCalledWith({ status: 'PENDING', page: 2, limit: 5, skip: 5, take: 5 });
    repo.findById.mockResolvedValue({ id: 'question-1' });
    await expect(service.get('question-1')).resolves.toEqual({ id: 'question-1' });
  });
  it('responds once, records the previous status and notifies the Telegram user', async () => {
    repo.findById.mockResolvedValue({ id: 'question-1', status: 'PENDING', body: 'Help?', user: { telegramChatId: '123' } });
    repo.createResponse.mockResolvedValue({ id: 'response-1' }); repo.updateStatus.mockResolvedValue({ id: 'question-1', status: 'ANSWERED' });
    await expect(service.respond('question-1', 'Seek care.', { id: 'staff-1' })).resolves.toEqual({
      question: { id: 'question-1', status: 'ANSWERED' }, response: { id: 'response-1' },
    });
    expect(repo.createResponse).toHaveBeenCalledWith('question-1', 'staff-1', 'Seek care.');
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'QUESTION_RESPONDED', 'Question', 'question-1', { responseId: 'response-1', previousStatus: 'PENDING' });
    expect(notification.sendQuestionResponse).toHaveBeenCalledWith('123', { questionBody: 'Help?', responseBody: 'Seek care.' });
  });
  it('rejects answered questions and missing question records', async () => {
    repo.findById.mockResolvedValue({ id: 'question-1', status: 'ANSWERED' });
    await expect(service.respond('question-1', 'Again', { id: 'staff-1' })).rejects.toBeInstanceOf(ValidationError);
    expect(repo.createResponse).not.toHaveBeenCalled();
    repo.findById.mockResolvedValue(null);
    await expect(service.get('missing')).rejects.toBeInstanceOf(NotFoundError);
  });
});
