BEGIN;

-- Register only the hotel-confirmed physical room identifiers. ON CONFLICT
-- preserves existing records and makes repeated runs safe.
INSERT INTO "Room" ("id", "categoryId", "code", "isActive", "createdAt", "updatedAt")
SELECT
  'room-keva-' || confirmed."code",
  category."id",
  confirmed."code",
  TRUE,
  NOW(),
  NOW()
FROM (VALUES
  ('301', 'standard'), ('302', 'standard'), ('303', 'standard'), ('304', 'standard'),
  ('305', 'standard'), ('306', 'standard'), ('307', 'standard'), ('308', 'standard'),
  ('309', 'deluxe'), ('310', 'deluxe'), ('311', 'deluxe'), ('312', 'deluxe')
) AS confirmed("code", "categorySlug")
JOIN "RoomCategory" category ON category."slug" = confirmed."categorySlug"
ON CONFLICT ("code") DO UPDATE
SET "isActive" = TRUE, "updatedAt" = NOW();

DO $$
DECLARE
  standard_count INTEGER;
  deluxe_count INTEGER;
  standard_total INTEGER;
  deluxe_total INTEGER;
  inactive_confirmed INTEGER;
  incorrect_assignments INTEGER;
BEGIN
  SELECT COUNT(*) INTO standard_total
  FROM "Room" room
  JOIN "RoomCategory" category ON category."id" = room."categoryId"
  WHERE category."slug" = 'standard';

  SELECT COUNT(*) INTO deluxe_total
  FROM "Room" room
  JOIN "RoomCategory" category ON category."id" = room."categoryId"
  WHERE category."slug" = 'deluxe';

  SELECT COUNT(*) INTO standard_count
  FROM "Room" room
  JOIN "RoomCategory" category ON category."id" = room."categoryId"
  WHERE category."slug" = 'standard' AND room."code" IN ('301','302','303','304','305','306','307','308');

  SELECT COUNT(*) INTO deluxe_count
  FROM "Room" room
  JOIN "RoomCategory" category ON category."id" = room."categoryId"
  WHERE category."slug" = 'deluxe' AND room."code" IN ('309','310','311','312');

  SELECT COUNT(*) INTO incorrect_assignments
  FROM (VALUES
    ('301', 'standard'), ('302', 'standard'), ('303', 'standard'), ('304', 'standard'),
    ('305', 'standard'), ('306', 'standard'), ('307', 'standard'), ('308', 'standard'),
    ('309', 'deluxe'), ('310', 'deluxe'), ('311', 'deluxe'), ('312', 'deluxe')
  ) AS confirmed("code", "categorySlug")
  LEFT JOIN "Room" room ON room."code" = confirmed."code"
  LEFT JOIN "RoomCategory" category ON category."id" = room."categoryId"
  WHERE category."slug" IS DISTINCT FROM confirmed."categorySlug";

  SELECT COUNT(*) INTO inactive_confirmed
  FROM "Room" room
  WHERE room."code" IN ('301','302','303','304','305','306','307','308','309','310','311','312')
    AND NOT room."isActive";

  IF standard_count <> 8 OR deluxe_count <> 4
    OR standard_total <> 8 OR deluxe_total <> 4
    OR inactive_confirmed <> 0 OR incorrect_assignments <> 0 THEN
    RAISE EXCEPTION 'Physical inventory verification failed (category totals %, %, confirmed counts %, %, inactive %, incorrect assignments %)',
      standard_total, deluxe_total, standard_count, deluxe_count, inactive_confirmed, incorrect_assignments;
  END IF;
END $$;

COMMIT;
