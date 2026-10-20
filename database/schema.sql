-- is demo file. Running this file deletes and rebuilds smart_children.
-- Run the file in MySQL Workbench
DROP DATABASE IF EXISTS smart_children;

-- TABLES AND RELATIONSHIPS
CREATE DATABASE smart_children CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;
USE smart_children;
SET time_zone = '+00:00';

CREATE TABLE USER_ACCOUNT (
    Username VARCHAR(64) NOT NULL,
    Email VARCHAR(254) NOT NULL,
    Role ENUM('Administrator','Staff','Caretaker') NOT NULL,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    CreatedOn DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ArchivedOn DATETIME(6) NULL,
    PRIMARY KEY (Username),
    CONSTRAINT ck_account_email CHECK (Email LIKE '%_@_%._%'),
    CONSTRAINT ck_account_archive CHECK (
        (IsArchived = 0 AND ArchivedOn IS NULL) OR
        (IsArchived = 1 AND ArchivedOn IS NOT NULL AND ArchivedOn >= CreatedOn))
) ENGINE=InnoDB;

-- The username connects the login details to the account
CREATE TABLE USER_LOGIN (
    Username VARCHAR(64) NOT NULL,
    PasswordHash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    MustChangePassword BOOLEAN NOT NULL DEFAULT TRUE,
    LastLoginOn DATETIME(6) NULL,
    FailedLoginAttempts INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (Username),
    CONSTRAINT fk_login_account FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username),
    CONSTRAINT ck_login_change CHECK (MustChangePassword IN (0,1))
) ENGINE=InnoDB;

-- First and last name together identify each caretaker or staff member
CREATE TABLE CARETAKER_PROFILE (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    Username VARCHAR(64) NULL,
    Phone CHAR(10) NOT NULL,
    MailingAddress VARCHAR(255) NOT NULL,
    Email VARCHAR(254) NOT NULL,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    ArchivedOn DATETIME(6) NULL,
    PRIMARY KEY (FirstName, LastName),
    UNIQUE KEY uq_caretaker_username (Username),
    CONSTRAINT fk_caretaker_account FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username),
    CONSTRAINT ck_caretaker_name CHECK (CHAR_LENGTH(TRIM(FirstName)) >= 2 AND CHAR_LENGTH(TRIM(LastName)) >= 2),
    CONSTRAINT ck_caretaker_phone CHECK (REGEXP_LIKE(Phone, '^[1-9][0-9]{9}$')),
    CONSTRAINT ck_caretaker_email CHECK (Email LIKE '%_@_%._%'),
    CONSTRAINT ck_caretaker_address CHECK (CHAR_LENGTH(TRIM(MailingAddress)) > 0),
    CONSTRAINT ck_caretaker_archive CHECK ((IsArchived = 0 AND ArchivedOn IS NULL) OR (IsArchived = 1 AND ArchivedOn IS NOT NULL))
) ENGINE=InnoDB;

CREATE TABLE STAFF_PROFILE (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    Username VARCHAR(64) NOT NULL,
    Phone CHAR(10) NOT NULL,
    PRIMARY KEY (FirstName, LastName),
    UNIQUE KEY uq_staff_username (Username),
    CONSTRAINT fk_staff_account FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username),
    CONSTRAINT ck_staff_name CHECK (CHAR_LENGTH(TRIM(FirstName)) >= 2 AND CHAR_LENGTH(TRIM(LastName)) >= 2),
    CONSTRAINT ck_staff_phone CHECK (REGEXP_LIKE(Phone, '^[1-9][0-9]{9}$'))
) ENGINE=InnoDB;

--  added date as part of the key so a person can make more than one request
CREATE TABLE USER_ACCOUNT_REQUEST (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    Phone CHAR(10) NOT NULL,
    MailingAddress VARCHAR(255) NULL,
    Email VARCHAR(254) NOT NULL,
    RequestType ENUM('New','Remove','Reactivate') NOT NULL,
    RequestedRole ENUM('Staff','Caretaker') NOT NULL,
    CreatedOn DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ReviewedOn DATETIME(6) NULL,
    Username VARCHAR(64) NULL,
    Status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
    PRIMARY KEY (FirstName, LastName, CreatedOn),
    CONSTRAINT fk_account_request_account FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username),
    CONSTRAINT ck_account_request_phone CHECK (REGEXP_LIKE(Phone, '^[1-9][0-9]{9}$')),
    CONSTRAINT ck_account_request_email CHECK (Email LIKE '%_@_%._%'),
    CONSTRAINT ck_account_request_target CHECK (RequestType = 'New' OR Username IS NOT NULL),
    CONSTRAINT ck_account_request_review CHECK (
        (Status = 'Pending' AND ReviewedOn IS NULL) OR
        (Status IN ('Approved','Rejected') AND ReviewedOn IS NOT NULL AND ReviewedOn >= CreatedOn))
) ENGINE=InnoDB;

CREATE TABLE CHILD (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    DateOfBirth DATE NOT NULL,
    IsActive BOOLEAN NOT NULL DEFAULT FALSE,
    EnrolledOn DATETIME(6) NULL,
    WithdrawnOn DATETIME(6) NULL,
    PRIMARY KEY (FirstName, LastName),
    CONSTRAINT ck_child_name CHECK (CHAR_LENGTH(TRIM(FirstName)) >= 2 AND CHAR_LENGTH(TRIM(LastName)) >= 2),
    CONSTRAINT ck_child_state CHECK (
        (IsActive = 0 AND EnrolledOn IS NULL AND WithdrawnOn IS NULL) OR
        (IsActive = 1 AND EnrolledOn IS NOT NULL AND WithdrawnOn IS NULL) OR
        (IsActive = 0 AND EnrolledOn IS NOT NULL AND WithdrawnOn >= EnrolledOn AND WithdrawnOn IS NOT NULL))
) ENGINE=InnoDB;

-- A caretaker can have several children and a child can have several caretakers
CREATE TABLE CHILD_CARETAKER (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    CaretakerFirstName VARCHAR(50) NOT NULL,
    CaretakerLastName VARCHAR(50) NOT NULL,
    IsPrimaryCaretaker BOOLEAN NOT NULL DEFAULT FALSE,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    ArchivedOn DATETIME(6) NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName),
    CONSTRAINT fk_assignment_child FOREIGN KEY (ChildFirstName, ChildLastName) REFERENCES CHILD (FirstName, LastName),
    CONSTRAINT fk_assignment_caretaker FOREIGN KEY (CaretakerFirstName, CaretakerLastName) REFERENCES CARETAKER_PROFILE (FirstName, LastName),
    CONSTRAINT ck_assignment_primary CHECK (IsPrimaryCaretaker IN (0,1)),
    CONSTRAINT ck_assignment_archive CHECK ((IsArchived = 0 AND ArchivedOn IS NULL) OR (IsArchived = 1 AND ArchivedOn IS NOT NULL))
) ENGINE=InnoDB;

CREATE TABLE CHILD_ENROLLMENT_REQUEST (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    PrimaryFirstName VARCHAR(50) NOT NULL,
    PrimaryLastName VARCHAR(50) NOT NULL,
    RequestType ENUM('New','Remove') NOT NULL,
    Status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
    CreatedOn DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ReviewedOn DATETIME(6) NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, CreatedOn),
    CONSTRAINT fk_enrollment_child FOREIGN KEY (ChildFirstName, ChildLastName) REFERENCES CHILD (FirstName, LastName),
    CONSTRAINT fk_enrollment_primary FOREIGN KEY (PrimaryFirstName, PrimaryLastName) REFERENCES CARETAKER_PROFILE (FirstName, LastName),
    CONSTRAINT ck_enrollment_review CHECK (
        (Status = 'Pending' AND ReviewedOn IS NULL) OR
        (Status IN ('Approved','Rejected') AND ReviewedOn IS NOT NULL AND ReviewedOn >= CreatedOn))
) ENGINE=InnoDB;

-- Pickup details stay empty until the child is picked up
CREATE TABLE ATTENDANCE (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    DroppedOffAt DATETIME(6) NOT NULL,
    DropoffCaretakerFirstName VARCHAR(50) NOT NULL,
    DropoffCaretakerLastName VARCHAR(50) NOT NULL,
    PickupCaretakerFirstName VARCHAR(50) NULL,
    PickupCaretakerLastName VARCHAR(50) NULL,
    PickedUpAt DATETIME(6) NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, DroppedOffAt),
    CONSTRAINT fk_attendance_dropoff FOREIGN KEY
        (ChildFirstName, ChildLastName, DropoffCaretakerFirstName, DropoffCaretakerLastName)
        REFERENCES CHILD_CARETAKER (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName),
    CONSTRAINT fk_attendance_pickup FOREIGN KEY
        (ChildFirstName, ChildLastName, PickupCaretakerFirstName, PickupCaretakerLastName)
        REFERENCES CHILD_CARETAKER (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName),
    CONSTRAINT ck_attendance_pickup CHECK (
        (PickedUpAt IS NULL AND PickupCaretakerFirstName IS NULL AND PickupCaretakerLastName IS NULL) OR
        (PickedUpAt IS NOT NULL AND PickupCaretakerFirstName IS NOT NULL AND PickupCaretakerLastName IS NOT NULL AND PickedUpAt >= DroppedOffAt))
) ENGINE=InnoDB;

CREATE TABLE BILL (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    PrimaryFirstName VARCHAR(50) NOT NULL,
    PrimaryLastName VARCHAR(50) NOT NULL,
    BillDate DATETIME(6) NOT NULL,
    DueOn DATE NOT NULL,
    AmountDue DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, BillDate),
    CONSTRAINT fk_bill_assignment FOREIGN KEY
        (ChildFirstName, ChildLastName, PrimaryFirstName, PrimaryLastName)
        REFERENCES CHILD_CARETAKER (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName),
    CONSTRAINT ck_bill_amount CHECK (AmountDue > 0),
    CONSTRAINT ck_bill_due CHECK (DueOn >= DATE(BillDate))
) ENGINE=InnoDB;

-- Each payment belongs to a bill. PaidOn lets us record separate installments
CREATE TABLE PAYMENT (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    BillDate DATETIME(6) NOT NULL,
    PaidOn DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    AmountPaid DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, BillDate, PaidOn),
    CONSTRAINT fk_payment_bill FOREIGN KEY (ChildFirstName, ChildLastName, BillDate)
        REFERENCES BILL (ChildFirstName, ChildLastName, BillDate),
    CONSTRAINT ck_payment_amount CHECK (AmountPaid > 0),
    CONSTRAINT ck_payment_date CHECK (PaidOn >= BillDate)
) ENGINE=InnoDB;

-- SAMPLE DATA:
USE smart_children;
SET time_zone = '+00:00';
START TRANSACTION;
INSERT INTO USER_ACCOUNT (Username, Email, Role, CreatedOn, IsArchived, ArchivedOn) VALUES
('admin','admin@example.com','Administrator','2026-09-01',0,NULL),
('amorgan23','avery@example.com','Staff','2026-09-01',0,NULL),
('ebrooks00','elena@example.com','Staff','2026-09-01',1,'2026-10-10'),
('jrivera44','jordan@example.com','Caretaker','2026-09-01',0,NULL),
('nnguyen12','nina@example.com','Caretaker','2026-09-01',0,NULL);

INSERT INTO USER_LOGIN (Username, PasswordHash) VALUES
('admin', 'pbkdf2_sha256$600000$3CCGdWjYigolHamfzxPTXA==$J0nZl3E4Kg3JK+qhY1VDCFa26Xe5c7eJhlGKwLvfJWE='),
('amorgan23', 'pbkdf2_sha256$600000$skTER5dd1R8JAkmfuBbdgA==$qj2PK98XTlv2ATW+Ti6leIznl+qm+HHUULUvwkftA1E='),
('ebrooks00', 'pbkdf2_sha256$600000$tVibDd/ooD+xQfMTJi5T4Q==$7MMwEITmeVh4FyaiG/9vUcEwe6ECtfgjWE8TVsd0MJg='),
('jrivera44', 'pbkdf2_sha256$600000$5pn0/fdeH5+bmyXOJAKHZA==$qD5hxp7K3y+bbxK1wj8TiDt9rZYEZIg0jmNQH2xOSJE='),
('nnguyen12', 'pbkdf2_sha256$600000$7iA6vwsv2s1qXJFicYv1Yg==$67MqzqhQ+1rAP4TvslCDZ/Jk6y/4LiSDyD5Hun5G6nc=');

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
('Leo','Rivera','2022-04-15'),('Mia','Rivera','2023-05-12'),('Nora','Nguyen','2022-11-03');

INSERT INTO CHILD_CARETAKER
(ChildFirstName,ChildLastName,CaretakerFirstName,CaretakerLastName,IsPrimaryCaretaker) VALUES
('Leo','Rivera','Jordan','Rivera',1),('Mia','Rivera','Jordan','Rivera',1),
('Leo','Rivera','Maria','Rivera',0),('Mia','Rivera','Maria','Rivera',0),
('Nora','Nguyen','Nina','Nguyen',1);
UPDATE CHILD SET IsActive=1, EnrolledOn='2026-09-08' WHERE FirstName='Leo' AND LastName='Rivera';
UPDATE CHILD SET IsActive=1, EnrolledOn='2026-09-08' WHERE FirstName='Mia' AND LastName='Rivera';

INSERT INTO CHILD_ENROLLMENT_REQUEST
(ChildFirstName,ChildLastName,PrimaryFirstName,PrimaryLastName,RequestType,Status,CreatedOn,ReviewedOn) VALUES
('Leo','Rivera','Jordan','Rivera','New','Approved','2026-09-07','2026-09-08'),
('Mia','Rivera','Jordan','Rivera','New','Approved','2026-09-07','2026-09-08'),
('Nora','Nguyen','Nina','Nguyen','New','Pending','2026-10-14',NULL);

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
