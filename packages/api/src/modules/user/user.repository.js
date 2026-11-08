import db from '../../config/database.js';

const USER_SELECTION = Object.freeze({
  id: true,
  telegramChatId: true,
  langCode: true,
  createdAt: true,
  updatedAt: true,
  profile: {
    select: {
      age: true,
      gender: true,
      religion: true,
      audience: true,
      createdAt: true,
      updatedAt: true,
    },
  },
});

export class UserRepository {
  async findByTelegramChatId(telegramChatId) {
    return db.user.findUnique({ where: { telegramChatId }, select: USER_SELECTION });
  }

  async upsertByTelegramChatId({ telegramChatId, langCode }) {
    return db.user.upsert({
      where: { telegramChatId },
      update: { langCode },
      create: { telegramChatId, langCode },
      select: USER_SELECTION,
    });
  }

  async upsertProfile(telegramChatId, profileData) {
    return db.user.update({
      where: { telegramChatId },
      data: {
        profile: {
          upsert: {
            create: profileData,
            update: profileData,
          },
        },
      },
      select: USER_SELECTION,
    });
  }

  async resetProfile(telegramChatId) {
    return db.$transaction(async transaction => {
      const user = await transaction.user.findUnique({
        where: { telegramChatId },
        select: { id: true },
      });
      if (!user) return null;

      await transaction.question.deleteMany({ where: { userId: user.id } });
      await transaction.user.delete({ where: { id: user.id } });
      return { deleted: true };
    });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({
      where: { code, isActive: true },
      select: { code: true },
    });
  }

  async isProfileOptionActive(type, code) {
    return db.profileOption.findFirst({
      where: { type, code, isActive: true },
      select: { id: true },
    });
  }
}

export default new UserRepository();
