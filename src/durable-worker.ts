import { stepSimulation, type SimulationState } from "./simulation.js";
import type { DurableSimulationRepository } from "./postgres-repository.js";

export class DurableSimulationWorker {
  private timer: ReturnType<typeof setInterval> | undefined;
  private inFlight = false;

  public constructor(private readonly repository: DurableSimulationRepository, private readonly simulationId: string, private readonly intervalMs = 1000) {
    if (!Number.isInteger(intervalMs) || intervalMs <= 0) throw new Error("intervalMs must be a positive integer");
  }

  public start(): void {
    if (this.timer !== undefined) return;
    this.timer = setInterval(() => { void this.runOnce(); }, this.intervalMs);
    void this.runOnce();
  }

  public async runOnce(): Promise<Readonly<SimulationState> | undefined> {
    if (this.inFlight) return undefined;
    this.inFlight = true;
    try {
      const state = await this.repository.get(this.simulationId);
      if (state === undefined || state.status !== "RUNNING") return state;
      const expectedTick = state.tick;
      stepSimulation(state);
      await this.repository.commit(state, expectedTick);
      return state;
    } finally {
      this.inFlight = false;
    }
  }

  public stop(): void {
    if (this.timer === undefined) return;
    clearInterval(this.timer);
    this.timer = undefined;
  }

  public isRunning(): boolean {
    return this.timer !== undefined;
  }
}
