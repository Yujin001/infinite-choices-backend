# Initial API Contract

The current implementation uses a framework-free Node HTTP adapter so the domain can be exercised before a service framework is selected. Production endpoints must enforce authentication and authorization server-side.

## Create Simulation

```http
POST /simulations
Content-Type: application/json
```

Request:

```json
{"id":"sim-001","seed":"AURELIA-001","tickMinutes":10}
```

Returns `201` with `{ "statusCode": 201, "message": "Simulation created", "data": <state> }`.

## Read Current State

```http
GET /simulations/:id/state
```

Returns `200`, or `404` when the simulation does not exist.

## Advance One Tick

```http
POST /simulations/:id/step
```

Returns `200` with the committed state, `404` for an unknown simulation, or `409` when an optimistic concurrency conflict occurs.

## Read Events

```http
GET /simulations/:id/events?offset=0&count=20
```

Returns `200` with immutable event records and `{ "offset", "count", "total" }` pagination. `count` is capped at 100.

## Snapshot and Restore

```http
POST /simulations/:id/snapshots
POST /simulations/:id/restore
```

The first endpoint stores the current state and returns `201`. Restore returns `200` with the saved current state while retaining the immutable event ledger. Both operations return `404` for an unknown simulation and `409` for a concurrency conflict.

## Simulation Controls

```http
POST /simulations/:id/pause
POST /simulations/:id/resume
```

Pause returns `200` and prevents worker/manual step execution. Resume returns `200` and sets the simulation to `RUNNING`. Cancelled simulations cannot be resumed.

## Watcher Reports

```http
GET /simulations/:id/watcher/reports
```

Returns `200` with daily, evidence-backed reports derived from the immutable event ledger.

```http
GET /simulations/:id/watcher/observations
GET /simulations/:id/watcher/daily-logs
```

These read projections are generated only from recorded events. Production workers should persist them into the `watcher_observations` and `watcher_daily_logs` tables.

## Entity Details

```http
GET /simulations/:id/agents/:agentId
GET /simulations/:id/settlements/:settlementId
GET /simulations/:id/civilizations/:civilizationId
```

Returns `200` with the authoritative entity state, or `404` when the simulation or entity does not exist.

## Overseer Intervention

```http
POST /simulations/:id/interventions
Content-Type: application/json
```

Request examples:

```json
{"type":"AGENT_HEALTH","agentId":"agent-1-male","health":75,"reason":"Medical intervention"}
{"type":"RESOURCE_QUANTITY","resourceId":"continent-1-food","quantity":500,"reason":"Controlled replenishment"}
```

Returns `200` with the updated state and an `OVERSEER_INTERVENTION` event containing target, before, after, and reason. Invalid ranges or unknown targets return `400`/`404`.

## Errors

Errors use `{ "statusCode", "message", "data": { "error" } }`. Invalid JSON or input returns `400`; duplicate simulation IDs return `409`; missing simulations return `404`. Authentication (`401`), authorization (`403`), and unexpected server (`500`) handling belong to the deployment gateway and are not bypassed by the domain service.
