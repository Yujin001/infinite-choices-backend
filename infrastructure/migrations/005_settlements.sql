CREATE TABLE settlements (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  continent_id TEXT NOT NULL REFERENCES continents(id),
  name TEXT NOT NULL,
  population INTEGER NOT NULL DEFAULT 0 CHECK (population >= 0),
  food NUMERIC NOT NULL DEFAULT 0 CHECK (food >= 0),
  water NUMERIC NOT NULL DEFAULT 0 CHECK (water >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (simulation_id, continent_id)
);
CREATE INDEX settlements_simulation_population_idx ON settlements (simulation_id, population DESC);
