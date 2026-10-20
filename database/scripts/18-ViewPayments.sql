-- Viewing payment records for a child
USE smart_children;
SELECT * FROM PAYMENT
WHERE ChildFirstName = 'Leo'
  AND ChildLastName = 'Rivera'
ORDER BY PaidOn DESC;
