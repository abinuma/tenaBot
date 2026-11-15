import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/apiError.js';
import { parsePagination } from '../../utils/pagination.js';
import auditService from '../audit/audit.service.js';
import authRepository from '../auth/auth.repository.js';
import authService from '../auth/auth.service.js';
import staffRepository from './staff.repository.js';

const BCRYPT_COST = 12;

function toStaffDto(staff) {
  return {
    ...staff,
    roles: staff.roles.map(({ role }) => role),
    translatorLanguages: (staff.translatorLanguages ?? []).map(({ langCode }) => langCode),
  };
}

function activeLanguageCodes(languages) {
  return languages.map(({ code }) => code);
}

export class StaffService {
  async list(query) {
    const pagination = parsePagination(query);
    const [staff, total] = await Promise.all([
      staffRepository.findMany(pagination),
      staffRepository.count(),
    ]);

    return {
      staff: staff.map(toStaffDto),
      pagination: { page: pagination.page, limit: pagination.limit, total },
    };
  }

  async create(data, actorId) {
    if (data.roles.includes('TRANSLATOR')) {
      await this.requireActiveTranslatorLanguages(data.translatorLanguages);
    }
    const passwordHash = data.password
      ? await bcrypt.hash(data.password, BCRYPT_COST)
      : await bcrypt.hash(randomBytes(32).toString('hex'), BCRYPT_COST);

    const staffData = {
      email: data.email,
      name: data.name,
      roles: data.roles,
      translatorLanguages: data.translatorLanguages,
    };

    let staff;
    try {
      staff = await staffRepository.create({ ...staffData, passwordHash });
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new ConflictError('A staff account with this email already exists.');
      }
      throw err;
    }

    try {
      await auditService.log(actorId, 'STAFF_CREATED', 'Staff', staff.id, {
        email: staff.email,
        roles: (staff.roles || []).map(({ role }) => role),
        translatorLanguages: (staff.translatorLanguages || []).map(({ langCode }) => langCode),
      });

      const staffDto = toStaffDto(staff);
      if (staffDto.roles.includes('TRANSLATOR')) {
        const magicLink = await authService.generateMagicLink(staff.id, actorId);
        return { ...staffDto, magicLink };
      }
      return staffDto;
    } catch (postCreateErr) {
      try {
        await staffRepository.delete(staff.id);
      } catch {
        // preserve original error
      }
      throw postCreateErr;
    }
  }

  async update(id, data, actorId) {
    const existing = await this.requireStaff(id);
    this.ensureAdminKeepsAdminRole(existing, data, actorId);

    const existingRoles = existing.roles.map(({ role }) => role);
    const nextRoles = data.roles ?? existingRoles;
    const isTranslator = nextRoles.includes('TRANSLATOR');
    const assignedLanguages = (existing.translatorLanguages || []).map(({ langCode }) => langCode);
    const nextLanguages = isTranslator ? data.translatorLanguages ?? assignedLanguages : [];

    if (isTranslator && nextLanguages.length === 0) {
      throw new ValidationError('Select at least one language for a translator.', [
        { field: 'translatorLanguages', message: 'At least one language is required.' },
      ]);
    }
    if (!isTranslator && data.translatorLanguages?.length > 0) {
      throw new ValidationError('Languages can only be assigned to a translator.', [
        { field: 'translatorLanguages', message: 'Remove translator language assignments first.' },
      ]);
    }
    if (data.translatorLanguages) {
      const newlyAssigned = data.translatorLanguages.filter(code => !assignedLanguages.includes(code));
      await this.requireActiveTranslatorLanguages(newlyAssigned);
    }

    const updateData = {
      ...data,
      ...(!isTranslator && assignedLanguages.length ? { translatorLanguages: [] } : {}),
    };

    try {
      const staff = await staffRepository.update(id, updateData);
      await auditService.log(actorId, 'STAFF_UPDATED', 'Staff', staff.id, {
        changedFields: Object.keys(updateData),
      });
      return toStaffDto(staff);
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new ConflictError('A staff account with this email already exists.');
      }
      throw err;
    }
  }

  async setActive(id, isActive, actorId) {
    const existing = await this.requireStaff(id);
    if (!isActive && existing.id === actorId) {
      throw new ValidationError('You cannot deactivate your own account.');
    }

    if (!isActive) {
      await authRepository.revokeAllStaffSessions(existing.id);
      await authRepository.invalidateUnusedMagicLinks(existing.id);
    }

    const staff = await staffRepository.update(id, { isActive });
    await auditService.log(actorId, isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED', 'Staff', staff.id, {
      isActive,
    });
    return toStaffDto(staff);
  }

  async revokeSessions(id, actorId) {
    const staff = await this.requireStaff(id);
    await authRepository.revokeAllStaffSessions(staff.id);
    await authRepository.invalidateUnusedMagicLinks(staff.id);
    await auditService.log(actorId, 'STAFF_SESSIONS_REVOKED', 'Staff', staff.id);
    return { id: staff.id, revoked: true };
  }

  async generateMagicLink(id, actorId) {
    return authService.generateMagicLink(id, actorId);
  }

  async updatePassword(id, password, actorId) {
    const staff = await this.requireStaff(id);
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    await staffRepository.updatePassword(id, passwordHash);
    await authRepository.revokeAllStaffSessions(staff.id);
    await auditService.log(actorId, 'STAFF_PASSWORD_RESET', 'Staff', id);
  }

  async requireStaff(id) {
    const staff = await staffRepository.findById(id);
    if (!staff) throw new NotFoundError('Staff account not found.');
    return staff;
  }

  async requireActiveTranslatorLanguages(codes) {
    if (!codes.length) return;
    const activeCodes = activeLanguageCodes(await staffRepository.findActiveLanguageCodes(codes));
    const inactive = codes.filter(code => !activeCodes.includes(code));
    if (inactive.length) {
      throw new ValidationError('Translator languages must be active.',
        inactive.map(code => ({ field: 'translatorLanguages', message: `Unsupported or inactive language code: ${code}` }))
      );
    }
  }

  ensureAdminKeepsAdminRole(existing, data, actorId) {
    if (
      existing.id === actorId &&
      data.roles &&
      existing.roles.some(({ role }) => role === 'SUPER_ADMIN') &&
      !data.roles.includes('SUPER_ADMIN')
    ) {
      throw new ValidationError('You cannot remove your own Super Admin role.');
    }
  }
}

export default new StaffService();
