ALTER TABLE agents
  ADD COLUMN generation INTEGER NOT NULL DEFAULT 0 CHECK (generation >= 0),
  ADD COLUMN parent_ids JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN position JSONB NOT NULL DEFAULT '{"x":50,"y":50}';

ALTER TABLE events
  ADD COLUMN actor_ids JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN location_id TEXT;

CREATE INDEX events_location_id_idx ON events (location_id);
