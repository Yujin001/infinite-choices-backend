ALTER TABLE agents
  ADD COLUMN profession TEXT NOT NULL DEFAULT 'GATHERER';

CREATE TABLE civilizations (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  name TEXT NOT NULL,
  population INTEGER NOT NULL DEFAULT 0 CHECK (population >= 0),
  settlement_ids JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX civilizations_simulation_population_idx ON civilizations (simulation_id, population DESC);

CREATE TABLE trades (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  from_settlement_id TEXT NOT NULL REFERENCES settlements(id),
  to_settlement_id TEXT NOT NULL REFERENCES settlements(id),
  goods JSONB NOT NULL,
  simulation_tick BIGINT NOT NULL CHECK (simulation_tick >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX trades_simulation_tick_idx ON trades (simulation_id, simulation_tick);
