import type { SimulationEvent, SimulationState } from "../src/simulation.js";

const apiUrl = process.env.SIMULATION_API ?? "http://localhost:3001";
const simulationId = process.env.SIMULATION_ID ?? "observatory";
const intervalMs = Number.parseInt(process.env.WATCH_INTERVAL_MS ?? "1000", 10);

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${apiUrl}${path}`, init);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return (await response.json() as { data: unknown }).data;
}

function agentNames(state: SimulationState): Map<string, string> {
  return new Map(state.agents.map((agent) => [agent.id, agent.name]));
}

function describe(event: SimulationEvent, names: Map<string, string>): string {
  const actors = event.actorIds.map((id) => names.get(id) ?? id).join(", ") || "Aurelia";
  const payload = event.payload;
  switch (event.type) {
    case "WORLD_CREATED": return `${actors} came into existence with ${payload.founders} founders across ${payload.continents} continents.`;
    case "SETTLEMENT_CREATED": return `${actors} established ${payload.name}.`;
    case "HOUSEHOLD_CREATED": return `${actors} formed a household.`;
    case "RELATIONSHIP_CREATED": return `${actors} formed a partnership.`;
    case "AGENT_MOVED": return `${actors} moved from (${payload.fromX}, ${payload.fromY}) to (${payload.toX}, ${payload.toY}).`;
    case "AGENT_MIGRATED": return `${actors} migrated from ${payload.fromRegionId} to ${payload.toRegionId}.`;
    case "RESOURCE_GATHERED": return `${actors} gathered ${payload.quantity} unit of ${payload.resource}.`;
    case "RESOURCE_CONSUMED": return `${actors} consumed ${payload.quantity} unit of ${payload.resource}.`;
    case "AGENT_RESTED": return `${actors} rested and recovered energy.`;
    case "PERSON_BORN": return `${actors} welcomed a child into generation ${payload.generation}.`;
    case "AGENT_DIED": return `${actors} died from ${payload.cause}.`;
    case "PROFESSION_CHANGED": return `${actors} became a ${payload.profession}.`;
    case "TRADE_COMPLETED": return `A trade moved food and water between ${payload.fromSettlementId} and ${payload.toSettlementId}.`;
    case "CIVILIZATION_FORMED": return `${actors} formed a civilization with population ${payload.population}.`;
    case "SETTLEMENT_STAGE_CHANGED": return `${actors} developed into a ${payload.stage}.`;
    case "POPULATION_CHANGED": return `${actors} recorded a population of ${payload.population}.`;
    case "RESOURCE_TRANSFERRED": return `Resources moved into ${payload.settlementId}: food ${payload.food}, water ${payload.water}.`;
    case "OVERSEER_INTERVENTION": return `The Overseer changed ${payload.targetId} from ${payload.before} to ${payload.after}: ${payload.reason}.`;
    default: return `${actors}: ${event.type}.`;
  }
}

function printEvent(event: SimulationEvent, names: Map<string, string>): void {
  const location = event.locationId === undefined ? "world" : event.locationId;
  process.stdout.write(`[${event.simulationTime}] ${describe(event, names)} [${location}] {${event.id}}\n`);
}

let lastEventId: string | undefined;
let running = true;

process.on("SIGINT", () => {
  running = false;
  process.stdout.write("\nWatcher stopped.\n");
});

try {
  await request(`/simulations/${simulationId}/resume`, { method: "POST" });
  process.stdout.write(`Watching ${simulationId} at ${apiUrl}. Press Ctrl+C to stop.\n`);
  while (running) {
    try {
      const state = await request(`/simulations/${simulationId}/state`) as SimulationState;
      const names = agentNames(state);
      const start = lastEventId === undefined ? 0 : state.events.findIndex((event) => event.id === lastEventId) + 1;
      for (const event of state.events.slice(Math.max(0, start))) printEvent(event, names);
      lastEventId = state.events.at(-1)?.id;
    } catch (error) {
      process.stdout.write(`[Watcher] API unavailable (${error instanceof Error ? error.message : String(error)}); retrying.\n`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
} catch (error) {
  console.error(`Watcher could not connect: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
