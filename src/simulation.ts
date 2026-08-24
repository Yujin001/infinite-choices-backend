export const CONTINENT_NAMES = [
  "Avaris",
  "Elyndor",
  "Kharuun",
  "Serathis",
  "Orinth",
  "Valessa",
  "Nymora",
  "Draeven",
  "Thalor",
  "Caelith",
] as const;

export type AgentStatus = "ALIVE" | "DEAD";
export type SimulationStatus = "READY" | "RUNNING" | "PAUSED" | "CANCELLED";
export type ActionType = "REST" | "SEEK_WATER" | "SEEK_FOOD" | "MOVE";
export type EventType = "WORLD_CREATED" | "AGENT_RESTED" | "RESOURCE_GATHERED" | "RESOURCE_CONSUMED" | "RELATIONSHIP_CREATED" | "AGENT_DIED" | "AGENT_MOVED" | "AGENT_MIGRATED" | "PERSON_BORN" | "SETTLEMENT_CREATED" | "POPULATION_CHANGED" | "RESOURCE_TRANSFERRED" | "HOUSEHOLD_CREATED" | "SETTLEMENT_STAGE_CHANGED" | "PROFESSION_CHANGED" | "TRADE_COMPLETED" | "CIVILIZATION_FORMED" | "OVERSEER_INTERVENTION";

export interface Needs {
  hunger: number;
  thirst: number;
  energy: number;
}

export interface Position {
  x: number;
  y: number;
}

export interface ResourceNode {
  readonly id: string;
  readonly type: "FOOD" | "WATER";
  readonly continentId: string;
  readonly regionId: string;
  quantity: number;
  readonly regenerationRate: number;
}

export interface Agent {
  readonly id: string;
  readonly name: string;
  readonly sex: "MALE" | "FEMALE";
  readonly continentId: string;
  regionId: string;
  readonly generation: number;
  readonly parentIds: readonly string[];
  profession: "GATHERER" | "HUNTER" | "BUILDER" | "TRADER";
  position: Position;
  ageDays: number;
  health: number;
  needs: Needs;
  status: AgentStatus;
}

export interface Relationship {
  readonly id: string;
  readonly agentAId: string;
  readonly agentBId: string;
  readonly type: "PARTNER";
  readonly strength: number;
  readonly trust: number;
  readonly formedTick: number;
}

export interface Settlement {
  readonly id: string;
  readonly name: string;
  readonly continentId: string;
  readonly regionId: string;
  stage: "CAMP" | "VILLAGE" | "TOWN";
  population: number;
  food: number;
  water: number;
}

export interface Household {
  readonly id: string;
  readonly settlementId: string;
  readonly agentIds: string[];
}

export interface Civilization {
  readonly id: string;
  readonly name: string;
  readonly settlementIds: string[];
  population: number;
}

export interface Continent {
  readonly id: string;
  readonly ordinal: number;
  readonly name: string;
  readonly environment: "RIVER_PLAINS" | "FOREST" | "MOUNTAIN_BASIN" | "GRASSLAND" | "TROPICAL_COAST" | "VOLCANIC_HIGHLANDS" | "WETLAND" | "DESERT" | "COLD_PLAINS" | "ISLAND";
  readonly regions: readonly { id: string; name: string }[];
  readonly resources: ResourceNode[];
}

export interface World {
  readonly id: string;
  readonly name: "AURELIA";
  readonly seed: string;
  readonly continents: Continent[];
}

export interface SimulationEvent {
  readonly id: string;
  readonly simulationId: string;
  readonly tick: number;
  readonly simulationTime: string;
  readonly type: EventType;
  readonly actorIds: readonly string[];
  readonly locationId?: string;
  readonly payload: Readonly<Record<string, string | number>>;
}

export type Intervention = { type: "RESOURCE_QUANTITY"; resourceId: string; quantity: number; reason: string } | { type: "AGENT_HEALTH"; agentId: string; health: number; reason: string };

export interface SimulationState {
  readonly simulationId: string;
  readonly seed: string;
  readonly tickMinutes: number;
  status: SimulationStatus;
  tick: number;
  readonly world: World;
  readonly agents: Agent[];
  readonly relationships: Relationship[];
  readonly settlements: Settlement[];
  readonly households: Household[];
  readonly civilizations: Civilization[];
  readonly events: SimulationEvent[];
}

class SeededRandom {
  private state: number;

  public constructor(seed: string) {
    this.state = Array.from(seed).reduce((hash, character) => ((hash << 5) - hash + character.charCodeAt(0)) | 0, 0) || 1;
  }

  public next(): number {
    this.state = Math.imul(1664525, this.state) + 1013904223;
    return (this.state >>> 0) / 4294967296;
  }
}

const environments: Continent["environment"][] = [
  "RIVER_PLAINS", "FOREST", "MOUNTAIN_BASIN", "GRASSLAND", "TROPICAL_COAST",
  "VOLCANIC_HIGHLANDS", "WETLAND", "DESERT", "COLD_PLAINS", "ISLAND",
];

function simulationTime(tick: number, tickMinutes: number): string {
  const totalMinutes = tick * tickMinutes;
  const day = Math.floor(totalMinutes / 1440) + 1;
  const minutesInDay = totalMinutes % 1440;
  const hour = Math.floor(minutesInDay / 60).toString().padStart(2, "0");
  const minute = (minutesInDay % 60).toString().padStart(2, "0");
  return `YEAR 1 / DAY ${day} ${hour}:${minute}`;
}

function createWorld(simulationId: string, seed: string, random: SeededRandom): World {
  const continents = CONTINENT_NAMES.map((name, index) => {
    const continentId = `continent-${index + 1}`;
    const regions = [{ id: `${continentId}-north`, name: `${name} North` }, { id: `${continentId}-south`, name: `${name} South` }];
    const resources: ResourceNode[] = [
      { id: `${continentId}-water`, type: "WATER", continentId, regionId: regions[0]!.id, quantity: 100 + Math.floor(random.next() * 101), regenerationRate: 2 },
      { id: `${continentId}-food`, type: "FOOD", continentId, regionId: regions[1]!.id, quantity: 80 + Math.floor(random.next() * 81), regenerationRate: 1 },
    ];
    return { id: continentId, ordinal: index + 1, name, environment: environments[index]!, regions, resources };
  });
  return { id: `planet-${simulationId}`, name: "AURELIA", seed, continents };
}

function createFounders(world: World): Agent[] {
  return world.continents.flatMap((continent) => [
    { id: `agent-${continent.ordinal}-male`, name: `${continent.name}-Founder-M`, sex: "MALE" as const, continentId: continent.id, regionId: continent.regions[0]!.id, generation: 0, parentIds: [], profession: "GATHERER", position: { x: 45, y: 50 }, ageDays: 25 * 360, health: 100, needs: { hunger: 18, thirst: 18, energy: 78 }, status: "ALIVE" as const },
    { id: `agent-${continent.ordinal}-female`, name: `${continent.name}-Founder-F`, sex: "FEMALE" as const, continentId: continent.id, regionId: continent.regions[1]!.id, generation: 0, parentIds: [], profession: "GATHERER", position: { x: 55, y: 50 }, ageDays: 25 * 360, health: 100, needs: { hunger: 18, thirst: 18, energy: 78 }, status: "ALIVE" as const },
  ]);
}

function chooseAction(agent: Agent): ActionType {
  if (agent.needs.energy < 25) return "REST";
  if (agent.needs.thirst >= agent.needs.hunger) return "SEEK_WATER";
  if (agent.needs.hunger >= 30) return "SEEK_FOOD";
  return "MOVE";
}

function appendEvent(state: SimulationState, type: EventType, actorIds: string[], locationId: string | undefined, payload: Record<string, string | number>): void {
  const event: SimulationEvent = Object.freeze({
    id: `event-${state.events.length + 1}`,
    simulationId: state.simulationId,
    tick: state.tick,
    simulationTime: simulationTime(state.tick, state.tickMinutes),
    type,
    actorIds: Object.freeze([...actorIds]),
    ...(locationId === undefined ? {} : { locationId }),
    payload: Object.freeze({ ...payload }),
  });
  state.events.push(event);
}

function formInitialPartnerships(state: SimulationState): void {
  for (const continent of state.world.continents) {
    const residents = state.agents.filter((agent) => agent.continentId === continent.id && agent.status === "ALIVE");
    if (residents.length !== 2) continue;
    const [first, second] = residents[0]!.id < residents[1]!.id ? [residents[0]!, residents[1]!] : [residents[1]!, residents[0]!];
    let relationship = state.relationships.find((candidate) => candidate.agentAId === first.id && candidate.agentBId === second.id);
    if (relationship === undefined) {
      relationship = Object.freeze({ id: `relationship-${state.relationships.length + 1}`, agentAId: first.id, agentBId: second.id, type: "PARTNER", strength: 0.5, trust: 0.5, formedTick: state.tick });
      state.relationships.push(relationship);
      appendEvent(state, "RELATIONSHIP_CREATED", [first.id, second.id], continent.id, { relationshipId: relationship.id, type: relationship.type });
    }
    const settlement = state.settlements.find((candidate) => candidate.continentId === continent.id);
    if (settlement !== undefined && !state.households.some((household) => household.agentIds.includes(first.id) || household.agentIds.includes(second.id))) {
      const household: Household = { id: `household-${state.households.length + 1}`, settlementId: settlement.id, agentIds: [first.id, second.id] };
      state.households.push(household);
      appendEvent(state, "HOUSEHOLD_CREATED", household.agentIds, settlement.id, { householdId: household.id });
    }
  }
}

function createChildren(state: SimulationState): void {
  const ticksPerMonth = Math.floor((1440 / state.tickMinutes) * 30);
  if (state.tick === 0 || state.tick % ticksPerMonth !== 0) return;
  for (const relationship of state.relationships) {
    const first = state.agents.find((agent) => agent.id === relationship.agentAId);
    const second = state.agents.find((agent) => agent.id === relationship.agentBId);
    if (first === undefined || second === undefined || first.status === "DEAD" || second.status === "DEAD") continue;
    if (state.agents.some((agent) => agent.parentIds.length === 2 && agent.parentIds.includes(first.id) && agent.parentIds.includes(second.id))) continue;
    const continent = state.world.continents.find((candidate) => candidate.id === first.continentId)!;
    const childId = `agent-child-${state.agents.length + 1}`;
    const child: Agent = { id: childId, name: `${continent.name}-Child-${state.agents.length + 1}`, sex: state.agents.length % 2 === 0 ? "MALE" : "FEMALE", continentId: first.continentId, regionId: first.regionId, generation: Math.max(first.generation, second.generation) + 1, parentIds: Object.freeze([first.id, second.id]), profession: "GATHERER", position: { x: (first.position.x + second.position.x) / 2, y: (first.position.y + second.position.y) / 2 }, ageDays: 0, health: 100, needs: { hunger: 0, thirst: 0, energy: 70 }, status: "ALIVE" };
    state.agents.push(child);
    appendEvent(state, "PERSON_BORN", [first.id, second.id, child.id], continent.id, { childId, generation: child.generation });
  }
}

function updateSettlements(state: SimulationState): void {
  for (const continent of state.world.continents) {
    let settlement = state.settlements.find((candidate) => candidate.continentId === continent.id);
    if (settlement === undefined) {
      settlement = { id: `settlement-${continent.ordinal}`, name: `${continent.name} River Camp`, continentId: continent.id, regionId: continent.regions[0]!.id, stage: "CAMP", population: 0, food: 0, water: 0 };
      state.settlements.push(settlement);
      appendEvent(state, "SETTLEMENT_CREATED", [], continent.id, { settlementId: settlement.id, name: settlement.name });
    }
    const population = state.agents.filter((agent) => agent.continentId === continent.id && agent.status === "ALIVE").length;
    if (population !== settlement.population) {
      settlement.population = population;
      appendEvent(state, "POPULATION_CHANGED", [], continent.id, { settlementId: settlement.id, population });
    }
    const nextStage = population >= 20 && settlement.food >= population * 5 && settlement.water >= population * 5 ? "VILLAGE" : population >= 5 ? "VILLAGE" : "CAMP";
    if (settlement.stage !== nextStage) {
      settlement.stage = nextStage;
      appendEvent(state, "SETTLEMENT_STAGE_CHANGED", [], settlement.id, { settlementId: settlement.id, stage: nextStage });
    }
    const food = continent.resources.find((resource) => resource.type === "FOOD")!;
    const water = continent.resources.find((resource) => resource.type === "WATER")!;
    const foodTransfer = settlement.food < population * 5 ? Math.min(food.quantity, population * 5 - settlement.food) : 0;
    const waterTransfer = settlement.water < population * 5 ? Math.min(water.quantity, population * 5 - settlement.water) : 0;
    food.quantity -= foodTransfer;
    water.quantity -= waterTransfer;
    settlement.food += foodTransfer;
    settlement.water += waterTransfer;
    if (foodTransfer > 0 || waterTransfer > 0) appendEvent(state, "RESOURCE_TRANSFERRED", [], continent.id, { settlementId: settlement.id, fromRegionId: food.regionId, toRegionId: settlement.regionId, food: foodTransfer, water: waterTransfer });
  }
}

function updateSociety(state: SimulationState): void {
  for (const agent of state.agents) {
    if (agent.status !== "ALIVE" || agent.profession !== "GATHERER") continue;
    const continent = state.world.continents.find((candidate) => candidate.id === agent.continentId)!;
    const profession = continent.environment === "FOREST" || continent.environment === "GRASSLAND" ? "HUNTER" : agent.id.endsWith("female") ? "BUILDER" : "GATHERER";
    if (profession !== agent.profession) {
      agent.profession = profession;
      appendEvent(state, "PROFESSION_CHANGED", [agent.id], continent.id, { profession });
    }
  }
  if (state.tick % 24 === 0 && state.settlements.length > 1) {
    const source = state.settlements[0]!;
    const destination = state.settlements[1]!;
    if (source.food > 0 && destination.water > 0) {
      source.food -= 1;
      destination.water -= 1;
      source.water += 1;
      destination.food += 1;
      appendEvent(state, "TRADE_COMPLETED", [], `${source.id}->${destination.id}`, { fromSettlementId: source.id, toSettlementId: destination.id, food: 1, water: 1 });
    }
  }
  for (const settlement of state.settlements) {
    let civilization = state.civilizations.find((candidate) => candidate.settlementIds.includes(settlement.id));
    if (civilization === undefined && settlement.population >= 2) {
      civilization = { id: `civilization-${state.civilizations.length + 1}`, name: `${settlement.name} Civilization`, settlementIds: [settlement.id], population: settlement.population };
      state.civilizations.push(civilization);
      appendEvent(state, "CIVILIZATION_FORMED", [], settlement.id, { civilizationId: civilization.id, population: civilization.population });
    } else if (civilization !== undefined) {
      civilization.population = settlement.population;
    }
  }
}

export function createSimulation(simulationId: string, seed: string, tickMinutes = 10): SimulationState {
  if (!simulationId.trim() || !seed.trim()) throw new Error("simulationId and seed are required");
  if (!Number.isInteger(tickMinutes) || tickMinutes <= 0) throw new Error("tickMinutes must be a positive integer");
  const random = new SeededRandom(seed);
  const world = createWorld(simulationId, seed, random);
  const state: SimulationState = { simulationId, seed, tickMinutes, status: "READY", tick: 0, world, agents: createFounders(world), relationships: [], settlements: [], households: [], civilizations: [], events: [] };
  appendEvent(state, "WORLD_CREATED", [], world.id, { continents: world.continents.length, founders: state.agents.length });
  return state;
}

export function stepSimulation(state: SimulationState): SimulationState {
  if (state.status === "PAUSED" || state.status === "CANCELLED") throw new Error(`simulation cannot step while ${state.status.toLowerCase()}`);
  state.tick += 1;
  updateSettlements(state);
  formInitialPartnerships(state);
  for (const agent of state.agents) {
    if (agent.status === "DEAD") continue;
    agent.ageDays += state.tickMinutes / 1440;
    agent.needs.hunger = Math.min(100, agent.needs.hunger + 1);
    agent.needs.thirst = Math.min(100, agent.needs.thirst + 1);
    agent.needs.energy = Math.max(0, agent.needs.energy - 2);
    if (agent.needs.hunger >= 100 || agent.needs.thirst >= 100) agent.health = Math.max(0, agent.health - 5);
    if (agent.health === 0) {
      agent.status = "DEAD";
      appendEvent(state, "AGENT_DIED", [agent.id], agent.continentId, { ageDays: Math.floor(agent.ageDays), cause: agent.needs.thirst >= 100 ? "THIRST" : "HUNGER" });
      continue;
    }
    const action = chooseAction(agent);
    const continent = state.world.continents.find((candidate) => candidate.id === agent.continentId)!;
    if (action === "MOVE") {
      const previousPosition = { ...agent.position };
      agent.position = { x: Math.min(100, agent.position.x + (agent.id.endsWith("male") ? 2 : -2)), y: Math.min(100, agent.position.y + 1) };
      agent.needs.energy = Math.max(0, agent.needs.energy - 3);
      appendEvent(state, "AGENT_MOVED", [agent.id], continent.id, { fromX: previousPosition.x, fromY: previousPosition.y, toX: agent.position.x, toY: agent.position.y });
      if (state.tick % 12 === 0) {
        const destination = continent.regions.find((region) => region.id !== agent.regionId)!;
        const origin = agent.regionId;
        agent.regionId = destination.id;
        appendEvent(state, "AGENT_MIGRATED", [agent.id], continent.id, { fromRegionId: origin, toRegionId: destination.id });
      }
      continue;
    }
    const resourceType = action === "SEEK_WATER" ? "WATER" : "FOOD";
    if (action === "REST") {
      agent.needs.energy = Math.min(100, agent.needs.energy + 18);
      appendEvent(state, "AGENT_RESTED", [agent.id], continent.id, { energy: agent.needs.energy });
      continue;
    }
    const resource = continent.resources.find((candidate) => candidate.type === resourceType)!;
    if (resource.quantity > 0) {
      resource.quantity -= 1;
      if (resourceType === "WATER") agent.needs.thirst = Math.max(0, agent.needs.thirst - 30);
      else agent.needs.hunger = Math.max(0, agent.needs.hunger - 25);
      appendEvent(state, "RESOURCE_GATHERED", [agent.id], continent.id, { resource: resourceType, quantity: 1 });
      appendEvent(state, "RESOURCE_CONSUMED", [agent.id], continent.id, { resource: resourceType, quantity: 1 });
    }
  }
  for (const continent of state.world.continents) {
    for (const resource of continent.resources) resource.quantity += resource.regenerationRate;
  }
  updateSettlements(state);
  createChildren(state);
  updateSociety(state);
  return state;
}

export function getCurrentState(state: SimulationState): Readonly<SimulationState> {
  return state;
}

export function getHistory(state: SimulationState): readonly SimulationEvent[] {
  return state.events;
}

export function applyIntervention(state: SimulationState, intervention: Intervention): SimulationState {
  if (!intervention.reason.trim()) throw new Error("intervention reason is required");
  if (intervention.type === "RESOURCE_QUANTITY") {
    if (!Number.isFinite(intervention.quantity) || intervention.quantity < 0) throw new Error("resource quantity must be non-negative");
    const resource = state.world.continents.flatMap((continent) => continent.resources).find((candidate) => candidate.id === intervention.resourceId);
    if (resource === undefined) throw new Error(`resource not found: ${intervention.resourceId}`);
    const previousQuantity = resource.quantity;
    resource.quantity = intervention.quantity;
    appendEvent(state, "OVERSEER_INTERVENTION", [], resource.continentId, { interventionType: intervention.type, targetId: resource.id, before: previousQuantity, after: resource.quantity, reason: intervention.reason });
    return state;
  }
  if (!Number.isFinite(intervention.health) || intervention.health < 0 || intervention.health > 100) throw new Error("agent health must be between 0 and 100");
  const agent = state.agents.find((candidate) => candidate.id === intervention.agentId);
  if (agent === undefined) throw new Error(`agent not found: ${intervention.agentId}`);
  const previousHealth = agent.health;
  agent.health = intervention.health;
  appendEvent(state, "OVERSEER_INTERVENTION", [agent.id], agent.continentId, { interventionType: intervention.type, targetId: agent.id, before: previousHealth, after: agent.health, reason: intervention.reason });
  return state;
}
