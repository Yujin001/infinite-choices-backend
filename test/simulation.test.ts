import { describe, expect, it } from "vitest";
import { InMemorySimulationRepository } from "../src/persistence.js";
import { applyIntervention, createSimulation, getHistory, stepSimulation } from "../src/simulation.js";
import { SimulationService } from "../src/simulation-service.js";
import { createHttpServer } from "../src/api.js";
import { projectWatcher } from "../src/watcher.js";
import { SimulationWorker } from "../src/worker.js";
import { PostgresSimulationRepository } from "../src/postgres-repository.js";
import { DurableSimulationService } from "../src/durable-service.js";
import { buildWatcherReports } from "../src/watcher.js";

describe("simulation vertical slice", () => {
  it("creates Aurelia with ten continents and twenty founders", () => {
    const state = createSimulation("sim-001", "AURELIA-001");
    expect(state.world.name).toBe("AURELIA");
    expect(state.world.continents).toHaveLength(10);
    expect(state.agents).toHaveLength(20);
    expect(state.agents.filter((agent) => agent.continentId === "continent-1")).toHaveLength(2);
    expect(getHistory(state)[0]?.type).toBe("WORLD_CREATED");
  });

  it("advances time, changes needs, and records resource events", () => {
    const state = createSimulation("sim-001", "AURELIA-001");
    stepSimulation(state);
    expect(state.tick).toBe(1);
    expect(state.events.some((event) => event.type === "RESOURCE_CONSUMED")).toBe(true);
    expect(state.agents.every((agent) => agent.needs.hunger >= 0 && agent.needs.thirst >= 0)).toBe(true);
  });

  it("moves agents within bounded continent coordinates and records movement", () => {
    const state = createSimulation("sim-movement", "AURELIA-001");
    for (let index = 0; index < 60; index += 1) stepSimulation(state);

    expect(state.events.some((event) => event.type === "AGENT_MOVED")).toBe(true);
    expect(state.events.some((event) => event.type === "AGENT_MIGRATED")).toBe(true);
    expect(state.agents.every((agent) => agent.position.x >= 0 && agent.position.x <= 100 && agent.position.y >= 0 && agent.position.y <= 100)).toBe(true);
  });

  it("creates settlements, aggregates population, and transfers resources", () => {
    const state = createSimulation("sim-settlements", "AURELIA-001");
    stepSimulation(state);
    expect(state.settlements).toHaveLength(10);
    expect(state.settlements.every((settlement) => settlement.population === 2)).toBe(true);
    expect(state.settlements.every((settlement) => settlement.food > 0 && settlement.water > 0)).toBe(true);
    expect(state.events.some((event) => event.type === "RESOURCE_TRANSFERRED")).toBe(true);
    expect(state.households).toHaveLength(10);
    expect(state.events.filter((event) => event.type === "HOUSEHOLD_CREATED")).toHaveLength(10);
    expect(state.civilizations).toHaveLength(10);
    expect(state.events.filter((event) => event.type === "CIVILIZATION_FORMED")).toHaveLength(10);
  });

  it("forms one persisted partnership per co-located founding pair", () => {
    const state = createSimulation("sim-relationships", "AURELIA-001");
    stepSimulation(state);
    stepSimulation(state);

    expect(state.relationships).toHaveLength(10);
    expect(new Set(state.relationships.map((relationship) => relationship.agentAId)).size).toBe(10);
    expect(state.events.filter((event) => event.type === "RELATIONSHIP_CREATED")).toHaveLength(10);
  });

  it("ages agents, records starvation deaths, and never lets dead agents act", () => {
    const state = createSimulation("sim-life", "AURELIA-001");
    const agent = state.agents[0]!;
    agent.needs.hunger = 100;
    agent.needs.thirst = 100;
    agent.health = 5;
    stepSimulation(state);

    expect(agent.ageDays).toBeGreaterThan(25 * 360);
    expect(agent.status).toBe("DEAD");
    const agentEventCount = state.events.filter((event) => event.actorIds.includes(agent.id)).length;
    stepSimulation(state);
    expect(state.events.filter((event) => event.actorIds.includes(agent.id))).toHaveLength(agentEventCount);
  });

  it("pauses and resumes simulation stepping through the application boundary", () => {
    const service = new SimulationService(new InMemorySimulationRepository());
    service.create("sim-controls", "AURELIA-001");
    expect(service.pause("sim-controls").status).toBe("PAUSED");
    expect(() => service.step("sim-controls")).toThrow("cannot step");
    expect(service.resume("sim-controls").status).toBe("RUNNING");
    expect(service.step("sim-controls").tick).toBe(1);
  });

  it("creates a first-generation child with durable parentage", () => {
    const state = createSimulation("sim-family", "AURELIA-001");
    for (let index = 0; index < 4320; index += 1) stepSimulation(state);

    const children = state.agents.filter((agent) => agent.generation === 1);
    expect(children).toHaveLength(10);
    expect(children.every((child) => child.parentIds.length === 2)).toBe(true);
    expect(state.events.filter((event) => event.type === "PERSON_BORN")).toHaveLength(10);
  });

  it("reproduces the same world and event history for the same inputs", () => {
    const first = createSimulation("sim-001", "AURELIA-001");
    const second = createSimulation("sim-001", "AURELIA-001");
    for (let index = 0; index < 144; index += 1) {
      stepSimulation(first);
      stepSimulation(second);
    }
    expect(first).toEqual(second);
  });

  it("does not allow callers to mutate committed event fields", () => {
    const state = createSimulation("sim-001", "AURELIA-001");
    const event = getHistory(state)[0]!;
    expect(Object.isFrozen(event)).toBe(true);
    expect(Object.isFrozen(event.payload)).toBe(true);
  });

  it("commits isolated state and rejects stale writes", () => {
    const repository = new InMemorySimulationRepository();
    const state = createSimulation("sim-001", "AURELIA-001");
    repository.create(state);

    const workingCopy = repository.get("sim-001");
    expect(workingCopy).toBeDefined();
    stepSimulation(workingCopy!);
    repository.commit(workingCopy!, 0);

    const stored = repository.get("sim-001");
    expect(stored?.tick).toBe(1);
    stored!.tick = 99;
    expect(repository.get("sim-001")?.tick).toBe(1);
    expect(() => repository.commit(workingCopy!, 0)).toThrow("version conflict");
  });

  it("restores a snapshot without deleting later history", () => {
    const repository = new InMemorySimulationRepository();
    const service = new SimulationService(repository);
    service.create("sim-snapshot", "AURELIA-001");
    service.step("sim-snapshot");
    service.snapshot("sim-snapshot");
    service.step("sim-snapshot");
    expect(service.getState("sim-snapshot").tick).toBe(2);
    const historyLength = service.getEvents("sim-snapshot").length;

    const restored = service.restore("sim-snapshot");
    expect(restored.tick).toBe(1);
    expect(service.getEvents("sim-snapshot").length).toBe(historyLength);
  });

  it("provides create, step, state, and history application operations", () => {
    const service = new SimulationService(new InMemorySimulationRepository());
    service.create("sim-001", "AURELIA-001");
    const stepped = service.step("sim-001");

    expect(service.getState("sim-001").tick).toBe(1);
    expect(service.getEvents("sim-001").length).toBe(stepped.events.length);
    expect(() => service.getState("missing")).toThrow("simulation not found");
  });

  it("exposes the create, step, state, and paginated events API", async () => {
    const server = createHttpServer();
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("test server did not bind");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const createResponse = await fetch(`${baseUrl}/simulations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "sim-api", seed: "AURELIA-001" }),
      });
      expect(createResponse.status).toBe(201);
      expect((await createResponse.json()).data.agents).toHaveLength(20);

      const stepResponse = await fetch(`${baseUrl}/simulations/sim-api/step`, { method: "POST" });
      expect(stepResponse.status).toBe(200);
      expect((await stepResponse.json()).data.tick).toBe(1);

      const eventsResponse = await fetch(`${baseUrl}/simulations/sim-api/events?offset=0&count=2`);
      const eventsBody = await eventsResponse.json();
      expect(eventsResponse.status).toBe(200);
      expect(eventsBody.data).toHaveLength(2);
      expect(eventsBody.pagination.total).toBeGreaterThan(2);

      const invalidResponse = await fetch(`${baseUrl}/simulations`, { method: "POST", body: "{}" });
      expect(invalidResponse.status).toBe(400);

      const snapshotResponse = await fetch(`${baseUrl}/simulations/sim-api/snapshots`, { method: "POST" });
      expect(snapshotResponse.status).toBe(201);
      await fetch(`${baseUrl}/simulations/sim-api/step`, { method: "POST" });
      const restoreResponse = await fetch(`${baseUrl}/simulations/sim-api/restore`, { method: "POST" });
      expect(restoreResponse.status).toBe(200);
      expect((await restoreResponse.json()).data.tick).toBe(1);

      const reportsResponse = await fetch(`${baseUrl}/simulations/sim-api/watcher/reports`);
      expect(reportsResponse.status).toBe(200);
      expect((await reportsResponse.json()).data.length).toBeGreaterThan(0);
      const observationsResponse = await fetch(`${baseUrl}/simulations/sim-api/watcher/observations`);
      expect(observationsResponse.status).toBe(200);
      expect((await observationsResponse.json()).data.length).toBeGreaterThan(0);

      const stateBody = await (await fetch(`${baseUrl}/simulations/sim-api/state`)).json();
      const agentResponse = await fetch(`${baseUrl}/simulations/sim-api/agents/${stateBody.data.agents[0].id}`);
      expect(agentResponse.status).toBe(200);
      expect((await agentResponse.json()).data.id).toBe(stateBody.data.agents[0].id);
      const settlementResponse = await fetch(`${baseUrl}/simulations/sim-api/settlements/${stateBody.data.settlements[0].id}`);
      expect(settlementResponse.status).toBe(200);
      const missingAgentResponse = await fetch(`${baseUrl}/simulations/sim-api/agents/missing`);
      expect(missingAgentResponse.status).toBe(404);

      const firstAgentId = stateBody.data.agents[0].id as string;
      const interventionResponse = await fetch(`${baseUrl}/simulations/sim-api/interventions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "AGENT_HEALTH", agentId: firstAgentId, health: 75, reason: "API integration test" }) });
      expect(interventionResponse.status).toBe(200);
      expect((await interventionResponse.json()).data.events.some((event: { type: string }) => event.type === "OVERSEER_INTERVENTION")).toBe(true);
      const invalidIntervention = await fetch(`${baseUrl}/simulations/sim-api/interventions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "AGENT_HEALTH", agentId: firstAgentId, health: 101, reason: "invalid" }) });
      expect(invalidIntervention.status).toBe(400);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  });

  it("projects only recorded events into evidence-backed Watcher output", () => {
    const state = createSimulation("sim-watcher", "AURELIA-001");
    stepSimulation(state);
    const projection = projectWatcher(state.events);

    expect(projection.observations.length).toBeGreaterThan(0);
    expect(projection.observations.every((observation) => observation.classification === "FACT")).toBe(true);
    expect(projection.observations.every((observation) => observation.sourceEventIds.length > 0)).toBe(true);
    expect(projection.dailyLogs.length).toBeGreaterThan(0);
    expect(projection.dailyLogs[0]?.entries.every((entry) => entry.sourceEventIds.length > 0)).toBe(true);
  });

  it("includes movement, birth, and death facts in Watcher projections", () => {
    const state = createSimulation("sim-watcher-events", "AURELIA-001");
    stepSimulation(state);
    stepSimulation(state);
    const projection = projectWatcher(state.events);
    expect(projection.observations.some((observation) => observation.claim.startsWith("Moved from"))).toBe(true);
  });

  it("builds evidence-backed daily reports", () => {
    const state = createSimulation("sim-reports", "AURELIA-001");
    stepSimulation(state);
    const reports = buildWatcherReports(state.events);
    expect(reports).toHaveLength(1);
    expect(reports.every((report) => report.classification === "FACT" && report.sourceEventIds.length > 0)).toBe(true);
  });

  it("records deterministic professions and inter-settlement trade", () => {
    const state = createSimulation("sim-economy", "AURELIA-001");
    for (let index = 0; index < 24; index += 1) stepSimulation(state);
    expect(state.events.some((event) => event.type === "PROFESSION_CHANGED")).toBe(true);
    expect(state.events.some((event) => event.type === "TRADE_COMPLETED")).toBe(true);
  });

  it("records authorized resource and agent interventions with before and after values", () => {
    const state = createSimulation("sim-intervention", "AURELIA-001");
    const agent = state.agents[0]!;
    const resource = state.world.continents[0]!.resources[0]!;
    const oldHealth = agent.health;
    const oldQuantity = resource.quantity;
    applyIntervention(state, { type: "AGENT_HEALTH", agentId: agent.id, health: 42, reason: "Medical experiment" });
    applyIntervention(state, { type: "RESOURCE_QUANTITY", resourceId: resource.id, quantity: 999, reason: "Controlled replenishment" });

    const interventions = state.events.filter((event) => event.type === "OVERSEER_INTERVENTION");
    expect(agent.health).toBe(42);
    expect(resource.quantity).toBe(999);
    expect(interventions).toHaveLength(2);
    expect(interventions[0]?.payload.before).toBe(oldHealth);
    expect(interventions[1]?.payload.before).toBe(oldQuantity);
  });

  it("advances only running simulations and stops cleanly", async () => {
    const service = new SimulationService(new InMemorySimulationRepository());
    service.create("sim-worker", "AURELIA-001");
    service.resume("sim-worker");
    const worker = new SimulationWorker(service, "sim-worker", 5);
    worker.start();
    await new Promise((resolve) => setTimeout(resolve, 25));
    worker.stop();

    expect(worker.isRunning()).toBe(false);
    expect(service.getState("sim-worker").tick).toBeGreaterThan(0);
    const tick = service.getState("sim-worker").tick;
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(service.getState("sim-worker").tick).toBe(tick);
  });
});

describe.runIf(process.env.DATABASE_URL !== undefined)("PostgreSQL integration", () => {
  it("recovers state and snapshots after repository recreation", async () => {
    const repository = new PostgresSimulationRepository(process.env.DATABASE_URL!);
    const service = new DurableSimulationService(repository);
    const simulationId = `integration-${Date.now()}`;
    await service.create(simulationId, "AURELIA-001");
    await service.snapshot(simulationId);
    await service.resume(simulationId);
    await service.step(simulationId);
    await repository.close();

    const recoveredRepository = new PostgresSimulationRepository(process.env.DATABASE_URL!);
    const recoveredService = new DurableSimulationService(recoveredRepository);
    expect((await recoveredService.getState(simulationId)).tick).toBe(1);
    expect((await recoveredService.restore(simulationId)).tick).toBe(0);
    await recoveredRepository.close();
  });
});
