# Autonomous World Roadmap

**Project:** INFINITE CHOICES, INFINITE POSSIBILITIES  
**Document version:** 1.0  
**Date:** 2026-08-24

## Purpose

This document defines the remaining implementation work and the architecture required to turn Aurelia into a persistent autonomous world watched by AI agents. It is an implementation roadmap, not a replacement for the existing design documents.

The central rule is:

> Deterministic simulation code creates authoritative reality. AI agents observe, analyze, plan, and propose through controlled interfaces.

An AI agent must never silently invent history or directly overwrite authoritative state.

## Current System

Implemented foundations:

- Deterministic Aurelia generation from a seed.
- Ten continents and explicit regions.
- Twenty founders.
- Simulation clock and tick progression.
- Needs, food, water, movement, ageing, health, and death.
- Relationships, households, births, settlements, and population aggregates.
- Professions, settlement reserves, barter, and civilization aggregates.
- Immutable event records with source IDs.
- PostgreSQL persistence and restart recovery.
- Snapshots and history-preserving restore.
- Durable worker execution.
- REST API for state, events, entities, controls, interventions, and Watcher projections.
- Initial observatory UI.
- Deterministic Watcher facts, daily logs, and reports.

The current system is an executable foundation, not yet a complete civilization simulator or autonomous multi-agent platform.

## Remaining Tasks by Priority

### Priority 1: Authoritative Intervention and Security

- Add authentication for the Overseer.
- Add server-side roles: `OVERSEER`, `OBSERVER`, `WATCHER`, `SYSTEM_ADMIN`.
- Require authorization on every mutation endpoint.
- Add intervention idempotency keys.
- Add intervention records with user, timestamp, reason, target, before-state, after-state, and result.
- Add an approval mode for high-impact interventions.
- Prevent client-provided state from being accepted as authoritative input.
- Add rate limits and request size limits.

**Acceptance:** Every world-changing operation is authenticated, validated, authorized, idempotent, and auditable.

### Priority 2: Persistent Watcher Service

- Create an asynchronous event consumer.
- Store Watcher observations, daily logs, reports, alerts, and causal links in PostgreSQL.
- Track an event-consumer cursor so events are processed exactly once or safely retried.
- Make Watcher processing failures independent from simulation execution.
- Add evidence validation: every factual claim must reference committed event IDs.
- Add confidence and classification fields: `FACT`, `INFERENCE`, `HYPOTHESIS`, `PREDICTION`.
- Add report versioning and regeneration.

**Acceptance:** A Watcher restart resumes from its cursor without duplicating observations, and every factual report claim is auditable.

### Priority 3: Simulation Correctness and Rule Architecture

- Split the current tick function into explicit systems:
  - environment update
  - needs update
  - candidate action generation
  - action scoring
  - validation
  - state transition
  - event emission
  - post-tick projections
- Introduce generic `Rule`, `Condition`, `Action`, `Effect`, `Decision`, and `Consequence` contracts.
- Replace special-case behavior with registered rules where appropriate.
- Record the rule version and decision context in events.
- Define conflict resolution for simultaneous actions.
- Define behavior for crashes, retries, pauses, cancellation, and replay.
- Add property-based tests for invariants.
- Add deterministic replay tests from snapshots and recorded inputs.

**Acceptance:** The same seed, configuration, simulation version, and decision inputs produce the same state and event sequence.

### Priority 4: Rich Autonomous Society

- Add households as economic units with shared food, water, shelter, and inventory.
- Add explicit occupations, skills, teaching, and learning.
- Add settlement production and consumption cycles.
- Add migration pressure based on scarcity, danger, opportunity, family, and culture.
- Add cross-region and cross-continent routes.
- Add trade networks and durable trade history.
- Add governance, laws, institutions, culture, language, and technology.
- Add environmental hazards and ecological regeneration.
- Add disease, injury, medicine, and public health.
- Add civilization rise, decline, fragmentation, and merging.

**Acceptance:** Settlements and civilizations develop or decline because of recorded conditions and agent behavior, not scripted milestones.

### Priority 5: Overseer Observatory Experience

- Add settlement detail view.
- Add civilization detail view.
- Add household view.
- Add person profile and complete life timeline.
- Add interactive genealogy graph.
- Add event inspector with causes, participants, and consequences.
- Add historical timeline and snapshot comparison.
- Add intervention console with preview and confirmation.
- Add filters for live data, historical data, Watcher inference, and Overseer intervention.
- Add WebSocket updates for events and simulation status.
- Add map layers for population, resources, migration, climate, and conflict.

**Acceptance:** The Overseer can navigate from a civilization trend to a settlement, person, event, cause, and resulting state change.

### Priority 6: Production Reliability and Scale

- Add migration version tracking and rollback policy.
- Add transaction outbox or equivalent event publication guarantee.
- Add worker leases so two workers cannot process the same simulation tick.
- Add checkpoint recovery and dead-letter handling.
- Add structured logs and correlation IDs.
- Add OpenTelemetry traces.
- Add metrics for tick duration, events per tick, worker lag, database latency, and Watcher lag.
- Add backups and restore drills.
- Add event partitioning and archival.
- Add caching for read-heavy queries.
- Add multi-resolution simulation only after profiling.
- Add load, soak, replay, and failure-injection tests.

**Acceptance:** The world survives process, worker, database, and Watcher failures without losing authoritative history.

## What Makes the World Literally Autonomous

An autonomous world needs more than an AI chat interface. It needs a continuous closed loop:

```text
World State
    -> Environment and biological updates
    -> Agent perception
    -> Agent needs and goals
    -> Candidate actions
    -> Decision policy
    -> Rule validation
    -> State transition
    -> Immutable events
    -> Persistence
    -> Watcher projections
    -> New world state
```

The world is autonomous when it can continue this loop without the Overseer being present.

### Required autonomy properties

1. **Persistence:** The world state and event history survive application restarts.
2. **Scheduling:** A worker advances simulations independently of the UI.
3. **Local knowledge:** Agents only perceive information available in their location, relationships, memories, and communication network.
4. **Needs and goals:** Agents have changing pressures and objectives.
5. **Action choice:** Agents choose from actions allowed by the current world state.
6. **Consequences:** Actions mutate state only through deterministic rules.
7. **Uncertainty:** Controlled seeded randomness allows mistakes and variation.
8. **Memory:** Important experiences affect later decisions.
9. **Social transmission:** People teach, imitate, cooperate, compete, and form institutions.
10. **Environmental feedback:** Resources regenerate, become scarce, and respond to climate and harvesting.
11. **Birth and death:** The population changes through biological rules.
12. **No scripted outcome:** Designers define rules and starting conditions, not historical results.
13. **Recoverability:** The same inputs can replay the same history.
14. **Observability:** Every important outcome can be traced to events and causes.

## AI Agent Architecture

Use a layered agent model.

```text
                 +----------------------+
                 | Overseer / User AI   |
                 | asks and controls    |
                 +----------+-----------+
                            |
                 +----------v-----------+
                 | Agent Coordinator    |
                 | schedules proposals  |
                 +----------+-----------+
                            |
       +--------------------+--------------------+
       |                    |                    |
+------v-------+    +-------v------+    +--------v-------+
| Agent Policy |    | Watcher      |    | Specialist AI  |
| proposes     |    | observes     |    | domain tasks   |
+------+-------+    +-------+------+    +--------+-------+
       |                    |                    |
       +--------------------+--------------------+
                            v
                 +----------------------+
                 | Deterministic Core  |
                 | validates and owns  |
                 | authoritative state |
                 +----------------------+
```

### Authoritative simulation agents

These agents represent simulated people. Their decision system should initially be deterministic code using:

- needs
- goals
- personality
- skills
- memories
- local knowledge
- relationships
- available resources
- cultural norms
- risk and expected utility
- seeded uncertainty

An LLM may later propose high-level plans for selected important individuals, but the proposal must pass the same deterministic validation and rule system as every other action.

### Watcher

Watcher is a read-only historical intelligence layer. It should:

- consume immutable events
- build structured observations
- classify claims
- identify trends and anomalies
- construct causal chains
- generate daily, weekly, monthly, and historical reports
- answer questions using evidence references
- disclose uncertainty

Watcher must not create events, change agent state, or become the source of truth.

### Overseer assistant

A future Overseer AI can translate natural-language commands into structured commands:

```text
Natural-language request
    -> intent extraction
    -> authorization check
    -> typed command
    -> validation
    -> intervention preview
    -> explicit confirmation
    -> deterministic state transition
    -> audit event
```

The assistant may explain and prepare an intervention. Only the authorized command handler may apply it.

## Future Specialist AI Agents

More AI agents can be introduced as independent bounded services. Each agent needs an explicit contract:

```text
Agent name
Purpose
Inputs
Allowed tools
Output schema
Authority level
Can mutate state?
Evidence requirements
Failure behavior
Metrics
```

Recommended future agents:

### Environment Agent

- Observes climate, weather, ecology, hazards, and resource regeneration.
- Proposes environmental scenarios.
- Cannot directly rewrite terrain or climate.
- Changes require approved deterministic world rules or an Overseer intervention.

### Population and Demography Agent

- Analyzes births, deaths, age structures, migration, and population pressure.
- Produces forecasts and alerts.
- Read-only initially.

### Economy Agent

- Analyzes production, storage, scarcity, trade, prices, and resource flows.
- Can propose market or production adjustments.
- Cannot mint resources or bypass inventories.

### Culture Agent

- Detects language, norms, rituals, beliefs, and traditions emerging from behavior.
- Proposes structured cultural updates grounded in repeated observed behavior.
- Cannot invent culture without evidence.

### Technology Agent

- Finds possible discoveries from needs, skills, experimentation, and available materials.
- Proposes discoveries that must pass prerequisites and reproducibility checks.
- Technology events remain deterministic and auditable.

### Diplomacy Agent

- Analyzes relations among settlements and civilizations.
- Proposes treaties, trade agreements, alliances, and responses.
- Final decisions remain with simulation rules and authorized actors.

### Conflict Agent

- Detects disputes and models possible escalation paths.
- May propose negotiation or conflict actions.
- Cannot force war outside the rule system.

### Health Agent

- Monitors disease, injury, mortality, nutrition, and public health.
- Produces risk alerts and treatment proposals.
- Cannot silently alter health values.

### Genealogy Agent

- Builds family trees and lineage summaries from parent and relationship events.
- Read-only and evidence-backed.

### History Agent

- Produces long-term historical summaries and turning-point analysis.
- Must cite events and snapshots.
- Should separate facts, inferences, hypotheses, and predictions.

### Scenario Agent

- Runs hypothetical branches from snapshots.
- Never changes the original timeline.
- Produces alternate outcomes with seed, configuration, and branch references.

### Operations Agent

- Monitors worker health, lag, queue depth, database state, and failed events.
- Can retry safe jobs.
- Cannot mutate simulation state except through approved operational commands.

## Agent Authority Model

Use capability-based permissions rather than trusting agent names.

```text
READ_WORLD
READ_EVENTS
READ_LOCAL_KNOWLEDGE
CREATE_PROPOSAL
CREATE_OBSERVATION
CREATE_REPORT
REQUEST_INTERVENTION
APPLY_INTERVENTION
MODIFY_RULES
```

Suggested permissions:

| Agent | Read | Propose | Mutate authoritative state |
|---|---|---|---|
| Simulated person policy | permitted local state | actions | only through validated action rules |
| Watcher | world and events | observations/reports | never |
| Overseer assistant | authorized query scope | intervention command | only after Overseer confirmation |
| Environment Agent | environment/events | environmental scenarios | never initially |
| Economy Agent | economic state/events | trade/market proposals | never initially |
| Operations Agent | infrastructure telemetry | retries | only approved operational commands |

## Safe AI Integration Pattern

Never use this unsafe flow:

```text
LLM -> database update -> new world history
```

Use this flow:

```text
Structured world state
    -> bounded AI context
    -> typed proposal
    -> schema validation
    -> authorization
    -> deterministic rule evaluation
    -> transactional state mutation
    -> immutable event
    -> Watcher observation
```

Every AI output should be:

- schema validated
- size limited
- time limited
- versioned
- logged
- linked to input event IDs or state snapshot IDs
- rejected if it references unavailable facts

## Event and Causal Evidence Model

Every meaningful event should include:

```text
eventId
simulationId
timelineId
simulationTick
simulationTime
eventType
actorIds
targetIds
locationId
causeEventIds
ruleId
ruleVersion
decisionId
payload
simulationVersion
```

A causal explanation should be represented as a graph:

```text
Drought
  -> Crop failure
  -> Food shortage
  -> Migration pressure
  -> Settlement conflict
  -> Treaty
```

The Watcher may summarize this graph, but it must retain the event IDs behind each edge.

## Data and Infrastructure Needed for Full Autonomy

### Authoritative stores

- Current world state.
- Agent state.
- Agent knowledge state.
- Settlement and civilization state.
- Immutable event ledger.
- Snapshot and branch store.
- Configuration and version registry.

### Observation stores

- Watcher event cursor.
- Observations.
- Daily life logs.
- Causal links.
- Reports.
- Alerts.
- AI run metadata.

### Runtime services

```text
Simulation API
Simulation Worker
Scheduler
Event Store
State Store
Event Bus
Watcher Worker
AI Agent Coordinator
Query API
WebSocket Gateway
Snapshot Service
Operations and Metrics
```

Begin with one worker and PostgreSQL. Add Redis, NATS, queues, or geographic partitioning only when profiling demonstrates the need.

## Recommended Implementation Sequence

### Phase A: Make intervention safe

1. Authentication and roles.
2. Typed intervention commands.
3. Authorization middleware.
4. Audit records and idempotency.
5. Intervention preview and confirmation.

### Phase B: Make Watcher durable

1. Event cursor.
2. Persistent observations and daily logs.
3. Retry and dead-letter behavior.
4. Evidence validation.
5. Alert thresholds.
6. Historical causal graph.

### Phase C: Make agent behavior extensible

1. Rule/action/effect interfaces.
2. Agent perception and local knowledge.
3. Decision context records.
4. Deterministic policy registry.
5. Conflict resolution.
6. Replay and invariant testing.

### Phase D: Make society self-sustaining

1. Household economy.
2. Professions and learning.
3. Production and consumption.
4. Migration routes.
5. Trade networks.
6. Governance and culture.
7. Technology and institutions.
8. Ecology and hazards.

### Phase E: Add AI specialists

1. Watcher history agent.
2. Demography analyst.
3. Economy analyst.
4. Environment analyst.
5. Culture and technology analysts.
6. Scenario branch agent.
7. Overseer assistant.
8. Coordinator and operations agents.

### Phase F: Scale and harden

1. Metrics and traces.
2. Worker leases.
3. Queue and event bus.
4. Partitioned event storage.
5. Multi-resolution simulation.
6. Load testing.
7. Failure recovery.
8. Deployment automation.

## Definition of a Truly Autonomous World

The project can be called an autonomous world when all of the following are true:

- The simulation runs for at least 30 in-world days without manual decisions.
- Agents act from state, needs, goals, knowledge, and relationships.
- The environment changes through explicit rules.
- Resources are finite and consequences propagate.
- Births, deaths, movement, households, settlements, and populations evolve without scripts.
- At least one settlement can grow or decline from simulated conditions.
- Events and state survive process restart.
- A Watcher can explain important outcomes with evidence.
- The Overseer can intervene through typed, authorized, permanently audited commands.
- A snapshot can create an alternate timeline without rewriting the original.
- Replaying the same seed and configuration reproduces the same result.
- Additional AI agents can be added through bounded contracts without changing the authoritative core.

## Final Principle

The future should contain many intelligent agents, but only one authoritative reality:

```text
Simulation Core
    owns what happened

AI Agents
    observe, analyze, propose, and explain

Overseer
    authorizes exceptional changes

Event Ledger
    preserves the truth

Watcher
    makes the truth understandable
```

That separation allows Aurelia to become an autonomous living world while preserving reproducibility, auditability, and trust.
