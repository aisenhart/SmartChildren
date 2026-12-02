-- Adding a secondary caretaker
-- 1. Before
USE smart_children;
SELECT * FROM CARETAKER_PROFILE
WHERE FirstName = 'Sara' AND LastName = 'Rivera';

SELECT * FROM CHILD_CARETAKER
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND CaretakerFirstName = 'Sara' AND CaretakerLastName = 'Rivera';

-- 2. Add the secondary caretaker
INSERT INTO CARETAKER_PROFILE
    (FirstName, LastName, Phone, MailingAddress, Email, IsArchived)
VALUES
    ('Sara', 'Rivera', '4697776542', '12 Example Lane, Dallas, TX 75021', 'rivera@email.com', 0);

INSERT INTO CHILD_CARETAKER
    (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName, IsPrimaryCaretaker, IsArchived)
VALUES
    ('Leo', 'Rivera','Sara', 'Rivera', 0, 0);

-- 3. After
SELECT * FROM CARETAKER_PROFILE
WHERE FirstName = 'Sara' AND LastName = 'Rivera';

SELECT * FROM CHILD_CARETAKER
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND CaretakerFirstName = 'Sara' AND CaretakerLastName = 'Rivera';
