-- Adding a child to the system
    -- see all children
SELECT * FROM smart_children.CHILD;

INSERT INTO smart_children.CHILD
    (FirstName, LastName, DateOfBirth, IsActive, EnrolledOn)
VALUES
    ('Sam', 'Nguyen', '2022-05-03 00:00:00', 1, NOW());

SELECT 
    FirstName, LastName, 
    DATE_FORMAT(DateOfBirth, '%m/%d/%Y') AS DateOfBirth,
    IsActive, EnrolledOn, WithdrawnOn
FROM smart_children.CHILD
    WHERE FirstName = 'Sam' AND LastName = 'Nguyen';

-- Removing (archiving) a child from the system
UPDATE CHILD
SET IsActive = 0,
    WithdrawnOn = NOW()
WHERE FirstName = 'Sam'
  AND LastName = 'Nguyen';

SELECT FirstName, LastName, IsActive, WithdrawnOn
FROM CHILD
WHERE FirstName = 'Sam'
  AND LastName = 'Nguyen';

-- Viewing all children in the system
SELECT * FROM CHILD
WHERE IsActive = 1;
