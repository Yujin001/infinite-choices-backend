import { applyIntervention, createSimulation, getCurrentState, getHistory, stepSimulation, type Intervention, type SimulationState } from "./simulation.js";
import type { DurableSimulationRepository } from "./postgres-repository.js";

export class DurableSimulationService {
  public constructor(private readonly repository: DurableSimulationRepository) {}

  public async create(simulationId: string, seed: string, tickMinutes = 10): Promise<Readonly<SimulationState>> {
    const state = createSimulation(simulationId, seed, tickMinutes);
    await this.repository.create(state);
    return getCurrentState(state);
  }

  public async getState(simulationId: string): Promise<Readonly<SimulationState>> {
    const state = await this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    return getCurrentState(state);
  }

  public async getEvents(simulationId: string) {
    const state = await this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    return getHistory(state);
  }

  public async step(simulationId: string): Promise<Readonly<SimulationState>> {
    const state = await this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    const expectedTick = state.tick;
    stepSimulation(state);
    await this.repository.commit(state, expectedTick);
    return getCurrentState(state);
  }

  public async pause(simulationId: string): Promise<Readonly<SimulationState>> {
    const state = await this.getMutableState(simulationId);
    if (state.status === "CANCELLED") throw new Error("simulation is cancelled");
    state.status = "PAUSED";
    await this.repository.commit(state, state.tick);
    return state;
  }

  public async resume(simulationId: string): Promise<Readonly<SimulationState>> {
    const state = await this.getMutableState(simulationId);
    if (state.status === "CANCELLED") throw new Error("simulation is cancelled");
    state.status = "RUNNING";
    await this.repository.commit(state, state.tick);
    return state;
  }

  public async snapshot(simulationId: string): Promise<Readonly<SimulationState>> {
    return this.repository.snapshot(simulationId);
  }

  public async restore(simulationId: string): Promise<Readonly<SimulationState>> {
    const state = await this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    return this.repository.restore(simulationId, state.tick);
  }

  public async intervene(simulationId: string, intervention: Intervention): Promise<Readonly<SimulationState>> {
    const state = await this.getMutableState(simulationId);
    applyIntervention(state, intervention);
    await this.repository.commit(state, state.tick);
    return state;
  }

  private async getMutableState(simulationId: string): Promise<SimulationState> {
    const state = await this.repository.get(simulationId);
    if (state === undefined) throw new Error(`simulation not found: ${simulationId}`);
    return state;
  }
}
