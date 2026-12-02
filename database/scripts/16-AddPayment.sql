-- Adding a payment record for a child
-- 1. Before
USE smart_children;
SELECT * FROM PAYMENT
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND BillDate = '2026-10-01 00:00:00'
ORDER BY PaidOn;

-- 2. Add the payment
INSERT INTO PAYMENT
    (ChildFirstName, ChildLastName, BillDate, PaidOn, AmountPaid)
VALUES
    ('Leo', 'Rivera', '2026-10-01 00:00:00', '2026-10-20 15:00:00', 100.00);

-- 3. After
SELECT * FROM PAYMENT
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND BillDate = '2026-10-01 00:00:00'
ORDER BY PaidOn;
