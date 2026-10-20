-- Modifying attendance entry for a child when picking up
-- 1. Before
USE smart_children;
SELECT * FROM ATTENDANCE
WHERE ChildFirstName = 'Mia' AND ChildLastName = 'Rivera'
  AND DroppedOffAt = '2026-10-20 13:15:00';

-- 2. Add the pickup
UPDATE ATTENDANCE
    SET PickupCaretakerFirstName = 'Maria',
        PickupCaretakerLastName = 'Rivera',
        PickedUpAt = '2026-10-20 22:00:00'
WHERE ChildFirstName = 'Mia'
  AND ChildLastName = 'Rivera'
  AND DroppedOffAt = '2026-10-20 13:15:00'
  AND PickedUpAt IS NULL;

-- 3. After
SELECT * FROM ATTENDANCE
WHERE ChildFirstName = 'Mia' AND ChildLastName = 'Rivera'
  AND DroppedOffAt = '2026-10-20 13:15:00';
