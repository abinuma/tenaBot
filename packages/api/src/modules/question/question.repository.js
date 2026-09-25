import db from '../../config/database.js';

const QUESTION_SELECTION = Object.freeze({
  id: true,
  userId: true,
  langCode: true,
  body: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      telegramChatId: true,
      langCode: true,
    },
  },
  responses: {
    select: {
      id: true,
      staffId: true,
      body: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  },
});

export class QuestionRepository {
  async findMany({ status, skip, take }) {
    const where = status ? { status } : {};
    return db.$transaction([
      db.question.findMany({
        where,
        select: QUESTION_SELECTION,
        orderBy: { createdAt: 'asc' }, // oldest first (queue)
        skip,
        take,
      }),
      db.question.count({ where }),
    ]);
  }

  async findById(id) {
    return db.question.findUnique({
      where: { id },
      select: QUESTION_SELECTION,
    });
  }

  async create(data) {
    return db.question.create({
      data: {
        userId: data.userId,
        langCode: data.langCode,
        body: data.body,
      },
      select: QUESTION_SELECTION,
    });
  }

  async updateStatus(id, status) {
    return db.question.update({
      where: { id },
      data: { status },
      select: QUESTION_SELECTION,
    });
  }

  async createResponse(questionId, staffId, body) {
    return db.questionResponse.create({
      data: { questionId, staffId, body },
      select: {
        id: true,
        questionId: true,
        staffId: true,
        body: true,
        createdAt: true,
      },
    });
  }

  async findUserByTelegramChatId(telegramChatId) {
    return db.user.findUnique({
      where: { telegramChatId },
      select: { id: true, telegramChatId: true, langCode: true },
    });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({
      where: { code, isActive: true },
      select: { code: true },
    });
  }
}

export default new QuestionRepository();
