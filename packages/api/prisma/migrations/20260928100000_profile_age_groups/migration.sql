ALTER TABLE "UserProfile"
ALTER COLUMN "age" TYPE TEXT USING CASE
  WHEN "age" IS NULL THEN NULL
  WHEN "age" < 18 THEN 'under_18'
  WHEN "age" < 25 THEN '18_24'
  WHEN "age" < 35 THEN '25_34'
  WHEN "age" < 45 THEN '35_44'
  ELSE '45_plus'
END;
