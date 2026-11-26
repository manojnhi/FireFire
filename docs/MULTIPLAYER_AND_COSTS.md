# Online Multiplayer Architecture, Schemas & Operating Costs

> **Status:** `server/authoritativeMatch.ts` provides a **local development authoritative WebSocket server** (`/ws/match`). Hosted production clusters are documented below for planning and budgeting; no paid cloud services are active by default.

## 1. Authoritative Architecture & API Contract
- **REST Endpoints:**
  - `POST /api/matchmaking/session` -> Issues short-lived (1h) HMAC-SHA256 session token after display-name validation.
  - `GET /api/matchmaking/snapshot` -> Inspects active room state (dev/debug).
  - `POST /api/reports` -> Enqueues player safety/abuse report with audit trail.
- **WebSocket (`/ws/match?token=<hmacToken>`):**
  - Client sends `{ type: "move", x, y, z, yaw }`, `{ type: "shot", targetId, isHeadshot }`, `{ type: "ping", sentAt }`.
  - Server validates speed thresholds (`<= 8.8 m/s * 1.35 + jitter`), weapon cooldowns, magazine count, and range before applying `calculateCombatHit()`.
  - Mobile network resilience: 10Hz state updates, `pong` latency telemetry, automatic reconnect preserving actor state via token ID.

## 2. Planned Production Database Schema (PostgreSQL) & Migrations
```sql
-- Migration 0001_initial_schema.sql
CREATE TABLE players (
  id UUID PRIMARY KEY,
  display_name VARCHAR(18) UNIQUE NOT NULL,
  password_hash TEXT, -- Argon2id only; never plaintext
  mmr INTEGER NOT NULL DEFAULT 1000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE matches (
  id UUID PRIMARY KEY,
  mode VARCHAR(16) NOT NULL,
  region VARCHAR(24) NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ
);

CREATE TABLE match_results (
  match_id UUID REFERENCES matches(id),
  player_id UUID REFERENCES players(id),
  placement INTEGER NOT NULL,
  eliminations INTEGER NOT NULL,
  mmr_delta INTEGER NOT NULL,
  PRIMARY KEY (match_id, player_id)
);

CREATE TABLE safety_reports (
  id UUID PRIMARY KEY,
  reporter_id UUID REFERENCES players(id),
  target_id UUID NOT NULL,
  reason VARCHAR(64) NOT NULL,
  details TEXT,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```
- **Migration & Rollback Policy:** Every schema change ships as paired `up.sql` / `down.sql` migrations tested against staging snapshots prior to production deployment. Never drop columns until N+1 app version stops reading them.

## 3. Environment Separation
- **Development (`local`):** Offline bots + local `/ws/match` dev server + ephemeral HMAC secret + guest test handles.
- **Staging (`test`):** Isolated database + mock billing sandbox + load testing.
- **Production (`prod`):** Separate KMS/Secret Manager keys, strict RBAC, automated daily encrypted DB backups.

## 4. Regional Hosting & Monthly Cost Estimates (Illustrative — Requires Real Traffic Verification)
*Target regions:* `ap-south-1` (Mumbai/Singapore), `eu-central-1` (Frankfurt), `us-east-1` (Virginia), `sa-east-1` (São Paulo).

| Scale Tier | Concurrent Players (CCU) | Infrastructure Footprint | Est. Monthly Cost (USD) |
| --- | --- | --- | --- |
| **Small (Closed Beta)** | 50 – 250 CCU | 2× small game instances, 1× managed Postgres, basic monitoring | **$85 – $180 / mo** |
| **Medium (Regional Launch)** | 2,000 – 5,000 CCU | Autoscaling 8–16 game nodes, Redis matchmaking, multi-AZ Postgres, CDN | **$950 – $2,200 / mo** |
| **Large (Multi-Region)** | 25,000+ CCU | Multi-region Kubernetes matchmaker + dedicated UDP/WS relay nodes + DB replicas | **$8,500 – $18,000+ / mo** |

## 5. Backup, Outage & Service Shutdown Procedures
- **Backups:** Automated daily encrypted PostgreSQL snapshots (`30-day` retention) with monthly restore drills.
- **Account Recovery & Data Deletion:** Soft-delete (`deleted_at`) on user request followed by permanent PII scrub within 30 days.
- **Service Outage:** Clients automatically display maintenance/connection-lost banner and allow switching directly into **Offline Bot Mode**.
- **Shutdown Policy:** Minimum **60-day** in-app and store notice before server decommissioning; offline bot client remains playable locally.
