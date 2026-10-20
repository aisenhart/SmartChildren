-- Modifying attendance entry for a child when picking up
UPDATE smart_children.ATTENDANCE
    SET PickupCaretakerFirstName = 'Maria',
        PickupCaretakerLastName = 'Rivera',
        PickedUpAt = NOW()
WHERE ChildFirstName = 'Mia'
  AND ChildLastName = 'Rivera'
  AND DroppedOffAt like '2026-10-20%'
  AND PickedUpAt IS NULL;

SELECT * FROM smart_children.ATTENDANCE
WHERE ChildFirstName = 'Mia'  AND ChildLastName = 'Rivera'
AND PickupCaretakerFirstName = 'Maria' AND PickupCaretakerLastName = 'Rivera'
AND PickedUpAt like '2026-10-20%';

-- Viewing attendance for a particular child
SELECT * FROM smart_children.ATTENDANCE
WHERE ChildFirstName = 'Mia'
  AND ChildLastName = 'Rivera'
ORDER BY DroppedOffAt DESC;

-- Viewing attendance for a particular day
SELECT * FROM smart_children.ATTENDANCE
WHERE DroppedOffAt like '2026-10-20%'
ORDER BY DroppedOffAt;
