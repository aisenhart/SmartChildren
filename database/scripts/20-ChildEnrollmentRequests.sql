USE smart_children;

-- Earlier workbook databases omitted CHILD.EnrolledOn.
SET @add_enrolled_on = IF(
    EXISTS (SELECT 1 FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'CHILD' AND COLUMN_NAME = 'EnrolledOn'),
    'SELECT 1', 'ALTER TABLE CHILD ADD COLUMN EnrolledOn DATETIME NULL AFTER IsArchived'
);
PREPARE add_enrolled_on_stmt FROM @add_enrolled_on;
EXECUTE add_enrolled_on_stmt;
DEALLOCATE PREPARE add_enrolled_on_stmt;

SET @child_fk = (
    SELECT CONSTRAINT_NAME
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'CHILD_ENROLLMENT_REQUEST'
      AND REFERENCED_TABLE_NAME = 'CHILD'
    LIMIT 1
);
SET @add_dob = IF(
    EXISTS (SELECT 1 FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'CHILD_ENROLLMENT_REQUEST'
              AND COLUMN_NAME = 'DateOfBirth'),
    'SELECT 1', 'ALTER TABLE CHILD_ENROLLMENT_REQUEST ADD COLUMN DateOfBirth DATE NULL AFTER ChildLastName'
);
PREPARE add_dob_stmt FROM @add_dob;
EXECUTE add_dob_stmt;
DEALLOCATE PREPARE add_dob_stmt;

UPDATE CHILD_ENROLLMENT_REQUEST request
JOIN CHILD child
    ON child.FirstName = request.ChildFirstName AND child.LastName = request.ChildLastName
SET request.DateOfBirth = child.DateOfBirth
WHERE request.DateOfBirth IS NULL;

ALTER TABLE CHILD_ENROLLMENT_REQUEST
    MODIFY COLUMN DateOfBirth DATE NOT NULL;

-- Only the legacy foreign key required placeholder CHILD rows for pending applications.
START TRANSACTION;
UPDATE CHILD child
JOIN CHILD_ENROLLMENT_REQUEST request
    ON request.ChildFirstName = child.FirstName AND request.ChildLastName = child.LastName
SET child.IsArchived = TRUE, child.EnrolledOn = NULL
WHERE @child_fk IS NOT NULL AND request.RequestType = 'New' AND request.Status = 'Pending';

UPDATE CHILD_CARETAKER link
JOIN CHILD_ENROLLMENT_REQUEST request
    ON request.ChildFirstName = link.ChildFirstName AND request.ChildLastName = link.ChildLastName
SET link.IsArchived = TRUE, link.ArchivedOn = COALESCE(link.ArchivedOn, NOW())
WHERE @child_fk IS NOT NULL AND request.RequestType = 'New' AND request.Status = 'Pending';
COMMIT;

SET @drop_child_fk = IF(
    @child_fk IS NULL,
    'SELECT 1',
    CONCAT('ALTER TABLE CHILD_ENROLLMENT_REQUEST DROP FOREIGN KEY `', @child_fk, '`')
);
PREPARE drop_child_fk_stmt FROM @drop_child_fk;
EXECUTE drop_child_fk_stmt;
DEALLOCATE PREPARE drop_child_fk_stmt;
