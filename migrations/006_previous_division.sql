-- The points that can be lost before the division below, as the profile gives them. Null when
-- it gave none, and for every sync stored before this column.
ALTER TABLE snapshot ADD COLUMN to_previous_division INTEGER;
