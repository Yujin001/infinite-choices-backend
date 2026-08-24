import type { SimulationEvent } from "./simulation.js";

export type ObservationClassification = "FACT" | "INFERENCE";

export interface WatcherObservation {
  readonly id: string;
  readonly claim: string;
  readonly classification: ObservationClassification;
  readonly confidence: number;
  readonly simulationTime: string;
  readonly sourceEventIds: readonly string[];
}

export interface DailyLogEntry {
  readonly time: string;
  readonly text: string;
  readonly sourceEventIds: readonly string[];
}

export interface DailyLifeLog {
  readonly id: string;
  readonly agentId: string;
  readonly simulationDate: string;
  readonly entries: readonly DailyLogEntry[];
}

export interface WatcherReport {
  readonly id: string;
  readonly simulationDate: string;
  readonly claim: string;
  readonly classification: ObservationClassification;
  readonly sourceEventIds: readonly string[];
}

function describeEvent(event: SimulationEvent): string | undefined {
  const resource = event.payload.resource;
  const quantity = event.payload.quantity;
  switch (event.type) {
    case "WORLD_CREATED": return "The world was created.";
    case "AGENT_RESTED": return "Rested.";
    case "AGENT_MOVED": return `Moved from (${event.payload.fromX}, ${event.payload.fromY}) to (${event.payload.toX}, ${event.payload.toY}).`;
    case "AGENT_MIGRATED": return `Migrated from region ${event.payload.fromRegionId} to ${event.payload.toRegionId}.`;
    case "PERSON_BORN": return `A child was born in generation ${event.payload.generation}.`;
    case "AGENT_DIED": return `Died from ${event.payload.cause}.`;
    case "HOUSEHOLD_CREATED": return "A household was formed.";
    case "SETTLEMENT_STAGE_CHANGED": return `Settlement developed into a ${event.payload.stage}.`;
    case "PROFESSION_CHANGED": return `An agent became a ${event.payload.profession}.`;
    case "TRADE_COMPLETED": return "Two settlements completed a resource trade.";
    case "CIVILIZATION_FORMED": return `A civilization formed with population ${event.payload.population}.`;
    case "OVERSEER_INTERVENTION": return `The Overseer changed ${event.payload.targetId} from ${event.payload.before} to ${event.payload.after}.`;
    case "RESOURCE_GATHERED": return `Gathered ${quantity} unit of ${resource}.`;
    case "RESOURCE_CONSUMED": return `Consumed ${quantity} unit of ${resource}.`;
    default: return undefined;
  }
}

function dayFromSimulationTime(simulationTime: string): string {
  const match = simulationTime.match(/YEAR (\d+) \/ DAY (\d+)/);
  return match === null ? "UNKNOWN" : `YEAR ${match[1]} / DAY ${match[2]}`;
}

export function projectWatcher(events: readonly SimulationEvent[]): { observations: WatcherObservation[]; dailyLogs: DailyLifeLog[] } {
  const observations: WatcherObservation[] = [];
  const logEntries = new Map<string, DailyLogEntry[]>();
  for (const event of events) {
    const description = describeEvent(event);
    if (description === undefined) continue;
    const observation: WatcherObservation = Object.freeze({
      id: `observation-${observations.length + 1}`,
      claim: description,
      classification: "FACT",
      confidence: 1,
      simulationTime: event.simulationTime,
      sourceEventIds: Object.freeze([event.id]),
    });
    observations.push(observation);
    for (const agentId of event.actorIds) {
      const entries = logEntries.get(agentId) ?? [];
      entries.push(Object.freeze({ time: event.simulationTime, text: description, sourceEventIds: Object.freeze([event.id]) }));
      logEntries.set(agentId, entries);
    }
  }
  const dailyLogs = [...logEntries.entries()].map(([agentId, entries]) => Object.freeze({
    id: `daily-log-${agentId}-${dayFromSimulationTime(entries[0]!.time)}`,
    agentId,
    simulationDate: dayFromSimulationTime(entries[0]!.time),
    entries: Object.freeze(entries),
  }));
  return { observations, dailyLogs };
}

export function buildWatcherReports(events: readonly SimulationEvent[]): WatcherReport[] {
  const grouped = new Map<string, SimulationEvent[]>();
  for (const event of events) {
    const day = dayFromSimulationTime(event.simulationTime);
    grouped.set(day, [...(grouped.get(day) ?? []), event]);
  }
  return [...grouped.entries()].map(([simulationDate, dayEvents], index) => Object.freeze({
    id: `report-${index + 1}`,
    simulationDate,
    claim: `${dayEvents.filter((event) => event.type === "POPULATION_CHANGED").length} population changes and ${dayEvents.filter((event) => event.type === "RESOURCE_TRANSFERRED").length} resource transfers were recorded.`,
    classification: "FACT" as const,
    sourceEventIds: Object.freeze(dayEvents.map((event) => event.id)),
  }));
}
