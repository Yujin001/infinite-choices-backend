import type { SimulationService } from "./simulation-service.js";

export class SimulationWorker {
  private timer: ReturnType<typeof setInterval> | undefined;

  public constructor(private readonly service: SimulationService, private readonly simulationId: string, private readonly intervalMs = 1000) {
    if (!Number.isInteger(intervalMs) || intervalMs <= 0) throw new Error("intervalMs must be a positive integer");
  }

  public start(): void {
    if (this.timer !== undefined) return;
    this.timer = setInterval(() => {
      try {
        const state = this.service.getState(this.simulationId);
        if (state.status === "RUNNING") this.service.step(this.simulationId);
      } catch {
        this.stop();
      }
    }, this.intervalMs);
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
