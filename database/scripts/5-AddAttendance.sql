-- Adding a new attendance entry for a child when dropping off
INSERT INTO smart_children.ATTENDANCE
    (ChildFirstName, ChildLastName, DroppedOffAt,
     DropoffCaretakerFirstName, DropoffCaretakerLastName)
VALUES
    ('Mia', 'Rivera', NOW(),
     'Maria', 'Rivera');

SELECT * FROM smart_children.ATTENDANCE
WHERE ChildFirstName = 'Mia' AND ChildLastName = 'Rivera'
AND DropoffCaretakerFirstName = 'Maria' AND DropoffCaretakerLastName = 'Rivera';
