-- Optional records for SQL demo scripts 01–18. Load into an empty schema.
USE smart_children;
START TRANSACTION;
INSERT INTO USER_ACCOUNT (Username, Email, Role, CreatedOn, IsArchived, ArchivedOn) VALUES
('admin','admin@example.com','Administrator','2026-09-01',0,NULL),
('amorgan23','avery@example.com','Staff','2026-09-01',0,NULL),
('ebrooks00','elena@example.com','Staff','2026-09-01',1,'2026-10-10'),
('jrivera44','jordan@example.com','Caretaker','2026-09-01',0,NULL),
('nnguyen12','nina@example.com','Caretaker','2026-09-01',0,NULL);

-- SHA2 makes a simple password hash for the demo
INSERT INTO USER_LOGIN (Username, PasswordHash) VALUES
('admin', SHA2('Admin123', 256)),
('amorgan23', SHA2('Caretaker123', 256)),
('ebrooks00', SHA2('Staff123', 256)),
('jrivera44', SHA2('Caretaker123', 256)),
('nnguyen12', SHA2('Caretaker123', 256));

INSERT INTO STAFF_PROFILE (FirstName,LastName,Username,Phone) VALUES
('Avery','Morgan','amorgan23','2145550101'),
('Elena','Brooks','ebrooks00','9725550103');

INSERT INTO CARETAKER_PROFILE (FirstName,LastName,Username,Phone,MailingAddress,Email) VALUES
('Jordan','Rivera','jrivera44','4695550102','123 Example Lane, Dallas, TX 75201','jordan@example.com'),
('Maria','Rivera',NULL,'4695550199','123 Example Lane, Dallas, TX 75201','maria@example.com'),
('Nina','Nguyen','nnguyen12','4695550120','88 Example Street, Dallas, TX 75201','nina@example.com');

INSERT INTO USER_ACCOUNT_REQUEST
(FirstName,LastName,Phone,MailingAddress,Email,RequestType,RequestedRole,CreatedOn,ReviewedOn,Username,Status) VALUES
('John','Doe','2145550111','10 Example Road, Dallas, TX 75201','john@example.com','New','Caretaker','2026-10-14',NULL,NULL,'Pending'),
('Elena','Brooks','9725550103',NULL,'elena@example.com','Remove','Staff','2026-10-09','2026-10-10','ebrooks00','Approved');

INSERT INTO CHILD (FirstName,LastName,DateOfBirth) VALUES
('Leo','Rivera','2022-04-15'),('Mia','Rivera','2023-05-12');

INSERT INTO CHILD_CARETAKER
(ChildFirstName,ChildLastName,CaretakerFirstName,CaretakerLastName,IsPrimaryCaretaker) VALUES
('Leo','Rivera','Jordan','Rivera',1),('Mia','Rivera','Jordan','Rivera',1),
('Leo','Rivera','Maria','Rivera',0),('Mia','Rivera','Maria','Rivera',0);
UPDATE CHILD SET IsArchived=0, EnrolledOn='2026-09-08' WHERE FirstName='Leo' AND LastName='Rivera';
UPDATE CHILD SET IsArchived=0, EnrolledOn='2026-09-08' WHERE FirstName='Mia' AND LastName='Rivera';

INSERT INTO CHILD_ENROLLMENT_REQUEST
(ChildFirstName,ChildLastName,DateOfBirth,PrimaryFirstName,PrimaryLastName,RequestType,Status,CreatedOn,ReviewedOn) VALUES
('Leo','Rivera','2022-04-15','Jordan','Rivera','New','Approved','2026-09-07','2026-09-08'),
('Mia','Rivera','2023-05-12','Jordan','Rivera','New','Approved','2026-09-07','2026-09-08'),
('Nora','Nguyen','2022-11-03','Nina','Nguyen','New','Pending','2026-10-14',NULL);

INSERT INTO ATTENDANCE
(ChildFirstName,ChildLastName,DroppedOffAt,DropoffCaretakerFirstName,DropoffCaretakerLastName,
 PickupCaretakerFirstName,PickupCaretakerLastName,PickedUpAt) VALUES
('Leo','Rivera','2026-10-14 13:00:00','Jordan','Rivera','Maria','Rivera','2026-10-14 22:00:00'),
('Mia','Rivera','2026-10-15 13:15:00','Maria','Rivera',NULL,NULL,NULL);

INSERT INTO BILL (ChildFirstName,ChildLastName,PrimaryFirstName,PrimaryLastName,BillDate,DueOn,AmountDue) VALUES
('Leo','Rivera','Jordan','Rivera','2026-10-01','2026-10-31',1000.00),
('Mia','Rivera','Jordan','Rivera','2026-10-01','2026-10-31',800.00);
INSERT INTO PAYMENT (ChildFirstName,ChildLastName,BillDate,PaidOn,AmountPaid) VALUES
('Leo','Rivera','2026-10-01','2026-10-05 15:00:00',400.00),
('Leo','Rivera','2026-10-01','2026-10-12 15:00:00',200.00),
('Mia','Rivera','2026-10-01','2026-10-05 15:01:00',800.00);
COMMIT;
