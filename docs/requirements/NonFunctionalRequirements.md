# Non-Functional Requirements — Detailed Specification

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. Performance Requirements

### NFR-001 — API Response Time

| Attribute | Value |
|---|---|
| **Description** | The API SHALL respond to content browsing requests within 500ms under normal load |
| **Priority** | Must Have |
| **Metric** | p95 response time for GET endpoints returning content data |
| **Target** | ≤ 500ms |
| **Measurement** | API response time measured from request receipt to response sent (server-side), excluding network latency |
| **Conditions** | Normal load defined as ≤ 200 concurrent API requests |
| **Dependencies** | Proper database indexing (see IndexingStrategy.md); content caching |

### NFR-002 — Bot Response Time

| Attribute | Value |
|---|---|
| **Description** | The Telegram bot SHALL respond to user interactions within 3 seconds |
| **Priority** | Must Have |
| **Metric** | Time from user action (button press/message) to bot response visible in Telegram |
| **Target** | ≤ 3 seconds for 95% of interactions |
| **Conditions** | Includes API call time, processing time, and Telegram API delivery time |
| **Rationale** | Users on mobile devices with potentially slow networks need responsive interactions to maintain engagement |

### NFR-003 — Dashboard Load Time

| Attribute | Value |
|---|---|
| **Description** | Admin dashboard pages SHALL load initial content within 2 seconds |
| **Priority** | Should Have |
| **Metric** | Time to interactive (TTI) |
| **Target** | ≤ 2 seconds on 10 Mbps connection |
| **Conditions** | After initial bundle load; subsequent navigation can leverage client caching |

### NFR-004 — Concurrent User Support

| Attribute | Value |
|---|---|
| **Description** | The system SHALL support 500 concurrent Telegram users without degradation |
| **Priority** | Should Have |
| **Metric** | Response time remains within NFR-001 and NFR-002 targets at 500 concurrent users |
| **Validation** | Load testing with simulated Telegram interactions |
| **Growth Plan** | Design for 5x growth without architectural changes |

---

## 2. Scalability Requirements

### NFR-005 — Data Volume

| Attribute | Value |
|---|---|
| **Description** | The database schema SHALL handle 100,000+ content items across all languages |
| **Priority** | Must Have |
| **Rationale** | With 7+ languages and growing categories, content volume will accumulate over time |
| **Validation** | Database query performance tested with seeded data at target volume |
| **Design Implications** | Pagination for all list endpoints; indexed queries; avoid N+1 query patterns |

### NFR-006 — Language Extensibility

| Attribute | Value |
|---|---|
| **Description** | New languages SHALL be addable without code changes |
| **Priority** | Must Have |
| **Implementation** | Languages stored in database configuration table; bot and dashboard read dynamically |
| **Validation** | Adding a test language through the admin dashboard and verifying it appears in the bot |

---

## 3. Availability Requirements

### NFR-007 — Uptime Target

| Attribute | Value |
|---|---|
| **Description** | The API server SHALL target 99.5% uptime |
| **Priority** | Should Have |
| **Allowed Downtime** | ~3.7 hours/month |
| **Design Implications** | Graceful shutdown; database connection pooling; process manager (PM2 or similar) |

### NFR-008 — Bot Resilience

| Attribute | Value |
|---|---|
| **Description** | The Telegram bot SHALL recover automatically from transient API failures |
| **Priority** | Must Have |
| **Behavior** | Retry failed API calls up to 3 times with exponential backoff (1s, 2s, 4s) |
| **Fallback** | Display friendly error message to user after retries are exhausted |
| **Rationale** | Users should not see raw errors; transient failures should not break the conversation flow |

---

## 4. Usability Requirements

### NFR-009 — Navigation Depth

| Attribute | Value |
|---|---|
| **Description** | Content SHALL be reachable within 3 taps from the main menu |
| **Priority** | Must Have |
| **Navigation Path** | Main Menu → Category → Subcategory → Content (3 taps) |
| **Rationale** | Users with limited digital literacy need simple, shallow navigation |

### NFR-010 — Dashboard Minimum Screen Size

| Attribute | Value |
|---|---|
| **Description** | Admin dashboard SHALL be fully functional on 1024px+ screens |
| **Priority** | Must Have |
| **Rationale** | Staff may use laptops or tablets; mobile dashboard is not required for MVP |

### NFR-011 — Message Clarity

| Attribute | Value |
|---|---|
| **Description** | Bot messages SHALL use clear, simple language appropriate for users with basic digital literacy |
| **Priority** | Must Have |
| **Validation** | Messages reviewed by non-technical stakeholders who represent the target user base |
| **Guidelines** | Avoid jargon; use short sentences; leverage emojis for visual cues |

---

## 5. Maintainability Requirements

### NFR-012 — Coding Standards

| Attribute | Value |
|---|---|
| **Description** | Codebase SHALL follow documented coding standards with consistent formatting |
| **Priority** | Must Have |
| **Tools** | ESLint with project-specific configuration; Prettier for formatting |
| **Reference** | [CodingStandards.md](../development/CodingStandards.md) |

### NFR-013 — Structured Logging

| Attribute | Value |
|---|---|
| **Description** | All server-side components SHALL use structured JSON logging |
| **Priority** | Must Have |
| **Library** | Pino (recommended) |
| **Format** | JSON with fields: timestamp, level, message, context (requestId, userId, etc.) |
| **Levels** | fatal, error, warn, info, debug, trace |
| **Production** | JSON output; info level minimum |
| **Development** | Pretty-printed output; debug level |

### NFR-014 — Test Coverage

| Attribute | Value |
|---|---|
| **Description** | Business logic (services layer) SHALL have ≥ 60% test coverage |
| **Priority** | Should Have |
| **Scope** | Service modules, utility functions, middleware |
| **Exclusions** | Database migrations, configuration files, third-party integrations |
| **Tool** | Vitest (recommended) with built-in coverage (v8 or istanbul) |

---

## 6. Internationalization Requirements

### NFR-015 — UTF-8 Encoding

| Attribute | Value |
|---|---|
| **Description** | All text storage and transport SHALL use UTF-8 |
| **Priority** | Must Have |
| **Scope** | Database columns, API request/response bodies, bot messages |
| **Database** | PostgreSQL database and columns configured with UTF-8 encoding |

### NFR-016 — Bidirectional Text Support

| Attribute | Value |
|---|---|
| **Description** | The system SHALL render both LTR and RTL content correctly |
| **Priority** | Could Have |
| **Rationale** | Current target languages are LTR, but future languages may be RTL |
| **Implementation** | Unicode bidirectional markers; CSS `dir` attributes in the dashboard |

### NFR-017 — ISO 639 Language Codes

| Attribute | Value |
|---|---|
| **Description** | All language identifiers SHALL use verified ISO 639 codes |
| **Priority** | Must Have |
| **Reference** | See language code table in [README.md](../README.md) Section 6 |
| **Rationale** | Standardized codes ensure consistency and interoperability |

---

## 7. Compatibility Requirements

### NFR-018 — Node.js Version

| Attribute | Value |
|---|---|
| **Description** | The backend SHALL run on Node.js 18 LTS or later |
| **Priority** | Must Have |
| **Rationale** | Node.js 18 provides stable ESM support, fetch API, and LTS security updates |

### NFR-019 — PostgreSQL Version

| Attribute | Value |
|---|---|
| **Description** | The database SHALL run on PostgreSQL 15 or later |
| **Priority** | Must Have |
| **Rationale** | PostgreSQL 15+ provides improved performance, JSON path operations, and security features |

### NFR-020 — Browser Support (Dashboard)

| Attribute | Value |
|---|---|
| **Description** | The admin dashboard SHALL support the latest two versions of Chrome, Firefox, and Edge |
| **Priority** | Must Have |
| **Rationale** | Admin staff will use modern browsers; no need to support legacy browsers |
