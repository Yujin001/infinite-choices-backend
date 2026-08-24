CREATE TABLE simulation_state_checkpoints (
  simulation_id TEXT PRIMARY KEY REFERENCES simulations(id),
  state JSONB NOT NULL,
  event_count BIGINT NOT NULL CHECK (event_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX simulation_state_checkpoints_updated_at_idx ON simulation_state_checkpoints (updated_at);
