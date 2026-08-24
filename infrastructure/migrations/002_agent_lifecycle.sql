ALTER TABLE agents
  ADD COLUMN age_days NUMERIC NOT NULL DEFAULT 9000 CHECK (age_days >= 0),
  ADD COLUMN health NUMERIC NOT NULL DEFAULT 100 CHECK (health BETWEEN 0 AND 100);

ALTER TABLE agent_states
  ADD CONSTRAINT agent_states_needs_object CHECK (jsonb_typeof(needs) = 'object');
