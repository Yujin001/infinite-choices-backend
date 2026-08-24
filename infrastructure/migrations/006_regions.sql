ALTER TABLE events ADD COLUMN from_region_id TEXT REFERENCES regions(id);
ALTER TABLE events ADD COLUMN to_region_id TEXT REFERENCES regions(id);
