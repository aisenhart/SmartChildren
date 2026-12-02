-- Modifying a user's profile
-- 1. Before
USE smart_children;
SELECT * FROM USER_ACCOUNT WHERE Username = 'mpepper11';
SELECT * FROM CARETAKER_PROFILE WHERE FirstName = 'Mary' AND LastName = 'Pepper';

-- 2. Modify the profile
UPDATE USER_ACCOUNT
    SET Email = 'mary@gmail.com'
WHERE Username = 'mpepper11';

UPDATE CARETAKER_PROFILE
    SET Email = 'mary@gmail.com',
    MailingAddress = '10 Example Street, Plano, TX 75033'
WHERE FirstName = 'Mary' AND LastName = 'Pepper';

-- 3. After
SELECT * FROM USER_ACCOUNT WHERE Username = 'mpepper11';
SELECT * FROM CARETAKER_PROFILE WHERE FirstName = 'Mary' AND LastName = 'Pepper';
