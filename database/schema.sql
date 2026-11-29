-- is demo file. Running this file deletes and rebuilds smart_children.
-- Run the file in MySQL Workbench
-- 1. Reset the database
DROP DATABASE IF EXISTS smart_children;

-- 2. Create the database and tables
CREATE DATABASE smart_children;
USE smart_children;

CREATE TABLE USER_ACCOUNT (
    Username VARCHAR(64) NOT NULL,
    Email VARCHAR(254) NOT NULL,
    Role ENUM('Administrator','Staff','Caretaker') NOT NULL,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    CreatedOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ArchivedOn DATETIME NULL,
    PRIMARY KEY (Username)
);

-- The username connects the login details to the account
CREATE TABLE USER_LOGIN (
    Username VARCHAR(64) NOT NULL,
    PasswordHash VARCHAR(255) NOT NULL,
    MustChangePassword BOOLEAN NOT NULL DEFAULT TRUE,
    LastLoginOn DATETIME NULL,
    FailedLoginAttempts INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (Username),
    FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username)
);

CREATE TABLE USER_SESSION (
    TokenHash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    Username VARCHAR(64) NOT NULL,
    ExpiresOn DATETIME NOT NULL,
    CreatedOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (TokenHash),
    INDEX IDX_USER_SESSION_Username (Username),
    INDEX IDX_USER_SESSION_ExpiresOn (ExpiresOn),
    FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username) ON DELETE CASCADE
);

-- First and last name together identify each caretaker or staff member
CREATE TABLE CARETAKER_PROFILE (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    Username VARCHAR(64) NULL,
    Phone CHAR(10) NOT NULL,
    MailingAddress VARCHAR(255) NOT NULL,
    Email VARCHAR(254) NOT NULL,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    ArchivedOn DATETIME NULL,
    PRIMARY KEY (FirstName, LastName),
    UNIQUE (Username),
    FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username)
);

CREATE TABLE STAFF_PROFILE (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    Username VARCHAR(64) NOT NULL,
    Phone CHAR(10) NOT NULL,
    PRIMARY KEY (FirstName, LastName),
    UNIQUE (Username),
    FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username)
);

--  added date as part of the key so a person can make more than one request
CREATE TABLE USER_ACCOUNT_REQUEST (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    Phone CHAR(10) NOT NULL,
    MailingAddress VARCHAR(255) NULL,
    Email VARCHAR(254) NOT NULL,
    RequestType ENUM('New','Remove','Reactivate') NOT NULL,
    RequestedRole ENUM('Staff','Caretaker') NOT NULL,
    CreatedOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ReviewedOn DATETIME NULL,
    Username VARCHAR(64) NULL,
    Status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
    PRIMARY KEY (FirstName, LastName, CreatedOn),
    FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username)
);

CREATE TABLE CHILD (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    DateOfBirth DATE NOT NULL,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    EnrolledOn DATETIME NULL,
    WithdrawnOn DATETIME NULL,
    PRIMARY KEY (FirstName, LastName)
);

-- A caretaker can have several children and a child can have several caretakers
CREATE TABLE CHILD_CARETAKER (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    CaretakerFirstName VARCHAR(50) NOT NULL,
    CaretakerLastName VARCHAR(50) NOT NULL,
    IsPrimaryCaretaker BOOLEAN NOT NULL DEFAULT FALSE,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    ArchivedOn DATETIME NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName),
    FOREIGN KEY (ChildFirstName, ChildLastName) REFERENCES CHILD (FirstName, LastName),
    FOREIGN KEY (CaretakerFirstName, CaretakerLastName) REFERENCES CARETAKER_PROFILE (FirstName, LastName)
);

CREATE TABLE CHILD_ENROLLMENT_REQUEST (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    PrimaryFirstName VARCHAR(50) NOT NULL,
    PrimaryLastName VARCHAR(50) NOT NULL,
    RequestType ENUM('New','Remove') NOT NULL,
    Status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
    CreatedOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ReviewedOn DATETIME NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, CreatedOn),
    FOREIGN KEY (ChildFirstName, ChildLastName) REFERENCES CHILD (FirstName, LastName),
    FOREIGN KEY (PrimaryFirstName, PrimaryLastName) REFERENCES CARETAKER_PROFILE (FirstName, LastName)
);

-- Pickup details stay empty until the child is picked up
CREATE TABLE ATTENDANCE (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    DroppedOffAt DATETIME NOT NULL,
    DropoffCaretakerFirstName VARCHAR(50) NOT NULL,
    DropoffCaretakerLastName VARCHAR(50) NOT NULL,
    PickupCaretakerFirstName VARCHAR(50) NULL,
    PickupCaretakerLastName VARCHAR(50) NULL,
    PickedUpAt DATETIME NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, DroppedOffAt),
    FOREIGN KEY
        (ChildFirstName, ChildLastName, DropoffCaretakerFirstName, DropoffCaretakerLastName)
        REFERENCES CHILD_CARETAKER (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName),
    FOREIGN KEY
        (ChildFirstName, ChildLastName, PickupCaretakerFirstName, PickupCaretakerLastName)
        REFERENCES CHILD_CARETAKER (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName)
);

CREATE TABLE BILL (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    PrimaryFirstName VARCHAR(50) NOT NULL,
    PrimaryLastName VARCHAR(50) NOT NULL,
    BillDate DATETIME NOT NULL,
    DueOn DATE NOT NULL,
    AmountDue DECIMAL(12,2) NOT NULL CHECK (AmountDue > 0),
    PRIMARY KEY (ChildFirstName, ChildLastName, BillDate),
    FOREIGN KEY
        (ChildFirstName, ChildLastName, PrimaryFirstName, PrimaryLastName)
        REFERENCES CHILD_CARETAKER (ChildFirstName, ChildLastName, CaretakerFirstName, CaretakerLastName)
);

-- Each payment belongs to a bill. PaidOn lets us record separate installments
CREATE TABLE PAYMENT (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    BillDate DATETIME NOT NULL,
    PaidOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AmountPaid DECIMAL(12,2) NOT NULL CHECK (AmountPaid > 0),
    PRIMARY KEY (ChildFirstName, ChildLastName, BillDate, PaidOn),
    FOREIGN KEY (ChildFirstName, ChildLastName, BillDate)
        REFERENCES BILL (ChildFirstName, ChildLastName, BillDate)
);

-- 3. Add the sample data
USE smart_children;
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
('Leo','Rivera','2022-04-15'),('Mia','Rivera','2023-05-12'),('Nora','Nguyen','2022-11-03');

INSERT INTO CHILD_CARETAKER
(ChildFirstName,ChildLastName,CaretakerFirstName,CaretakerLastName,IsPrimaryCaretaker) VALUES
('Leo','Rivera','Jordan','Rivera',1),('Mia','Rivera','Jordan','Rivera',1),
('Leo','Rivera','Maria','Rivera',0),('Mia','Rivera','Maria','Rivera',0),
('Nora','Nguyen','Nina','Nguyen',1);
UPDATE CHILD SET IsArchived=0, EnrolledOn='2026-09-08' WHERE FirstName='Leo' AND LastName='Rivera';
UPDATE CHILD SET IsArchived=0, EnrolledOn='2026-09-08' WHERE FirstName='Mia' AND LastName='Rivera';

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
