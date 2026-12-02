-- Viewing attendance for a particular child
USE smart_children;
SELECT * FROM ATTENDANCE
WHERE ChildFirstName = 'Mia'
  AND ChildLastName = 'Rivera'
ORDER BY DroppedOffAt DESC;
