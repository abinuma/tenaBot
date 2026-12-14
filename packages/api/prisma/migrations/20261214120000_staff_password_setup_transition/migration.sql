-- Move existing translator accounts from direct magic-link sign-in to password setup.
-- Only authentication hashes, outstanding login links, and existing staff sessions are changed;
-- staff records, roles, permissions, and all other staff data remain intact.
UPDATE "Staff" AS staff
SET "passwordHash" = '!tenalink:password-setup-required', "updatedAt" = CURRENT_TIMESTAMP
WHERE EXISTS (
  SELECT 1 FROM "StaffRole" AS role
  WHERE role."staffId" = staff."id" AND role."role" = 'TRANSLATOR'
)
AND NOT EXISTS (
  SELECT 1 FROM "StaffRole" AS admin_role
  WHERE admin_role."staffId" = staff."id" AND admin_role."role" = 'SUPER_ADMIN'
);

UPDATE "MagicLink"
SET "usedAt" = CURRENT_TIMESTAMP
WHERE "usedAt" IS NULL;

UPDATE "StaffSession" AS session
SET "revokedAt" = CURRENT_TIMESTAMP
WHERE session."revokedAt" IS NULL
  AND EXISTS (
    SELECT 1 FROM "StaffRole" AS role
    WHERE role."staffId" = session."staffId" AND role."role" = 'TRANSLATOR'
  );
