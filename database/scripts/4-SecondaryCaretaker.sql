-- Adding a secondary caretaker
INSERT INTO smart_children.CARETAKER_PROFILE
    (FirstName, LastName, Phone, MailingAddress, Email, IsArchived)
VALUES
    ('Sara', 'Rivera', '4697776542', "12 Example Lane, Dallas, TX 75021", 'rivera@email.com', 0);

INSERT INTO smart_children.CHILD_CARETAKER
    (ChildFirstName, ChildLastName,
     CaretakerFirstName, CaretakerLastName,
     IsPrimaryCaretaker, IsArchived)
VALUES
    ('Leo', 'Rivera',
     'Sara', 'Rivera',
     0, 0);

SELECT * FROM smart_children.CHILD_CARETAKER cc
JOIN smart_children.CARETAKER_PROFILE cp
ON cc.CaretakerFirstName = cp.FirstName AND cc.CaretakerLastName = cp.LastName
    WHERE cc.ChildFirstName = 'Leo' AND cc.ChildLastName = 'Rivera'
    AND cc.CaretakerFirstName = 'Sara' AND cc.CaretakerLastName = 'Rivera';

# Removing (archive) a secondary caretaker
UPDATE smart_children.CARETAKER_PROFILE
SET IsArchived = 1,
    ArchivedOn = NOW()
WHERE FirstName = 'Sara' AND LastName = 'Rivera';

UPDATE smart_children.CHILD_CARETAKER
SET IsArchived = 1,
    ArchivedOn = NOW()
WHERE ChildFirstName = 'Leo'
  AND ChildLastName = 'Rivera'
  AND CaretakerFirstName = 'Sara'
  AND CaretakerLastName = 'Rivera'
  AND IsPrimaryCaretaker = 0;

SELECT * FROM smart_children.CHILD_CARETAKER cc
JOIN smart_children.CARETAKER_PROFILE cp
ON cc.CaretakerFirstName = cp.FirstName AND cc.CaretakerLastName = cp.LastName
    WHERE cc.ChildFirstName = 'Leo' AND cc.ChildLastName = 'Rivera'
    AND cc.CaretakerFirstName = 'Sara' AND cc.CaretakerLastName = 'Rivera';

