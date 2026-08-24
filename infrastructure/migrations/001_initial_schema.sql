CREATE TABLE simulations (
  id TEXT PRIMARY KEY,
  seed TEXT NOT NULL,
  simulation_version TEXT NOT NULL,
  world_generation_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('READY', 'RUNNING', 'PAUSED', 'CANCELLED')),
  tick_minutes INTEGER NOT NULL CHECK (tick_minutes > 0),
  current_tick BIGINT NOT NULL DEFAULT 0 CHECK (current_tick >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE planets (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL UNIQUE REFERENCES simulations(id),
  name TEXT NOT NULL,
  seed TEXT NOT NULL,
  configuration JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE continents (
  id TEXT PRIMARY KEY,
  planet_id TEXT NOT NULL REFERENCES planets(id),
  ordinal SMALLINT NOT NULL CHECK (ordinal BETWEEN 1 AND 10),
  name TEXT NOT NULL,
  profile JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (planet_id, ordinal)
);

CREATE TABLE regions (
  id TEXT PRIMARY KEY,
  continent_id TEXT NOT NULL REFERENCES continents(id),
  name TEXT NOT NULL,
  profile JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX regions_continent_id_idx ON regions (continent_id);

CREATE TABLE resource_nodes (
  id TEXT PRIMARY KEY,
  region_id TEXT NOT NULL REFERENCES regions(id),
  type TEXT NOT NULL,
  quantity NUMERIC NOT NULL CHECK (quantity >= 0),
  regeneration_rate NUMERIC NOT NULL CHECK (regeneration_rate >= 0),
  quality NUMERIC NOT NULL CHECK (quality >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX resource_nodes_region_type_idx ON resource_nodes (region_id, type);

CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  name TEXT NOT NULL,
  sex TEXT NOT NULL,
  birth_tick BIGINT NOT NULL CHECK (birth_tick >= 0),
  death_tick BIGINT,
  status TEXT NOT NULL CHECK (status IN ('ALIVE', 'DEAD')),
  region_id TEXT REFERENCES regions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX agents_simulation_status_idx ON agents (simulation_id, status);
CREATE INDEX agents_region_id_idx ON agents (region_id);

CREATE TABLE agent_states (
  agent_id TEXT PRIMARY KEY REFERENCES agents(id),
  needs JSONB NOT NULL,
  personality JSONB NOT NULL DEFAULT '{}',
  skills JSONB NOT NULL DEFAULT '{}',
  position JSONB,
  version BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE relationships (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  person_a_id TEXT NOT NULL REFERENCES agents(id),
  person_b_id TEXT NOT NULL REFERENCES agents(id),
  type TEXT NOT NULL,
  strength NUMERIC NOT NULL,
  trust NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (person_a_id < person_b_id),
  UNIQUE (simulation_id, person_a_id, person_b_id, type)
);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  timeline_id TEXT NOT NULL DEFAULT 'main',
  sequence BIGINT NOT NULL,
  tick BIGINT NOT NULL CHECK (tick >= 0),
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  causal_event_ids JSONB NOT NULL DEFAULT '[]',
  schema_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (simulation_id, timeline_id, sequence)
);
CREATE INDEX events_simulation_tick_idx ON events (simulation_id, timeline_id, tick);
CREATE INDEX events_type_idx ON events (event_type);

CREATE TABLE event_participants (
  event_id TEXT NOT NULL REFERENCES events(id),
  agent_id TEXT NOT NULL REFERENCES agents(id),
  role TEXT NOT NULL,
  PRIMARY KEY (event_id, agent_id, role)
);
CREATE INDEX event_participants_agent_idx ON event_participants (agent_id, event_id);

CREATE TABLE snapshots (
  id TEXT PRIMARY KEY,
  simulation_id TEXT NOT NULL REFERENCES simulations(id),
  timeline_id TEXT NOT NULL DEFAULT 'main',
  tick BIGINT NOT NULL CHECK (tick >= 0),
  rng_state TEXT NOT NULL,
  state JSONB NOT NULL,
  simulation_version TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (simulation_id, timeline_id, tick)
);
