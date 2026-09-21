# Architecture Decision Records (ADRs)

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## ADR Format

Each ADR follows the format: **Context → Decision → Consequences**.

---

## ADR-001: Modular Monolith over Microservices

**Status:** Accepted

**Context:**  
The platform has multiple domains (users, content, questions, auth, audit). Microservices would provide stronger domain isolation but add deployment complexity, inter-service communication overhead, and operational burden (service discovery, distributed tracing, eventual consistency).

**Decision:**  
Use a modular monolith architecture with clearly defined module boundaries within a single deployable unit.

**Consequences:**
- ✅ Simpler deployment and operations for a small team
- ✅ Shared database with strong consistency (ACID transactions)
- ✅ Faster development iteration
- ✅ Module boundaries can be extracted to services later if needed
- ⚠️ Requires discipline to maintain module boundaries
- ⚠️ All modules scale together (no independent scaling)

---

## ADR-002: PostgreSQL over MongoDB

**Status:** Accepted

**Context:**  
The existing prototype uses MongoDB (Mongoose). The platform requires structured data with complex relationships (content → translations → categories → reviews), role-based access control, audit logging with referential integrity, and multi-table transactional consistency.

**Decision:**  
Migrate from MongoDB to PostgreSQL accessed through Prisma ORM.

**Consequences:**
- ✅ Strong relational data model with foreign keys and constraints
- ✅ ACID transactions for multi-table operations (e.g., content + audit in one transaction)
- ✅ Excellent support for UTF-8 and multilingual text
- ✅ Prisma provides migration management and type-safe queries
- ⚠️ Requires migration of existing data model
- ⚠️ Existing Mongoose code must be replaced

---

## ADR-003: Telegraf over node-telegram-bot-api

**Status:** Accepted

**Context:**  
The project has two bot libraries installed: Telegraf (v4.16.3) and node-telegram-bot-api (v1.1.2). The main `index.js` uses Telegraf; the legacy `src/bot.js` uses node-telegram-bot-api.

**Decision:**  
Standardize on Telegraf. Remove node-telegram-bot-api dependency.

**Consequences:**
- ✅ Telegraf provides middleware architecture (similar to Express)
- ✅ Better support for scenes, sessions, and complex conversation flows
- ✅ Promise-based API with async/await support
- ✅ Active maintenance and community
- ⚠️ Legacy `src/bot.js` code must be migrated or deprecated

---

## ADR-004: JavaScript (ES Modules) over TypeScript

**Status:** Accepted

**Context:**  
The project uses JavaScript with ES module syntax (`"type": "module"` in package.json). TypeScript would add type safety but also adds compilation, configuration complexity, and a learning curve.

**Decision:**  
Continue with JavaScript using ES modules as specified by the project owner. Use JSDoc comments for documentation and Zod schemas for runtime validation.

**Consequences:**
- ✅ No compilation step; simpler toolchain
- ✅ Lower barrier to entry for team members
- ✅ Direct ES module support in Node.js 18+
- ⚠️ No static type checking (mitigated by Zod runtime validation and ESLint)
- ⚠️ IDE support for autocomplete is less robust than TypeScript

---

## ADR-005: Prisma ORM over Raw SQL or Knex

**Status:** Accepted

**Context:**  
The project needs database access that is safe, maintainable, and supports migrations.

**Decision:**  
Use Prisma as the ORM for PostgreSQL access.

**Consequences:**
- ✅ Schema-first design with `schema.prisma` as single source of truth
- ✅ Automatic migration generation and management
- ✅ Type-safe queries even in JavaScript (through Prisma client generation)
- ✅ Built-in relation handling
- ⚠️ Some complex queries may require `prisma.$queryRaw()`
- ⚠️ Adds Prisma engine binary to deployment

---

## ADR-006: Zod for Validation over Joi or express-validator

**Status:** Accepted

**Context:**  
API input validation is critical for security and data integrity. Options include Joi (mature, larger), express-validator (Express-specific), and Zod (modern, lightweight).

**Decision:**  
Use Zod for input validation.

**Consequences:**
- ✅ Schema-first validation with composable schemas
- ✅ Excellent error messages with path-specific details
- ✅ Small bundle size; no dependencies
- ✅ Works on both server and client (dashboard can reuse schemas)
- ✅ Pairs well with JavaScript (designed for TS but works in JS)
- ⚠️ Newer library with a smaller community than Joi

---

## ADR-007: Pino for Logging over Winston

**Status:** Accepted

**Context:**  
The application needs structured logging for production observability and debugging. Winston is widely used; Pino is faster with lower overhead.

**Decision:**  
Use Pino for structured JSON logging.

**Consequences:**
- ✅ 5-10x faster than Winston in benchmarks
- ✅ Structured JSON output by default
- ✅ Child loggers for contextual logging per module
- ✅ pino-pretty for human-readable development output
- ✅ pino-http for Express request logging
- ⚠️ Fewer built-in transports than Winston (mitigated by piping to external tools)

---

## ADR-008: Vitest for Testing over Jest

**Status:** Accepted

**Context:**  
The project uses ES modules. Jest has historically had complex ESM support requiring experimental flags or Babel transforms. Vitest is ESM-native with a Jest-compatible API.

**Decision:**  
Use Vitest for unit and integration testing.

**Consequences:**
- ✅ Native ES module support (no transforms needed)
- ✅ Jest-compatible API (familiar `describe`, `it`, `expect`)
- ✅ Built-in code coverage reporting
- ✅ Fast execution with intelligent test re-running
- ⚠️ Smaller ecosystem of plugins compared to Jest

---

## ADR-009: JWT-Based Authentication for Admin Dashboard

**Status:** Accepted

**Context:**  
The admin dashboard is a React SPA that needs to authenticate with the backend API. Session-based auth requires state on the server; JWT-based auth is stateless.

**Decision:**  
Use JWT access tokens (short-lived, 15 min) with refresh tokens (7 days, stored server-side).

**Consequences:**
- ✅ Stateless API authentication (no server-side session store)
- ✅ Access token can carry role claims for quick authorization checks
- ✅ Refresh tokens are revocable (stored in database)
- ⚠️ Token rotation and refresh logic must be implemented in the dashboard
- ⚠️ If JWT secret is compromised, all tokens are invalidated

---

## ADR-010: API-First Architecture with Bot and Dashboard as Clients

**Status:** Accepted

**Context:**  
The Telegram bot and admin dashboard both need access to the same data and business logic. Direct database access from clients would duplicate business logic and create security risks.

**Decision:**  
The backend API is the single gateway to all business logic and data. The Telegram bot and dashboard communicate exclusively through REST API endpoints.

**Consequences:**
- ✅ Business logic is centralized and consistent
- ✅ Security policies are enforced in one place
- ✅ New client channels can be added without duplicating logic
- ✅ API can be versioned independently
- ⚠️ Additional latency for bot (HTTP call to API vs. direct DB)
- ⚠️ API must handle two authentication strategies (bot key + JWT)

---

## ADR-011: Separate Process for Bot and API

**Status:** Accepted

**Context:**  
The Telegram bot (long polling or webhook) and the Express API server could run in the same process or separate processes.

**Decision:**  
Run the bot and API as separate Node.js processes.

**Consequences:**
- ✅ Bot restarts don't affect API availability
- ✅ Independent resource allocation and monitoring
- ✅ Clearer separation of concerns
- ✅ Easier to containerize separately
- ⚠️ Requires managing two processes (PM2 or Docker Compose)
- ⚠️ Inter-process communication is over HTTP (additional overhead vs. in-process calls)

---

## ADR-012: Content Lifecycle with Mandatory Review

**Status:** Accepted

**Context:**  
Health information must be accurate. Publishing unreviewed health content poses safety and liability risks.

**Decision:**  
Implement a mandatory review workflow: Draft → Under Review → Approved → Published. Content cannot be published without reviewer approval.

**Consequences:**
- ✅ No unverified health content reaches end users
- ✅ Clear accountability (reviewer is recorded in audit log)
- ✅ Content managers and reviewers have distinct roles
- ⚠️ Content publication is slower (requires reviewer availability)
- ⚠️ Requires at least one active Health Content Reviewer

---

## ADR-013: Language Codes — Use ISO 639 Standard

**Status:** Accepted

**Context:**  
The current bot uses non-standard codes for some languages (`kam` for Kambaata, `wol` for Wolaita). These don't match ISO 639-3 standard codes.

**Decision:**  
Use ISO 639-1 codes where they exist (en, am, om, ti) and ISO 639-3 codes for languages without ISO 639-1 codes (sid, ktb, wal).

**Consequences:**
- ✅ Interoperability with internationalization standards
- ✅ Unambiguous language identification
- ⚠️ Requires updating the existing bot code to use `ktb` instead of `kam` and `wal` instead of `wol`

---

## ADR-014: Monorepo with Packages Structure

**Status:** Proposed

**Context:**  
The project has three distinct deployable units (API, bot, dashboard). They could be in separate repositories or in a monorepo.

**Decision:**  
Use a monorepo with a `packages/` directory containing `api/`, `bot/`, and `dashboard/` as separate npm packages.

**Consequences:**
- ✅ Single repository for all project code
- ✅ Shared tooling, linting, and CI/CD configuration
- ✅ Easier cross-package refactoring
- ✅ Single PR for changes that span API + bot
- ⚠️ Larger repository size
- ⚠️ Build scripts need to handle per-package builds
