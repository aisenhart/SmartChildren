-- Adding a new attendance entry for a child when dropping off
-- 1. Before
USE smart_children;
SELECT * FROM ATTENDANCE
WHERE ChildFirstName = 'Mia' AND ChildLastName = 'Rivera'
ORDER BY DroppedOffAt;

-- 2. Add the drop-off
INSERT INTO ATTENDANCE
    (ChildFirstName, ChildLastName, DroppedOffAt, DropoffCaretakerFirstName, DropoffCaretakerLastName)
VALUES
    ('Mia', 'Rivera', '2026-10-20 13:15:00', 'Maria', 'Rivera');

-- 3. After
SELECT * FROM ATTENDANCE
WHERE ChildFirstName = 'Mia' AND ChildLastName = 'Rivera'
ORDER BY DroppedOffAt;
