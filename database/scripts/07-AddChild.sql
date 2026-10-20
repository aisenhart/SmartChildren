-- Adding a child to the system
-- 1. Before
USE smart_children;
SELECT * FROM CHILD
WHERE FirstName = 'Sam' AND LastName = 'Nguyen';

-- 2. Add the child
INSERT INTO CHILD
    (FirstName, LastName, DateOfBirth, IsArchived, EnrolledOn)
VALUES
    ('Sam', 'Nguyen', '2022-05-03', 0, NOW());

-- 3. After
SELECT * FROM CHILD
WHERE FirstName = 'Sam' AND LastName = 'Nguyen';
