-- Removing (archiving) a child from the system
-- 1. Before
USE smart_children;
SELECT * FROM CHILD
WHERE FirstName = 'Sam' AND LastName = 'Nguyen';

-- 2. Archive the child
UPDATE CHILD
SET IsArchived = 1,
    WithdrawnOn = NOW()
WHERE FirstName = 'Sam'
  AND LastName = 'Nguyen';

-- 3. After
SELECT * FROM CHILD
WHERE FirstName = 'Sam' AND LastName = 'Nguyen';
