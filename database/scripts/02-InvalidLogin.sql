-- Invalid login by a staff member or caretaker
SELECT ua.Username, ua.Role
FROM USER_ACCOUNT AS ua
INNER JOIN USER_LOGIN AS ul
    ON ua.Username = ul.Username
WHERE ul.Username = 'amorgan23'
  AND ul.PasswordHash = SHA2('WrongPassword123', 256)
  AND ua.IsArchived = 0
  AND ua.Role IN ('Staff', 'Caretaker');

-- view the existing login record 
SELECT * FROM USER_LOGIN
WHERE Username = 'amorgan23';
