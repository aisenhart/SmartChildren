-- Create the current schema. Use the migration scripts to upgrade existing tables.
CREATE DATABASE IF NOT EXISTS smart_children;
USE smart_children;

CREATE TABLE IF NOT EXISTS USER_ACCOUNT (
    Username VARCHAR(64) NOT NULL,
    Email VARCHAR(254) NOT NULL,
    Role ENUM('Administrator','Staff','Caretaker') NOT NULL,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    CreatedOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ArchivedOn DATETIME NULL,
    PRIMARY KEY (Username)
);

-- The username connects the login details to the account
CREATE TABLE IF NOT EXISTS USER_LOGIN (
    Username VARCHAR(64) NOT NULL,
    PasswordHash VARCHAR(255) NOT NULL,
    MustChangePassword BOOLEAN NOT NULL DEFAULT TRUE,
    LastLoginOn DATETIME NULL,
    FailedLoginAttempts INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (Username),
    FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username)
);

CREATE TABLE IF NOT EXISTS USER_SESSION (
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
CREATE TABLE IF NOT EXISTS CARETAKER_PROFILE (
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

CREATE TABLE IF NOT EXISTS STAFF_PROFILE (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    Username VARCHAR(64) NOT NULL,
    Phone CHAR(10) NOT NULL,
    PRIMARY KEY (FirstName, LastName),
    UNIQUE (Username),
    FOREIGN KEY (Username) REFERENCES USER_ACCOUNT (Username)
);

--  added date as part of the key so a person can make more than one request
CREATE TABLE IF NOT EXISTS USER_ACCOUNT_REQUEST (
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

CREATE TABLE IF NOT EXISTS CHILD (
    FirstName VARCHAR(50) NOT NULL,
    LastName VARCHAR(50) NOT NULL,
    DateOfBirth DATE NOT NULL,
    IsArchived BOOLEAN NOT NULL DEFAULT FALSE,
    EnrolledOn DATETIME NULL,
    WithdrawnOn DATETIME NULL,
    PRIMARY KEY (FirstName, LastName)
);

-- A caretaker can have several children and a child can have several caretakers
CREATE TABLE IF NOT EXISTS CHILD_CARETAKER (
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

CREATE TABLE IF NOT EXISTS CHILD_ENROLLMENT_REQUEST (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    DateOfBirth DATE NOT NULL,
    PrimaryFirstName VARCHAR(50) NOT NULL,
    PrimaryLastName VARCHAR(50) NOT NULL,
    RequestType ENUM('New','Remove') NOT NULL,
    Status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
    CreatedOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AdditionalCaretakers JSON NULL,
    ReviewedOn DATETIME NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, CreatedOn),
    FOREIGN KEY (PrimaryFirstName, PrimaryLastName) REFERENCES CARETAKER_PROFILE (FirstName, LastName)
);

-- Pickup details stay empty until the child is picked up
CREATE TABLE IF NOT EXISTS ATTENDANCE (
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

CREATE TABLE IF NOT EXISTS BILL (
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
CREATE TABLE IF NOT EXISTS PAYMENT (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    BillDate DATETIME NOT NULL,
    PaidOn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AmountPaid DECIMAL(12,2) NOT NULL CHECK (AmountPaid > 0),
    PRIMARY KEY (ChildFirstName, ChildLastName, BillDate, PaidOn),
    FOREIGN KEY (ChildFirstName, ChildLastName, BillDate)
        REFERENCES BILL (ChildFirstName, ChildLastName, BillDate)
);

-- Corrections keep the original receipt and record who changed the effective amount.
CREATE TABLE IF NOT EXISTS PAYMENT_ADJUSTMENT (
    ChildFirstName VARCHAR(50) NOT NULL,
    ChildLastName VARCHAR(50) NOT NULL,
    BillDate DATETIME NOT NULL,
    PaidOn DATETIME NOT NULL,
    AdjustedOn DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    AmountDelta DECIMAL(12,2) NOT NULL CHECK (AmountDelta <> 0),
    Reason VARCHAR(255) NOT NULL,
    StaffUsername VARCHAR(64) NOT NULL,
    PRIMARY KEY (ChildFirstName, ChildLastName, BillDate, PaidOn, AdjustedOn),
    FOREIGN KEY (ChildFirstName, ChildLastName, BillDate, PaidOn)
        REFERENCES PAYMENT (ChildFirstName, ChildLastName, BillDate, PaidOn),
    FOREIGN KEY (StaffUsername) REFERENCES USER_ACCOUNT (Username)
);
