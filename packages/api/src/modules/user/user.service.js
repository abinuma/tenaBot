import { NotFoundError, ValidationError } from '../../utils/apiError.js';
import { DEFAULT_LANGUAGE } from '../../utils/constants.js';
import userRepository from './user.repository.js';

export class UserService {
  async register(data) {
    await this.requireActiveLanguage(data.langCode);
    return userRepository.upsertByTelegramChatId(data);
  }

  async getProfile(telegramChatId) {
    return this.requireUser(telegramChatId);
  }

  async updateProfile(telegramChatId, profileData) {
    await this.requireUser(telegramChatId);
    if (profileData.age !== undefined && profileData.age !== null) {
      await this.requireActiveProfileOption('AGE_GROUP', 'age', profileData.age);
    }
    if (profileData.religion !== undefined && profileData.religion !== null) {
      await this.requireActiveProfileOption('RELIGION', 'religion', profileData.religion);
    }
    return userRepository.upsertProfile(telegramChatId, profileData);
  }

  async resetProfile(telegramChatId) {
    await this.requireUser(telegramChatId);
    const defaultLanguage = await userRepository.isLanguageActive(DEFAULT_LANGUAGE);
    if (!defaultLanguage) {
      throw new ValidationError('The default language is not active.', [
        { field: 'langCode', message: 'Amharic must be active to reset an account.' },
      ]);
    }
    return userRepository.resetProfile(telegramChatId, defaultLanguage.code);
  }

  async requireUser(telegramChatId) {
    const user = await userRepository.findByTelegramChatId(telegramChatId);
    if (!user) throw new NotFoundError('User not found.');
    return user;
  }

  async requireActiveLanguage(code) {
    const language = await userRepository.isLanguageActive(code);
    if (!language) {
      throw new ValidationError('langCode must reference an active language.', [
        { field: 'langCode', message: 'Unsupported or inactive language code.' },
      ]);
    }
  }

  async requireActiveProfileOption(type, field, code) {
    if (!(await userRepository.isProfileOptionActive(type, code))) {
      throw new ValidationError(`${field} must reference an active profile option.`, [
        { field, message: `Unsupported or inactive option code: ${code}` },
      ]);
    }
  }
}

export default new UserService();
