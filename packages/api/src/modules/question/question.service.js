import { NotFoundError, ValidationError } from '../../utils/apiError.js';
import { parsePagination } from '../../utils/pagination.js';
import auditService from '../audit/audit.service.js';
import notificationService from '../notification/notification.service.js';
import questionRepository from './question.repository.js';

export class QuestionService {
  /**
   * Bot-facing: create a question from a Telegram user.
   * Looks up the internal userId from telegramChatId.
   */
  async create(data) {
    const user = await questionRepository.findUserByTelegramChatId(data.telegramChatId);
    if (!user) {
      throw new NotFoundError('User not found. Please register first.');
    }

    await this.requireActiveLanguage(data.langCode);

    if (data.categoryId) {
      const option = await questionRepository.findQuestionSubmissionCategory(data.categoryId);
      const isLegacySubmissionOption = option?.actionType === 'QUESTION_SUBMISSION'
        && Boolean(option.parentCategoryId);
      const isEnabledTopicOption = option?.actionType === 'TOPIC'
        && option.showQuestionSubmission;
      if (
        !option ||
        !option.isActive ||
        !option.translations.some(translation => translation.langCode === data.langCode) ||
        (!isLegacySubmissionOption && !isEnabledTopicOption) ||
        (isLegacySubmissionOption && (!option.parent?.isActive || option.parent.actionType !== 'TOPIC'))
      ) {
        throw new ValidationError('This question/idea option is no longer available. Please open the topic again.');
      }

      const profile = user.profile ?? {};
      const matchesAudience = category =>
        (!category.targetAgeGroups?.length || category.targetAgeGroups.includes(profile.age)) &&
        (!category.targetGenders?.length || category.targetGenders.includes(profile.gender)) &&
        (!category.targetReligions?.length || category.targetReligions.includes(profile.religion));
      if (!matchesAudience(option) || (isLegacySubmissionOption && !matchesAudience(option.parent))) {
        throw new ValidationError('This question/idea option is not available for your current profile.');
      }
    }

    const question = await questionRepository.create({
      userId: user.id,
      langCode: data.langCode,
      body: data.body,
      categoryId: data.categoryId,
    });

    await auditService.log(null, 'QUESTION_CREATED', 'Question', question.id, {
      userId: user.id,
      telegramChatId: data.telegramChatId,
      langCode: data.langCode,
      categoryId: data.categoryId ?? null,
    });

    return question;
  }

  /**
   * Admin-facing: list questions with optional status filter, sorted oldest-first.
   */
  async list(query) {
    const pagination = parsePagination(query);
    const [questions, total] = await questionRepository.findMany({
      status: query.status,
      ...pagination,
    });
    return {
      questions,
      pagination: { page: pagination.page, limit: pagination.limit, total },
    };
  }

  /**
   * Admin-facing: get a single question with its responses.
   */
  async get(id) {
    return this.requireQuestion(id);
  }

  /**
   * Admin-facing: respond to a question.
   * - Creates the response record.
   * - Updates question status to ANSWERED.
   * - Triggers Telegram notification with auto-appended disclaimer.
   */
  async respond(questionId, responseBody, staff) {
    const question = await this.requireQuestion(questionId);

    if (question.status === 'ANSWERED') {
      throw new ValidationError('This question has already been answered.');
    }

    const response = await questionRepository.createResponse(questionId, staff.id, responseBody);
    const updatedQuestion = await questionRepository.updateStatus(questionId, 'ANSWERED');

    await auditService.log(staff.id, 'QUESTION_RESPONDED', 'Question', questionId, {
      responseId: response.id,
      previousStatus: question.status,
    });

    // Fire notification via the notification module — never call Telegram directly.
    await notificationService.sendQuestionResponse(question.user.telegramChatId, {
      questionBody: question.body,
      responseBody,
    });

    return { question: updatedQuestion, response };
  }

  // ── helpers ────────────────────────────────────────────────────────────

  async requireQuestion(id) {
    const question = await questionRepository.findById(id);
    if (!question) throw new NotFoundError('Question not found.');
    return question;
  }

  async requireActiveLanguage(code) {
    if (!(await questionRepository.isLanguageActive(code))) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'langCode', message: `Unsupported or inactive language code: ${code}` },
      ]);
    }
  }
}

export default new QuestionService();
