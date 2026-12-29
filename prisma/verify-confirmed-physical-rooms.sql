SELECT category."slug", COUNT(room."id") AS total_rooms,
       COUNT(room."id") FILTER (WHERE room."isActive") AS active_rooms,
       COUNT(DISTINCT room."code") AS distinct_identifiers
FROM "RoomCategory" category
LEFT JOIN "Room" room ON room."categoryId" = category."id"
WHERE category."slug" IN ('standard', 'deluxe')
GROUP BY category."slug"
ORDER BY category."slug";

SELECT room."code", category."slug" AS category, room."isActive"
FROM "Room" room
JOIN "RoomCategory" category ON category."id" = room."categoryId"
WHERE room."code" BETWEEN '301' AND '312'
ORDER BY room."code";

SELECT
  (SELECT COUNT(*) FROM "Booking") AS bookings,
  (SELECT COUNT(*) FROM "BookingRoomAllocation") AS allocations,
  (SELECT COUNT(*) FROM "BookedRoomNight") AS room_nights,
  (SELECT COUNT(*) FROM "BookingRoomAllocation" allocation
    LEFT JOIN "Room" room ON room."id" = allocation."roomId"
    WHERE room."id" IS NULL) AS orphan_allocations;
