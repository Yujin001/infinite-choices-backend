CREATE TABLE watcher_observations (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  simulation_date TEXT NOT NULL,
  claim TEXT NOT NULL,
  classification TEXT NOT NULL CHECK (classification IN ('FACT', 'INFERENCE')),
  confidence NUMERIC NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  source_event_ids JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (simulation_id, id)
);
CREATE INDEX watcher_observations_simulation_date_idx ON watcher_observations (simulation_id, simulation_date);

CREATE TABLE watcher_daily_logs (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  agent_id TEXT NOT NULL REFERENCES agents(id),
  simulation_date TEXT NOT NULL,
  entries JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (simulation_id, agent_id, simulation_date)
);
CREATE INDEX watcher_daily_logs_agent_date_idx ON watcher_daily_logs (agent_id, simulation_date);
