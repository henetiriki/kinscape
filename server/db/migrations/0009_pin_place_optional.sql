-- PIN-10. A Pin can have no Place. The composite foreign key stays: Postgres skips the check of a
-- row with a null place_id, and each saved Pin keeps its Place id.
alter table pin alter column place_id drop not null;
