# TenaLink — Multilingual Health Information & Assistance Platform

## Documentation Hub

> **Version:** 0.1.0-draft  
> **Last Updated:** 2026-09-21  
> **Status:** Planning & Architecture Phase

---

## 1. Project Overview

### 1.1 Problem Statement

Millions of people in Ethiopia lack access to reliable, culturally appropriate health information in their own language. Existing health education resources are predominantly available in English or Amharic, leaving speakers of Afaan Oromo, Sidama, Tigrinya, Kambaata, Wolaita, and other languages underserved. Misinformation about reproductive health, family planning, maternal care, and menstrual health is widespread, especially in regions with limited healthcare infrastructure.

### 1.2 Solution

**TenaLink** is a multilingual health information and assistance platform delivered primarily through a Telegram bot interface. It provides curated, reviewed health content in multiple Ethiopian languages, allows users to submit questions and assistance requests, and gives authorized staff the tools to manage content and respond to users through a dedicated React web dashboard.

### 1.3 Platform Components

| Component | Role | Technology |
|---|---|---|
| **Telegram Bot** | Primary user interface for browsing health content, submitting questions, requesting assistance | Telegraf (Node.js) |
| **Backend API** | Central business logic, security, data access, and coordination layer | Node.js + Express.js |
| **Admin Dashboard** | Web interface for staff to manage content, respond to users, administer the platform | React + Tailwind CSS |
| **Database** | Persistent storage for users, content, interactions, audit logs | PostgreSQL via Prisma ORM |

### 1.4 Target Users

| User Type | Description |
|---|---|
| **End Users** | Ethiopian residents accessing health information through Telegram, potentially with limited digital literacy |
| **Super Administrators** | Platform owners managing system configuration, user roles, and all platform capabilities |
| **Content Managers** | Staff who create, edit, and organize multilingual health content |
| **Translators** | Staff who produce translations of health content into supported languages |
| **Health Content Reviewers** | Qualified reviewers who verify health content accuracy before publication |
| **Support Agents** | Staff who respond to user questions and assistance requests |
| **Analysts** | Read-only staff who access reports and platform usage data |

### 1.5 MVP Scope

The Minimum Viable Product includes:

- Telegram bot onboarding with language selection
- User profile collection (gender, relationship context) where ethically justified
- Browsable health content in English and Amharic organized by category
- Category structure: Menstrual Cycle, Family Planning, Maternal Health, Reproductive Health, Products
- User question submission (text)
- Staff question review and response through the admin dashboard
- Basic role-based access control (Super Admin, Content Manager)
- Content lifecycle: create, edit, review, publish, unpublish
- Audit logging for administrative actions
- PostgreSQL database with Prisma ORM

### 1.6 Features Excluded from MVP

- Voice message submission and processing
- Image and document uploads from users
- Afaan Oromo, Sidama, Tigrinya, Kambaata, and Wolaita content (infrastructure ready, content pending)
- AI-assisted content translation
- Advanced analytics dashboards
- Docker/container deployment
- CI/CD pipelines
- Push notification system for Telegram
- Public-facing website

### 1.7 Future Expansion Possibilities

- Additional languages approved after community consultation
- WhatsApp, USSD, or SMS channels using the same backend API
- Offline-capable Progressive Web App for health workers
- Community health worker tools
- Integration with Ethiopian health information systems
- Media-rich content (audio, video hosted content)
- Analytics and reporting for health ministry stakeholders

---

## 2. Current Project State

### 2.1 Findings from Project Inspection

The project repository (`abinuma/tenaBot`) is in an **early prototype stage**. The following was observed:

| Aspect | Status |
|---|---|
| **Git repository** | Initialized, on `master` branch, 1 unpushed commit |
| **Package manager** | npm with `package.json` present, uses ES modules (`"type": "module"`) |
| **Runtime** | Node.js |
| **Bot framework** | Telegraf v4.16.3 (primary), plus legacy `node-telegram-bot-api` v1.1.2 |
| **Database** | MongoDB (Mongoose) configured but `.env` references both MongoDB and a Telegram token. Prisma Client v7.10.0 is installed but no schema file was found |
| **Entry point** | `index.js` — uses Telegraf with inline keyboard navigation |
| **Legacy bot** | `src/bot.js` — uses `node-telegram-bot-api` with CommonJS `require()`, an older implementation |
| **Health content** | `src/data/healthInfo.js` — hardcoded content in English and Amharic (310 lines) |
| **Interaction model** | `src/models/Interaction.js` — Mongoose schema logging chatId, gender, relationship, topic |
| **Database config** | `src/config/db.js` — MongoDB connection via Mongoose |
| **Assets** | `src/assets/tena.jpg` — bot welcome image |
| **Documentation** | `docs/` directory exists but is empty |
| **Testing** | No tests configured |
| **Environment** | `.env` contains bot token and MongoDB URI (token will need rotation — it was exposed) |

### 2.2 Key Observations

1. **Dual bot implementations**: `index.js` (Telegraf, ES modules) and `src/bot.js` (node-telegram-bot-api, CommonJS) coexist. The planned architecture uses Telegraf.
2. **MongoDB → PostgreSQL migration needed**: Current code uses Mongoose/MongoDB. The target stack is PostgreSQL with Prisma ORM.
3. **No backend API exists yet**: The bot currently accesses the database directly. The planned architecture requires all clients to communicate through a central Express.js API.
4. **Health content is hardcoded**: Content is embedded in a JavaScript file. The planned architecture stores content in PostgreSQL with full CMS capabilities.
5. **No admin dashboard**: Does not exist yet.
6. **Language support**: The bot defines 7 language options but only English and Amharic have content.
7. **Security concern**: The `.env` file contains a bot token that appears in source. It should be rotated before any public deployment.

### 2.3 Assumptions

1. The project will be restructured into a modular monolith with clear separation between API, bot, and dashboard.
2. The existing Telegraf-based implementation (`index.js`) represents the current direction; the legacy `src/bot.js` will be superseded.
3. All hardcoded health content will be migrated to the PostgreSQL database.
4. The existing MongoDB infrastructure will be fully replaced by PostgreSQL + Prisma.
5. The project will continue using JavaScript (not TypeScript) with ES modules.
6. The deployment target is Linux-based servers; Docker support will be added in a later phase.

### 2.4 Deferred Dashboard Changes (TODO)

These items are intentionally deferred. **Nothing was deleted.** Every page component, route, API endpoint, and database field mentioned below still exists and still works; only the dashboard UI visibility was reduced.

#### TODO-1 — Audit Log page is temporarily hidden

- The "Audit logs" navigation entry was removed from `packages/dashboard/src/components/layout/navigation.js`, so the page is no longer reachable from the dashboard sidebar for any role.
- Preserved: `packages/dashboard/src/pages/AuditLogs.jsx`, its `/audit-logs` route in `packages/dashboard/src/App.jsx` (roles `SUPER_ADMIN`, `ANALYST`), the `audit-logs` API module and endpoints, and the `AuditLog` table and stored data.
- To restore: uncomment the `Audit logs` entry in `navigation.js`.
- Reason: temporarily withheld from the admin UI; may be enabled again in the future.

#### TODO-2 — Profile Options page is temporarily hidden

- The "Profile options" navigation entry was removed from the same `navigation.js` file, so the page is no longer reachable from the dashboard sidebar for any role.
- Preserved: `packages/dashboard/src/pages/ProfileOptions.jsx`, its `/profile-options` route in `App.jsx` (roles `SUPER_ADMIN`, `CONTENT_MANAGER`), the `/profile-options/*` API endpoints, the profile-option tables and stored data, and the existing Categories-page dependency on `/profile-options/age-groups/admin` and `/profile-options/religions/admin` (untouched).
- To restore: uncomment the `Profile options` entry in `navigation.js`.
- Reason: temporarily withheld from the admin UI; may be restored later.

#### TODO-3 — Escalated section removed from the Questions tab

- The `ESCALATED` entry was removed from `STATUS_TABS` in `packages/dashboard/src/pages/Questions.jsx`; the Questions page now shows **Pending**, **Answered**, and **All**, with no Escalated option.
- Preserved: the `ESCALATED` status value, all existing escalated question records, the question list API's `status` filter (which still accepts `ESCALATED`), and all backend escalation logic. Answering a question is unchanged: it creates a `QuestionResponse` and sets the status to `ANSWERED`.
- To restore: re-add `{ value: 'ESCALATED', label: 'Escalated' }` to `STATUS_TABS` and re-check the empty-state copy for that status.
- Reason: the escalated queue is not part of the current support workflow; it may need to be reconsidered or restored later.

#### TODO-4 — Provide category/topic context to administrators reviewing questions

- Not implemented; documentation only. No question-context code was changed.
- Need: when a support agent or super administrator opens a submitted question, they should see the category/topic the user was browsing or asking about, so the answer is grounded in the right health topic. Today the API stores `categoryId` on questions and the dashboard shows a thin read-only "Topic context" label; it does not show the category path, the user's language-specific category name, or the content the user was viewing.
- Suggested scope: expose the full category path (parent plus leaf, translated into the question's `langCode`) and, where a question originated from a content screen, that content item. Keep it read-only reviewer context and do not change how questions are submitted.
- Likely files: `packages/api/src/modules/question/question.repository.js` (selection), `packages/dashboard/src/pages/Questions.jsx` (modal context block), and `docs/api/openapi.yaml` (response schema) if new fields are added.

> The same four items are tracked in detail in the local implementation plan (`docs/plan.md`, section "Deferred Dashboard Changes (TODO)"), which is git-ignored in this repository.

---

## 3. Documentation Structure

```
docs/
├── README.md                          ← You are here
├── requirements/
│   ├── SRS.md                         ← Software Requirements Specification
│   ├── UserStories.md                 ← User stories organized by role
│   ├── FunctionalRequirements.md      ← Detailed functional requirements
│   ├── NonFunctionalRequirements.md   ← Performance, scalability, usability
│   └── AcceptanceCriteria.md          ← Testable acceptance criteria
├── architecture/
│   ├── ArchitectureOverview.md        ← High-level architecture & principles
│   ├── SystemContext.md               ← System context & external integrations
│   ├── ComponentArchitecture.md       ← Internal component design
│   ├── BackendArchitecture.md         ← Layered backend structure
│   ├── UserFlows.md                   ← Key user interaction flows
│   ├── SecurityBoundaries.md          ← Trust boundaries & data flow
│   ├── ArchitectureDecisionRecords.md ← ADRs for key decisions
│   └── DeploymentArchitecture.md      ← Deployment topology
├── database/
│   ├── DatabaseDesign.md              ← Conceptual & logical design
│   ├── ERD.md                         ← Entity-Relationship Diagram
│   ├── PrismaSchemaDesign.md          ← Prisma schema with rationale
│   ├── RelationshipsAndConstraints.md ← FK, unique, check constraints
│   ├── IndexingStrategy.md            ← Index design for performance
│   └── DataRetention.md              ← Retention policies & compliance
├── api/
│   ├── APIPlan.md                     ← API design overview
│   ├── APIConventions.md              ← Naming, versioning, pagination
│   ├── AuthenticationAndAuthorization.md ← Auth mechanisms & RBAC
│   ├── ErrorHandling.md              ← Error codes & response format
│   └── openapi.yaml                   ← OpenAPI 3.0 specification
├── security/
│   ├── SecurityPlan.md                ← Security strategy & controls
│   ├── ThreatModel.md                ← STRIDE-based threat analysis
│   ├── PrivacyAndConsent.md           ← Data privacy & consent framework
│   └── HealthSafety.md               ← Health content safety guidelines
├── development/
│   ├── DevelopmentRoadmap.md          ← Phased roadmap with milestones
│   ├── ImplementationPhases.md        ← Detailed phase breakdown
│   ├── CodingStandards.md            ← Code style & conventions
│   ├── GitWorkflow.md                ← Branching, PRs, releases
│   ├── TestingStrategy.md            ← Test pyramid & approach
│   └── EnvironmentConfiguration.md    ← Environment setup guide
└── operations/
    ├── DockerPlan.md                  ← Containerization strategy
    ├── CI-CDPlan.md                   ← CI/CD pipeline design
    ├── MonitoringAndLogging.md        ← Observability strategy
    ├── BackupAndRecovery.md           ← Backup & disaster recovery
    └── DeploymentChecklist.md         ← Pre-deployment verification
```

---

## 4. Open Questions

These items require input from the project owner or stakeholders before finalizing the documentation:

| # | Question | Impact Area |
|---|---|---|
| OQ-1 | What is the expected user base size for the first year? | NFR, infrastructure sizing |
| OQ-2 | Is there a specific health ministry or NGO partnership for content review? | Content workflow, reviewer role |
| OQ-3 | What is the data residency requirement? Must data stay in Ethiopia? | Deployment, compliance |
| OQ-4 | Are there any existing content translation teams for the additional languages? | Timeline, language rollout |
| OQ-5 | Should the bot support group chats or only private messages? | Bot architecture |
| OQ-6 | Is there a budget constraint for hosting infrastructure? | Deployment decisions |
| OQ-7 | What is the expected response time SLA for user questions? | Staffing, notification design |
| OQ-8 | Should the platform support content versioning (tracking changes over time)? | Database design |
| OQ-9 | Are there specific Ethiopian data protection regulations to comply with? | Privacy, legal |
| OQ-10 | The current `.env` file contains a bot token that has been committed. Should it be rotated? | Security |

---

## 5. Technology Recommendations

Based on the project requirements, the following specific libraries are recommended:

| Purpose | Recommended Library | Rationale |
|---|---|---|
| **Validation** | [Zod](https://zod.dev/) | Schema-first validation, excellent error messages, works well with JavaScript, lighter than Joi, composable schemas |
| **Logging** | [Pino](https://getpino.io/) | Structured JSON logging, extremely fast, low overhead, good ecosystem (pino-pretty for development, pino-http for Express) |
| **Testing** | [Vitest](https://vitest.dev/) | Fast, ESM-native (matches project's ES module setup), Jest-compatible API, built-in coverage |
| **API Documentation** | [swagger-ui-express](https://www.npmjs.com/package/swagger-ui-express) + [swagger-jsdoc](https://www.npmjs.com/package/swagger-jsdoc) | Serve OpenAPI spec with interactive UI |

---

## 6. Language Code Reference

Verified ISO 639 language codes for supported languages:

| Language | ISO 639-1 | ISO 639-3 | BCP 47 Tag | Native Name | Current Bot Code |
|---|---|---|---|---|---|
| English | `en` | `eng` | `en` | English | `en` ✅ |
| Amharic | `am` | `amh` | `am` | አማርኛ | `am` ✅ |
| Afaan Oromo | `om` | `orm` | `om` | Afaan Oromoo | `om` ✅ |
| Sidama | — | `sid` | `sid` | Sidaamu Afoo | `sid` ✅ |
| Tigrinya | `ti` | `tir` | `ti` | ትግርኛ | `ti` ✅ |
| Kambaata | — | `ktb` | `ktb` | Kambaatissata | `kam` ⚠️ Should be `ktb` |
| Wolaita | — | `wal` | `wal` | Wolaytta | `wol` ⚠️ Should be `wal` |

> **Note:** The current bot uses `kam` for Kambaata and `wol` for Wolaita. The ISO 639-3 standard codes are `ktb` and `wal` respectively. This should be corrected during implementation.

---

*Navigate to specific documentation sections using the directory structure above. Each document is self-contained with cross-references where relevant.*
