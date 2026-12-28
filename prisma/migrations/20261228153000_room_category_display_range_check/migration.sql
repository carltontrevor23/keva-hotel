ALTER TABLE "RoomCategory"
  DROP CONSTRAINT "RoomCategory_displayRateRange_check";

ALTER TABLE "RoomCategory"
  ADD CONSTRAINT "RoomCategory_displayRateRange_check"
    CHECK (
      ("displayRateMinUgx" IS NULL AND "displayRateMaxUgx" IS NULL)
      OR (
        "displayRateMinUgx" IS NOT NULL
        AND "displayRateMaxUgx" IS NOT NULL
        AND "displayRateMinUgx" > 0
        AND "displayRateMaxUgx" >= "displayRateMinUgx"
      )
    );
