import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { InMemorySimulationRepository } from "./persistence.js";
import { SimulationService } from "./simulation-service.js";
import { buildWatcherReports, projectWatcher } from "./watcher.js";

type ApiService = {
  create: (simulationId: string, seed: string, tickMinutes?: number) => SimulationStateResult;
  getState: (simulationId: string) => SimulationStateResult;
  getEvents: (simulationId: string) => EventsResult;
  step: (simulationId: string) => SimulationStateResult;
  pause: (simulationId: string) => SimulationStateResult;
  resume: (simulationId: string) => SimulationStateResult;
  snapshot: (simulationId: string) => SimulationStateResult;
  restore: (simulationId: string) => SimulationStateResult;
  intervene: (simulationId: string, intervention: InterventionInput) => SimulationStateResult;
};
type SimulationStateResult = ReturnType<SimulationService["getState"]> | Promise<ReturnType<SimulationService["getState"]>>;
type EventsResult = ReturnType<SimulationService["getEvents"]> | Promise<ReturnType<SimulationService["getEvents"]>>;
type InterventionInput = { type: "RESOURCE_QUANTITY"; resourceId: string; quantity: number; reason: string } | { type: "AGENT_HEALTH"; agentId: string; health: number; reason: string };

const jsonHeaders = { "Content-Type": "application/json; charset=utf-8" };

function send(response: ServerResponse, statusCode: number, message: string, data: unknown, pagination?: object): void {
  response.writeHead(statusCode, { ...jsonHeaders, "Access-Control-Allow-Origin": "http://localhost:3000", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" });
  response.end(JSON.stringify(pagination === undefined ? { statusCode, message, data } : { statusCode, message, data, pagination }));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "unexpected error";
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 1_000_000) throw new Error("request body is too large");
    chunks.push(buffer);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Error("request body must be valid JSON");
  }
}

function routeParts(request: IncomingMessage): { path: string[]; query: URLSearchParams } {
  const url = new URL(request.url ?? "/", "http://localhost");
  return { path: url.pathname.split("/").filter(Boolean), query: url.searchParams };
}

function validateCreateBody(body: unknown): { simulationId: string; seed: string; tickMinutes?: number } {
  if (typeof body !== "object" || body === null) throw new Error("request body must be an object");
  const candidate = body as Record<string, unknown>;
  if (typeof candidate.id !== "string" || candidate.id.trim() === "") throw new Error("id is required");
  if (typeof candidate.seed !== "string" || candidate.seed.trim() === "") throw new Error("seed is required");
  if (candidate.tickMinutes !== undefined && (typeof candidate.tickMinutes !== "number" || !Number.isInteger(candidate.tickMinutes) || candidate.tickMinutes <= 0)) {
    throw new Error("tickMinutes must be a positive integer");
  }
  return { simulationId: candidate.id, seed: candidate.seed, ...(candidate.tickMinutes === undefined ? {} : { tickMinutes: candidate.tickMinutes as number }) };
}

function validateIntervention(body: unknown): InterventionInput {
  if (typeof body !== "object" || body === null) throw new Error("intervention body must be an object");
  const candidate = body as Record<string, unknown>;
  if ((candidate.type !== "RESOURCE_QUANTITY" && candidate.type !== "AGENT_HEALTH") || typeof candidate.reason !== "string" || candidate.reason.trim() === "") throw new Error("type and reason are required");
  if (candidate.type === "RESOURCE_QUANTITY" && (typeof candidate.resourceId !== "string" || typeof candidate.quantity !== "number")) throw new Error("resourceId and numeric quantity are required");
  if (candidate.type === "AGENT_HEALTH" && (typeof candidate.agentId !== "string" || typeof candidate.health !== "number")) throw new Error("agentId and numeric health are required");
  return candidate as InterventionInput;
}

export function createHttpServer(service: ApiService = new SimulationService(new InMemorySimulationRepository())): Server {
  return createServer(async (request, response) => {
    try {
      if (request.method === "OPTIONS") {
        response.writeHead(204, { "Access-Control-Allow-Origin": "http://localhost:3000", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" });
        response.end();
        return;
      }
      const { path, query } = routeParts(request);
      if (request.method === "POST" && path.length === 1 && path[0] === "simulations") {
        const body = validateCreateBody(await readJson(request));
        const state = await service.create(body.simulationId, body.seed, body.tickMinutes);
        send(response, 201, "Simulation created", state);
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "state" && request.method === "GET") {
        send(response, 200, "Success", await service.getState(path[1]!));
        return;
      }
      if (path.length === 4 && path[0] === "simulations" && path[2] === "agents" && request.method === "GET") {
        const agent = (await service.getState(path[1]!)).agents.find((candidate) => candidate.id === path[3]);
        if (agent === undefined) throw new Error(`agent not found: ${path[3]}`);
        send(response, 200, "Success", agent);
        return;
      }
      if (path.length === 4 && path[0] === "simulations" && path[2] === "settlements" && request.method === "GET") {
        const settlement = (await service.getState(path[1]!)).settlements.find((candidate) => candidate.id === path[3]);
        if (settlement === undefined) throw new Error(`settlement not found: ${path[3]}`);
        send(response, 200, "Success", settlement);
        return;
      }
      if (path.length === 4 && path[0] === "simulations" && path[2] === "civilizations" && request.method === "GET") {
        const civilization = (await service.getState(path[1]!)).civilizations.find((candidate) => candidate.id === path[3]);
        if (civilization === undefined) throw new Error(`civilization not found: ${path[3]}`);
        send(response, 200, "Success", civilization);
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "step" && request.method === "POST") {
        send(response, 200, "Simulation advanced", await service.step(path[1]!));
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "interventions" && request.method === "POST") {
        send(response, 200, "Intervention recorded", await service.intervene(path[1]!, validateIntervention(await readJson(request))));
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "pause" && request.method === "POST") {
        send(response, 200, "Simulation paused", await service.pause(path[1]!));
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "resume" && request.method === "POST") {
        send(response, 200, "Simulation resumed", await service.resume(path[1]!));
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "snapshots" && request.method === "POST") {
        send(response, 201, "Snapshot created", await service.snapshot(path[1]!));
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "restore" && request.method === "POST") {
        send(response, 200, "Snapshot restored", await service.restore(path[1]!));
        return;
      }
      if (path.length === 3 && path[0] === "simulations" && path[2] === "events" && request.method === "GET") {
        const events = await service.getEvents(path[1]!);
        const offset = Math.max(0, Number.parseInt(query.get("offset") ?? "0", 10) || 0);
        const count = Math.min(100, Math.max(1, Number.parseInt(query.get("count") ?? "20", 10) || 20));
        send(response, 200, "Success", events.slice(offset, offset + count), { offset, count, total: events.length });
        return;
      }
      if (path.length === 4 && path[0] === "simulations" && path[2] === "watcher" && path[3] === "reports" && request.method === "GET") {
        send(response, 200, "Success", buildWatcherReports(await service.getEvents(path[1]!)));
        return;
      }
      if (path.length === 4 && path[0] === "simulations" && path[2] === "watcher" && path[3] === "observations" && request.method === "GET") {
        send(response, 200, "Success", projectWatcher(await service.getEvents(path[1]!)).observations);
        return;
      }
      if (path.length === 4 && path[0] === "simulations" && path[2] === "watcher" && path[3] === "daily-logs" && request.method === "GET") {
        send(response, 200, "Success", projectWatcher(await service.getEvents(path[1]!)).dailyLogs);
        return;
      }
      send(response, 404, "Not found", { error: "route not found" });
    } catch (error) {
      const message = errorMessage(error);
      const statusCode = message.includes("already exists") ? 409 : message.includes("not found") ? 404 : 400;
      send(response, statusCode, message, { error: message });
    }
  });
}
