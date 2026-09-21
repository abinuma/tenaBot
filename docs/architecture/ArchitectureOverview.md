# Architecture Overview

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. Architectural Style

TenaLink uses a **Modular Monolith** architecture for the backend, with a clear separation of concerns between the Telegram bot client, the React admin dashboard, and the central API server.

### Why Modular Monolith?

| Consideration | Decision |
|---|---|
| Team size | Small team; microservices add unnecessary operational overhead |
| Deployment complexity | Single deployment unit is simpler to manage for MVP |
| Data consistency | Shared database avoids distributed transaction complexity |
| Future evolution | Module boundaries can be extracted to services if needed |
| Development speed | Faster iteration without inter-service communication overhead |

### Module Boundaries

The monolith is organized into **domain modules**, each encapsulating its own routes, controllers, services, and repository layer:

```
┌─────────────────────────────────────────────────┐
│                 Backend API Server               │
│                                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────────────┐ │
│  │   Auth   │ │ Content  │ │  User / Profile  │ │
│  │  Module  │ │  Module  │ │     Module       │ │
│  └──────────┘ └──────────┘ └──────────────────┘ │
│  ┌──────────┐ ┌──────────┐ ┌──────────────────┐ │
│  │ Question │ │  Admin   │ │   Notification   │ │
│  │  Module  │ │  Module  │ │     Module       │ │
│  └──────────┘ └──────────┘ └──────────────────┘ │
│  ┌──────────┐ ┌──────────┐ ┌──────────────────┐ │
│  │  Audit   │ │ Language │ │    Category      │ │
│  │  Module  │ │  Module  │ │     Module       │ │
│  └──────────┘ └──────────┘ └──────────────────┘ │
│                                                  │
│  ─────── Shared Layer ───────────────────────── │
│  │ Middleware │ Validation │ Error Handling │    │
│  │ Logger     │ Config     │ Database (Prisma)│  │
│  ────────────────────────────────────────────── │
└─────────────────────────────────────────────────┘
```

---

## 2. High-Level Architecture

```
┌──────────────────┐     ┌──────────────────┐
│                  │     │                  │
│   Telegram Bot   │     │  React Admin     │
│   (Telegraf)     │     │  Dashboard       │
│                  │     │  (Tailwind CSS)  │
│   Client Layer   │     │  Client Layer    │
│                  │     │                  │
└────────┬─────────┘     └────────┬─────────┘
         │                        │
         │   HTTPS / REST API     │
         │                        │
         ▼                        ▼
┌─────────────────────────────────────────────┐
│                                             │
│          Node.js + Express.js API           │
│          (Central Business Layer)           │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │          Middleware Layer            │   │
│  │  Auth │ Validation │ Rate Limit     │   │
│  │  CORS │ Logging    │ Error Handler  │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │          Controller Layer           │   │
│  │  HTTP request/response handling     │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │          Service Layer              │   │
│  │  Business logic & orchestration     │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │       Repository / Data Layer       │   │
│  │  Prisma client queries             │   │
│  └─────────────────────────────────────┘   │
│                                             │
└─────────────────┬───────────────────────────┘
                  │
                  │  Prisma ORM
                  │
                  ▼
         ┌────────────────┐
         │                │
         │   PostgreSQL   │
         │   Database     │
         │                │
         └────────────────┘
```

---

## 3. Architectural Principles

### 3.1 API-First Design

The backend API is the **sole gateway** to business logic and data. Neither the Telegram bot nor the admin dashboard access PostgreSQL directly.

**Implications:**
- All data access passes through validated, authorized API endpoints
- New client channels (WhatsApp, USSD, mobile app) can be added without modifying the backend
- Security policies are enforced centrally

### 3.2 Layered Architecture

Each request flows through distinct layers:

| Layer | Responsibility | May Call |
|---|---|---|
| **Route** | URL mapping, HTTP method binding | Controller |
| **Middleware** | Authentication, authorization, validation, logging | Next middleware or Controller |
| **Controller** | Parse request, call service, format response | Service |
| **Service** | Business logic, orchestration, data transformation | Repository, other Services |
| **Repository** | Data access queries via Prisma | Prisma Client (Database) |

**Rules:**
- Controllers do NOT contain business logic
- Services do NOT access `req`/`res` objects
- Repositories do NOT contain business rules
- Each layer communicates only with the layer directly below it (except middleware)

### 3.3 Separation of Transport from Logic

Telegram bot handlers and HTTP route handlers are **thin transport layers**. They:

1. Extract relevant data from the incoming message/request
2. Call the appropriate service function
3. Format and return the response

Business rules live exclusively in the **service layer**.

### 3.4 Dependency Direction

```
Routes → Controllers → Services → Repositories → Prisma → PostgreSQL
                           ↓
                    External APIs (Telegram)
```

Dependencies flow inward. Outer layers know about inner layers, not the reverse.

### 3.5 Configuration-Driven Behavior

System behavior that may change (disclaimer text, active languages, content categories) is stored in the database or environment configuration, not hardcoded.

---

## 4. Component Responsibilities

### 4.1 Telegram Bot (Client)

| Responsibility | Description |
|---|---|
| User interaction | Manage conversation state, display menus, collect input |
| API communication | Call backend API for all data operations |
| Message formatting | Format API responses for Telegram display |
| Error handling | Display user-friendly error messages for API failures |
| Session context | Track current navigation state (category, language) |

**Not responsible for:** Business logic, data validation beyond basic input, direct database access

### 4.2 Admin Dashboard (Client)

| Responsibility | Description |
|---|---|
| Staff interface | Provide UI for content management, user question response, admin tasks |
| API communication | Call backend API with JWT authentication for all operations |
| Client-side routing | Handle dashboard navigation without page reloads |
| Form validation | Client-side validation for user experience (duplicated server-side) |

**Not responsible for:** Business logic enforcement, authorization decisions (enforced server-side)

### 4.3 Backend API (Server)

| Responsibility | Description |
|---|---|
| Authentication | Issue and validate JWT tokens; manage sessions |
| Authorization | Enforce RBAC on every request |
| Business logic | Content lifecycle, question workflow, user management |
| Data validation | Validate and sanitize all input using Zod schemas |
| Data access | Query PostgreSQL through Prisma ORM |
| Audit logging | Record administrative actions |
| Notification dispatch | Send Telegram messages for question responses |
| Error handling | Consistent error responses; never leak internal details |

### 4.4 PostgreSQL Database

| Responsibility | Description |
|---|---|
| Data persistence | Store users, content, translations, questions, audit logs |
| Referential integrity | Enforce foreign key constraints |
| Data consistency | ACID transactions for multi-table operations |
| Query performance | Indexes for common access patterns |

---

## 5. Cross-Cutting Concerns

### 5.1 Authentication & Authorization

- Admin dashboard uses JWT-based authentication
- Telegram bot authenticates via bot token + user chat ID mapping
- RBAC enforced at middleware level for all admin API endpoints
- See [AuthenticationAndAuthorization.md](../api/AuthenticationAndAuthorization.md)

### 5.2 Logging

- Structured JSON logging via Pino
- Request correlation IDs for tracing
- Separate log levels for development and production
- See [MonitoringAndLogging.md](../operations/MonitoringAndLogging.md)

### 5.3 Error Handling

- Centralized error handler middleware
- Standard error response format
- Error categorization: validation, authentication, authorization, not found, server
- See [ErrorHandling.md](../api/ErrorHandling.md)

### 5.4 Validation

- Input validation using Zod schemas
- Validation applied in middleware before controller execution
- Consistent validation error response format

### 5.5 Health Content Safety

- Content lifecycle prevents unreviewed content from reaching users
- Disclaimers enforced at API and bot levels
- See [HealthSafety.md](../security/HealthSafety.md)

---

## 6. Technology Stack Summary

| Component | Technology | Version Constraint | Rationale |
|---|---|---|---|
| Runtime | Node.js | ≥ 18 LTS | ES module support, native fetch, LTS security |
| API Framework | Express.js | ≥ 4.x | Mature, widely supported, simple |
| Bot Framework | Telegraf | ≥ 4.x | Modern, Promise-based, middleware architecture |
| Database | PostgreSQL | ≥ 15 | Robust relational DB, JSON support, full-text search |
| ORM | Prisma | ≥ 5.x | Type-safe queries, migrations, schema management |
| Dashboard | React | ≥ 18.x | Component-based UI, large ecosystem |
| CSS Framework | Tailwind CSS | ≥ 3.x | Utility-first, rapid development |
| Validation | Zod | ≥ 3.x | Schema-first, lightweight, JS-native |
| Logging | Pino | ≥ 8.x | Fastest Node.js logger, structured JSON |
| Testing | Vitest | ≥ 1.x | ESM-native, fast, Jest-compatible API |
| Auth Tokens | jsonwebtoken | — | Standard JWT implementation |
| Password Hashing | bcryptjs | — | Pure JS bcrypt implementation |

---

## 7. References

- [System Context Diagram](./SystemContext.md)
- [Component Architecture](./ComponentArchitecture.md)
- [Backend Architecture Detail](./BackendArchitecture.md)
- [Architecture Decision Records](./ArchitectureDecisionRecords.md)
- [Security Boundaries](./SecurityBoundaries.md)
- [Deployment Architecture](./DeploymentArchitecture.md)
