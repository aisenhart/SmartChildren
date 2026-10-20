-- Adding a payment record for a child
SELECT * FROM smart_children.PAYMENT
WHERE ChildFirstName = 'Leo' AND ChildLastName = 'Rivera'
AND BillDate like '2026-10-01%'
ORDER BY PaidOn DESC;

INSERT INTO smart_children.PAYMENT
    (ChildFirstName, ChildLastName,
     BillDate, PaidOn, AmountPaid)
VALUES
    ('Leo', 'Rivera',
     '2026-10-01 00:00:00', NOW(), 100.00);

-- Modifying the payment record for a child when a payment is made
UPDATE smart_children.PAYMENT
SET AmountPaid = 410.00
WHERE ChildFirstName = 'Leo'
  AND ChildLastName = 'Rivera'
  AND BillDate like '2026-10-01%'
  AND PaidOn like '2026-10-05%';

SELECT * FROM smart_children.PAYMENT
WHERE ChildFirstName = 'Leo'
  AND ChildLastName = 'Rivera'
  AND BillDate like '2026-10-01%'
  ORDER BY PaidOn ASC;

-- Viewing payment records for a child
SELECT * FROM smart_children.PAYMENT
WHERE ChildFirstName = 'Leo'
  AND ChildLastName = 'Rivera'
  AND BillDate like '2026-10-01%'
  ORDER BY PaidOn DESC;