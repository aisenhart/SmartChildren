-- Viewing attendance for a particular day
USE smart_children;
SELECT * FROM ATTENDANCE
WHERE DATE(DroppedOffAt) = '2026-10-20'
ORDER BY DroppedOffAt;
