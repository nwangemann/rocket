-- The points still to win for the next division, as the profile gives them. Null when it gave
-- none, and for every sync stored before this column.
ALTER TABLE snapshot ADD COLUMN to_next_division INTEGER;
