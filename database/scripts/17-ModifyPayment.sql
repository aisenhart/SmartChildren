-- Modifying the payment record for a child when a payment is made
-- 1. Before
USE smart_children;
SELECT * FROM PAYMENT
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND BillDate = '2026-10-01 00:00:00'
  AND PaidOn = '2026-10-05 15:00:00';

-- 2. Modify the payment
UPDATE PAYMENT
SET AmountPaid = 410.00
WHERE ChildFirstName = 'Leo'
  AND ChildLastName = 'Rivera'
  AND BillDate = '2026-10-01 00:00:00'
  AND PaidOn = '2026-10-05 15:00:00';

-- 3. After
SELECT * FROM PAYMENT
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
  AND BillDate = '2026-10-01 00:00:00'
  AND PaidOn = '2026-10-05 15:00:00';
