-- Removing (archiving) an existing user from the system
-- 1. Before
USE smart_children;
SELECT * FROM USER_ACCOUNT WHERE Username = 'mpepper11';
SELECT * FROM CARETAKER_PROFILE WHERE FirstName = 'Mary' AND LastName = 'Pepper';

-- 2. Archive the user
	-- user acount
UPDATE USER_ACCOUNT
    SET IsArchived = 1,
        ArchivedOn = NOW()
WHERE Username = 'mpepper11';

	-- caretaker status
UPDATE CARETAKER_PROFILE
    SET IsArchived = 1,
        ArchivedOn = NOW()
WHERE FirstName = 'Mary' AND LastName = 'Pepper';

-- 3. After
SELECT * FROM USER_ACCOUNT WHERE Username = 'mpepper11';
SELECT * FROM CARETAKER_PROFILE WHERE FirstName = 'Mary' AND LastName = 'Pepper';
