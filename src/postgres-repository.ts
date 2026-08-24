import { Pool, type PoolConfig } from "pg";
import type { SimulationEvent, SimulationState } from "./simulation.js";

interface CheckpointRow {
  state: SimulationState;
}

interface SnapshotRow {
  state: SimulationState;
}

export interface DurableSimulationRepository {
  create(state: SimulationState): Promise<void>;
  get(simulationId: string): Promise<SimulationState | undefined>;
  commit(state: SimulationState, expectedTick: number): Promise<void>;
  snapshot(simulationId: string): Promise<SimulationState>;
  restore(simulationId: string, expectedTick: number): Promise<SimulationState>;
  close(): Promise<void>;
}

export class PostgresSimulationRepository implements DurableSimulationRepository {
  public readonly pool: Pool;

  public constructor(config: PoolConfig | string) {
    this.pool = typeof config === "string" ? new Pool({ connectionString: config }) : new Pool(config);
  }

  public async create(state: SimulationState): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("INSERT INTO simulations (id, seed, simulation_version, world_generation_version, status, tick_minutes, current_tick) VALUES ($1, $2, $3, $4, $5, $6, $7)", [state.simulationId, state.seed, "0.1.0", "0.1.0", state.status, state.tickMinutes, state.tick]);
      await client.query("INSERT INTO simulation_state_checkpoints (simulation_id, state, event_count) VALUES ($1, $2::jsonb, $3)", [state.simulationId, JSON.stringify(state), state.events.length]);
      await insertEvents(client, state.simulationId, state.events);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  public async get(simulationId: string): Promise<SimulationState | undefined> {
    const result = await this.pool.query<CheckpointRow>("SELECT state FROM simulation_state_checkpoints WHERE simulation_id = $1", [simulationId]);
    if (result.rows[0] === undefined) return undefined;
    const state = structuredClone(result.rows[0].state);
    if (state.settlements === undefined) Object.assign(state, { settlements: [] });
    if (state.households === undefined) Object.assign(state, { households: [] });
    if (state.civilizations === undefined) Object.assign(state, { civilizations: [] });
    for (const continent of state.world.continents) {
      if (continent.regions === undefined) Object.assign(continent, { regions: [{ id: `${continent.id}-north`, name: `${continent.name} North` }, { id: `${continent.id}-south`, name: `${continent.name} South` }] });
      for (const resource of continent.resources) {
        if (resource.regionId === undefined) Object.assign(resource, { regionId: resource.type === "FOOD" ? continent.regions[1]!.id : continent.regions[0]!.id });
      }
    }
    for (const agent of state.agents) {
      if (agent.regionId === undefined) Object.assign(agent, { regionId: `${agent.continentId}-north` });
      if (agent.profession === undefined) Object.assign(agent, { profession: "GATHERER" });
    }
    for (const settlement of state.settlements) {
      if (settlement.regionId === undefined) Object.assign(settlement, { regionId: `${settlement.continentId}-north` });
      if (settlement.stage === undefined) Object.assign(settlement, { stage: "CAMP" });
    }
    return state;
  }

  public async commit(state: SimulationState, expectedTick: number): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query("UPDATE simulation_state_checkpoints SET state = $1::jsonb, event_count = $2, updated_at = NOW() WHERE simulation_id = $3 AND (state->>'tick')::bigint = $4 RETURNING simulation_id", [JSON.stringify(state), state.events.length, state.simulationId, expectedTick]);
      if (result.rowCount !== 1) throw new Error("simulation version conflict or simulation not found");
      await client.query("UPDATE simulations SET status = $1, current_tick = $2, updated_at = NOW() WHERE id = $3", [state.status, state.tick, state.simulationId]);
      await insertEvents(client, state.simulationId, state.events);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  public async snapshot(simulationId: string): Promise<SimulationState> {
    const state = await this.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    await this.pool.query("INSERT INTO snapshots (id, simulation_id, tick, rng_state, state, simulation_version) VALUES ($1, $2, $3, $4, $5::jsonb, $6) ON CONFLICT (simulation_id, timeline_id, tick) DO UPDATE SET state = EXCLUDED.state, rng_state = EXCLUDED.rng_state", [`snapshot-${simulationId}-${state.tick}`, simulationId, state.tick, "not-modeled", JSON.stringify(state), "0.1.0"]);
    return structuredClone(state);
  }

  public async restore(simulationId: string, expectedTick: number): Promise<SimulationState> {
    const current = await this.get(simulationId);
    const snapshotResult = await this.pool.query<SnapshotRow>("SELECT state FROM snapshots WHERE simulation_id = $1 ORDER BY tick DESC LIMIT 1", [simulationId]);
    const snapshot = snapshotResult.rows[0]?.state;
    if (current === undefined || snapshot === undefined) throw new Error(`snapshot not found: ${simulationId}`);
    if (current.tick !== expectedTick) throw new Error("simulation version conflict");
    const restored = { ...structuredClone(snapshot), events: current.events };
    await this.commit(restored, expectedTick);
    return restored;
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}

async function insertEvents(client: { query: (text: string, values?: unknown[]) => Promise<unknown> }, simulationId: string, events: readonly SimulationEvent[]): Promise<void> {
  for (const event of events) {
    await client.query("INSERT INTO events (id, simulation_id, sequence, tick, event_type, payload, actor_ids, location_id) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8) ON CONFLICT (id) DO NOTHING", [event.id, simulationId, Number(event.id.replace("event-", "")), event.tick, event.type, JSON.stringify(event.payload), JSON.stringify(event.actorIds), event.locationId ?? null]);
  }
}
