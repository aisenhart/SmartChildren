-- Removing (archiving) a secondary caretaker
-- 1. Before
USE smart_children;
SELECT * FROM CARETAKER_PROFILE
WHERE FirstName = 'Sara' AND LastName = 'Rivera';

SELECT * FROM CHILD_CARETAKER
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND CaretakerFirstName = 'Sara' AND CaretakerLastName = 'Rivera';

-- 2. Archive the secondary caretaker
UPDATE CARETAKER_PROFILE
SET IsArchived = 1,
    ArchivedOn = NOW()
WHERE FirstName = 'Sara' AND LastName = 'Rivera';

UPDATE CHILD_CARETAKER
SET IsArchived = 1,
    ArchivedOn = NOW()
WHERE ChildFirstName = 'Leo'
  AND ChildLastName = 'Rivera'
  AND CaretakerFirstName = 'Sara'
  AND CaretakerLastName = 'Rivera'
  AND IsPrimaryCaretaker = 0;

-- 3. After
SELECT * FROM CARETAKER_PROFILE
WHERE FirstName = 'Sara' AND LastName = 'Rivera';

SELECT * FROM CHILD_CARETAKER
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND CaretakerFirstName = 'Sara' AND CaretakerLastName = 'Rivera';
