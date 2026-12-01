USE smart_children;

SET @child_fk = (
    SELECT CONSTRAINT_NAME
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'CHILD_ENROLLMENT_REQUEST'
      AND REFERENCED_TABLE_NAME = 'CHILD'
    LIMIT 1
);
SET @drop_child_fk = IF(
    @child_fk IS NULL,
    'SELECT 1',
    CONCAT('ALTER TABLE CHILD_ENROLLMENT_REQUEST DROP FOREIGN KEY `', @child_fk, '`')
);
PREPARE drop_child_fk_stmt FROM @drop_child_fk;
EXECUTE drop_child_fk_stmt;
DEALLOCATE PREPARE drop_child_fk_stmt;

ALTER TABLE CHILD_ENROLLMENT_REQUEST
    ADD COLUMN DateOfBirth DATE NULL AFTER ChildLastName;

UPDATE CHILD_ENROLLMENT_REQUEST request
JOIN CHILD child
    ON child.FirstName = request.ChildFirstName AND child.LastName = request.ChildLastName
SET request.DateOfBirth = child.DateOfBirth;

ALTER TABLE CHILD_ENROLLMENT_REQUEST
    MODIFY COLUMN DateOfBirth DATE NOT NULL;

UPDATE CHILD child
JOIN CHILD_ENROLLMENT_REQUEST request
    ON request.ChildFirstName = child.FirstName AND request.ChildLastName = child.LastName
SET child.IsArchived = TRUE, child.EnrolledOn = NULL
WHERE request.RequestType = 'New' AND request.Status = 'Pending';

UPDATE CHILD_CARETAKER link
JOIN CHILD_ENROLLMENT_REQUEST request
    ON request.ChildFirstName = link.ChildFirstName AND request.ChildLastName = link.ChildLastName
SET link.IsArchived = TRUE, link.ArchivedOn = NOW()
WHERE request.RequestType = 'New' AND request.Status = 'Pending';
