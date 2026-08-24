# Simulation Core

This is the first executable vertical slice for **INFINITE CHOICES, INFINITE POSSIBILITIES**.

It currently provides:

- deterministic Aurelia generation from a seed
- exactly ten continents and twenty founders
- configurable simulation ticks (10 minutes by default)
- needs-driven rest, food, and water actions
- finite resources with regeneration
- append-only, frozen event records
- current state and history access
- deterministic replay coverage

## Run locally

Node.js 20+ is recommended.

```text
npm install
npm test
npm run build
```

The core is intentionally framework-free. NestJS, PostgreSQL, worker scheduling, Watcher projections, and the frontend should be added as adapters in subsequent backlog tickets after this slice is running in the target environment.

## PostgreSQL setup

Install Docker Desktop, then from `infrastructure` run:

```text
docker compose up -d postgres
```

Copy `.env.example` to `.env`, export `DATABASE_URL`, run the SQL migrations in filename order, and use the durable PostgreSQL-backed API. Your native PostgreSQL service is configured for `postgres/postgres` on port `5432`. The optional Docker Compose database remains on host port `5433` because port `5432` is already occupied. When `DATABASE_URL` is absent, the server falls back to its in-memory adapter for local tests.

From the backend directory, with the environment variable set, migrations can be applied with:

```text
cd "C:\Simulation\Backend - System"
npm run migrate
```

## Terminal life story stream

With the API running, start the human-readable event stream from the backend directory:

```text
$env:SIMULATION_API="http://localhost:3001"
npm run watch
```

The Watcher resumes the `observatory` simulation and prints only committed events. Each line includes simulation time, actors, the observed action or consequence, location, and source event ID. Press `Ctrl+C` to stop the terminal stream; stopping the stream does not stop the simulation worker.

If the database has not been created yet, run this first:

```text
npm run ensure:database
```
