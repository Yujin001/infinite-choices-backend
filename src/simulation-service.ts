import { applyIntervention, createSimulation, getCurrentState, getHistory, stepSimulation, type Intervention, type SimulationState } from "./simulation.js";
import type { SimulationRepository } from "./persistence.js";

export class SimulationService {
  public constructor(private readonly repository: SimulationRepository) {}

  public create(simulationId: string, seed: string, tickMinutes = 10): Readonly<SimulationState> {
    const state = createSimulation(simulationId, seed, tickMinutes);
    this.repository.create(state);
    return getCurrentState(state);
  }

  public getState(simulationId: string): Readonly<SimulationState> {
    const state = this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    return getCurrentState(state);
  }

  public getEvents(simulationId: string) {
    const state = this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    return getHistory(state);
  }

  public step(simulationId: string): Readonly<SimulationState> {
    const state = this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    const expectedTick = state.tick;
    stepSimulation(state);
    this.repository.commit(state, expectedTick);
    return getCurrentState(state);
  }

  public pause(simulationId: string): Readonly<SimulationState> {
    const state = this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    if (state.status === "CANCELLED") throw new Error("simulation is cancelled");
    state.status = "PAUSED";
    this.repository.commit(state, state.tick);
    return getCurrentState(state);
  }

  public resume(simulationId: string): Readonly<SimulationState> {
    const state = this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    if (state.status === "CANCELLED") throw new Error("simulation is cancelled");
    state.status = "RUNNING";
    this.repository.commit(state, state.tick);
    return getCurrentState(state);
  }

  public snapshot(simulationId: string): Readonly<SimulationState> {
    return this.repository.snapshot(simulationId);
  }

  public restore(simulationId: string): Readonly<SimulationState> {
    const current = this.repository.get(simulationId);
    if (current === undefined) throw new Error(`simulation not found: ${simulationId}`);
    return this.repository.restore(simulationId, current.tick);
  }

  public intervene(simulationId: string, intervention: Intervention): Readonly<SimulationState> {
    const state = this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    applyIntervention(state, intervention);
    this.repository.commit(state, state.tick);
    return getCurrentState(state);
  }
}
