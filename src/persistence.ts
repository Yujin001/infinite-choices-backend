import type { SimulationState } from "./simulation.js";

export interface SimulationRepository {
  create(state: SimulationState): void;
  get(simulationId: string): SimulationState | undefined;
  commit(state: SimulationState, expectedTick: number): void;
  snapshot(simulationId: string): SimulationState;
  restore(simulationId: string, expectedTick: number): SimulationState;
}

function cloneState(state: SimulationState): SimulationState {
  return structuredClone(state);
}

export class InMemorySimulationRepository implements SimulationRepository {
  private readonly states = new Map<string, SimulationState>();
  private readonly snapshots = new Map<string, SimulationState>();

  public create(state: SimulationState): void {
    if (this.states.has(state.simulationId)) {
      throw new Error(`simulation already exists: ${state.simulationId}`);
    }
    this.states.set(state.simulationId, cloneState(state));
  }

  public get(simulationId: string): SimulationState | undefined {
    const state = this.states.get(simulationId);
    return state === undefined ? undefined : cloneState(state);
  }

  public commit(state: SimulationState, expectedTick: number): void {
    const current = this.states.get(state.simulationId);
    if (current === undefined) throw new Error(`simulation not found: ${state.simulationId}`);
    if (current.tick !== expectedTick) {
      throw new Error(`simulation version conflict: expected tick ${expectedTick}, actual ${current.tick}`);
    }
    this.states.set(state.simulationId, cloneState(state));
  }

  public snapshot(simulationId: string): SimulationState {
    const state = this.states.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    this.snapshots.set(simulationId, cloneState(state));
    return cloneState(state);
  }

  public restore(simulationId: string, expectedTick: number): SimulationState {
    const current = this.states.get(simulationId);
    const saved = this.snapshots.get(simulationId);
    if (current === undefined || saved === undefined) throw new Error(`snapshot not found: ${simulationId}`);
    if (current.tick !== expectedTick) {
      throw new Error(`simulation version conflict: expected tick ${expectedTick}, actual ${current.tick}`);
    }
    const restored = cloneState(saved);
    const historicalEvents = cloneState(current).events;
    const restoredWithHistory: SimulationState = { ...restored, events: historicalEvents };
    this.states.set(simulationId, restoredWithHistory);
    return cloneState(restoredWithHistory);
  }
}
