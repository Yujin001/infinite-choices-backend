import { createHttpServer } from "./api.js";
import { InMemorySimulationRepository } from "./persistence.js";
import { SimulationService } from "./simulation-service.js";
import { SimulationWorker } from "./worker.js";
import { PostgresSimulationRepository } from "./postgres-repository.js";
import { DurableSimulationService } from "./durable-service.js";
import { DurableSimulationWorker } from "./durable-worker.js";

const port = Number.parseInt(process.env.PORT ?? "3001", 10);
const intervalMs = Number.parseInt(process.env.WORKER_INTERVAL_MS ?? "1000", 10);

if (process.env.DATABASE_URL === undefined) {
  const repository = new InMemorySimulationRepository();
  const service = new SimulationService(repository);
  service.create("observatory", process.env.SIMULATION_SEED ?? "AURELIA-001");
  const worker = new SimulationWorker(service, "observatory", intervalMs);
  worker.start();
  createHttpServer(service).listen(port, () => console.log(`Simulation API listening on http://localhost:${port} (in-memory)`));
} else {
  const repository = new PostgresSimulationRepository(process.env.DATABASE_URL);
  const service = new DurableSimulationService(repository);
  const simulationId = "observatory";
  const seed = process.env.SIMULATION_SEED ?? "AURELIA-001";
  const worker = new DurableSimulationWorker(repository, simulationId, intervalMs);
  void service.getState(simulationId).catch(async (error: unknown) => {
    if (!(error instanceof Error) || !error.message.includes("not found")) throw error;
    await service.create(simulationId, seed);
  }).then(() => {
    worker.start();
    createHttpServer(service).listen(port, () => console.log(`Simulation API listening on http://localhost:${port} (PostgreSQL)`));
  }).catch((error: unknown) => {
    console.error("Unable to initialize durable simulation", error);
    process.exitCode = 1;
  });
}
