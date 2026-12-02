-- Adding a new user to the system 
-- 1. Before
USE smart_children;
SELECT * FROM USER_ACCOUNT WHERE Username = 'mpepper11';
SELECT * FROM CARETAKER_PROFILE WHERE FirstName = 'Mary' AND LastName = 'Pepper';
SELECT * FROM USER_LOGIN WHERE Username = 'mpepper11';

-- 2. Add the user
INSERT INTO USER_ACCOUNT
    (Username, Email, Role, IsArchived, CreatedOn)
VALUES
    ('mpepper11', 'mary@example.com', 'Caretaker', 0, NOW());

INSERT INTO CARETAKER_PROFILE
    (FirstName, LastName, Username, Phone, MailingAddress, Email, IsArchived)
VALUES
    ('Mary', 'Pepper', 'mpepper11', '4698760091', '09 Example Street, Dallas, TX 75021', 'mary@example.com', 0);

INSERT INTO USER_LOGIN (Username, PasswordHash)
VALUES
    ('mpepper11', SHA2('Caretaker123', 256));

-- 3. After
SELECT * FROM USER_ACCOUNT WHERE Username = 'mpepper11';
SELECT * FROM CARETAKER_PROFILE WHERE FirstName = 'Mary' AND LastName = 'Pepper';
SELECT * FROM USER_LOGIN WHERE Username = 'mpepper11';
