-- Successful login by a staff member or caretaker
    -- resets password
UPDATE smart_children.USER_LOGIN 
    SET PasswordHash = 'Caretaker123',
    MustChangePassword = false,
    LastLoginOn = NOW()
WHERE Username = 'amorgan23';

    -- shows usernames with roles
SELECT ua.Username, ua.Role
FROM USER_ACCOUNT AS ua
INNER JOIN USER_LOGIN AS ul
    ON ua.Username = ul.Username;

    -- shows all user logins
SELECT * FROM smart_children.USER_LOGIN;

    -- valid login with staff username and password
SELECT * FROM smart_children.USER_LOGIN 
    WHERE Username = 'amorgan23' AND PasswordHash = 'Caretaker123';


-- Invalid login by a staff member or caretaker
SELECT * FROM smart_children.USER_LOGIN 
    WHERE Username = 'amorgan' AND PasswordHash = 'Caretaker123';