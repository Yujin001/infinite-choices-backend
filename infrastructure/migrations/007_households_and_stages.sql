ALTER TABLE settlements
  ADD COLUMN stage TEXT NOT NULL DEFAULT 'CAMP' CHECK (stage IN ('CAMP', 'VILLAGE', 'TOWN'));

CREATE TABLE households (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  settlement_id TEXT NOT NULL REFERENCES settlements(id),
  agent_ids JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX households_settlement_id_idx ON households (settlement_id);
CREATE INDEX households_simulation_id_idx ON households (simulation_id);
