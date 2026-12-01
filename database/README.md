# Smart Children database

## Run it

1. Open MySQL Workbench and connect to your local server
2. Choose File > Open SQL Script and open schema.sql
3. Run the whole file.
5. Refresh Schemas then you should see the smart children table

For an existing database, run `scripts/19-UserSessions.sql` once to add the
server-backed login session table. Fresh databases created with `schema.sql`
already include it.

For an existing database, run `scripts/20-ChildEnrollmentRequests.sql` once to
add the child date of birth to enrollment requests and allow new-child requests
to exist before a `CHILD` row is created. The request's primary-caretaker
foreign key remains in place; the child and primary `CHILD_CARETAKER` link are
created together only when staff approves enrollment.


## Start over

Run schema.sql again. This deletes the current smart_children database and reloads the sample data