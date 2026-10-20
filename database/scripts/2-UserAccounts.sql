-- Adding a new user to the system (may be a staff member or caretaker)
INSERT INTO smart_children.USER_ACCOUNT
    (UserName, Email, Role, IsArchived, CreatedOn)
VALUES
    ('mpepper11', 'mary@example.com', 'Caretaker', 0, NOW());

INSERT INTO smart_children.CARETAKER_PROFILE
    (FirstName, LastName, Username, Phone, MailingAddress, Email, IsArchived)
VAlUES
    ('Mary', 'Pepper', 'mpepper11', '4698760091', "09 Example Street, Dallas, TX 75021", 'mary@example.com', 0);

SELECT * FROM smart_children.USER_ACCOUNT ua
JOIN smart_children.CARETAKER_PROFILE cp
ON ua.Username = cp.Username
WHERE cp.FirstName = 'Mary' AND cp.LastName = 'Pepper';

-- Modifying a user’s profile (may be a staff member’s or caretaker’s)
START TRANSACTION;
UPDATE smart_children.USER_ACCOUNT
    SET Email = 'mary@gmail.com'
WHERE Username = 'mpepper11';

UPDATE smart_children.CARETAKER_PROFILE
    SET Email = 'mary@gmail.com',
    MailingAddress = "10 Example Street, Plano, TX 75033"
WHERE Username = 'mpepper11';
COMMIT;

SELECT * FROM smart_children.USER_ACCOUNT ua
JOIN smart_children.CARETAKER_PROFILE cp
ON ua.Username = cp.Username
WHERE cp.FirstName = 'Mary' AND cp.LastName = 'Pepper';

-- Removing (archiving) an existing user from the system (may be a staff member or caretaker)
UPDATE smart_children.USER_ACCOUNT
    SET IsArchived = 1,
        ArchivedOn = NOW()
    WHERE Username = 'mpepper11';

UPDATE smart_children.CARETAKER_PROFILE
    SET IsArchived = 1,
    ArchivedOn = NOW()
    WHERE Username = 'mpepper11';

SELECT * FROM smart_children.USER_ACCOUNT ua
JOIN smart_children.CARETAKER_PROFILE cp
ON ua.Username = cp.Username
WHERE cp.FirstName = 'Mary' AND cp.LastName = 'Pepper';

-- Viewing all users of the system
SELECT * FROM smart_children.USER_ACCOUNT
    WHERE IsArchived = 0;
