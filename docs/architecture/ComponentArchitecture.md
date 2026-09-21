# Component Architecture

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. Project Directory Structure (Planned)

```
tenaBot/
├── docs/                          # Documentation (this directory)
├── packages/
│   ├── api/                       # Backend API (Node.js + Express.js)
│   │   ├── prisma/
│   │   │   ├── schema.prisma      # Prisma schema definition
│   │   │   ├── migrations/        # Database migrations
│   │   │   └── seed.js            # Database seed data
│   │   ├── src/
│   │   │   ├── app.js             # Express app setup
│   │   │   ├── server.js          # HTTP server entry point
│   │   │   ├── config/
│   │   │   │   ├── index.js       # Configuration loader
│   │   │   │   ├── database.js    # Prisma client instance
│   │   │   │   └── logger.js      # Pino logger configuration
│   │   │   ├── middleware/
│   │   │   │   ├── authenticate.js
│   │   │   │   ├── authorize.js
│   │   │   │   ├── validate.js
│   │   │   │   ├── rateLimiter.js
│   │   │   │   ├── errorHandler.js
│   │   │   │   └── requestLogger.js
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   │   ├── auth.routes.js
│   │   │   │   │   ├── auth.controller.js
│   │   │   │   │   ├── auth.service.js
│   │   │   │   │   ├── auth.repository.js
│   │   │   │   │   └── auth.validation.js
│   │   │   │   ├── user/
│   │   │   │   │   ├── user.routes.js
│   │   │   │   │   ├── user.controller.js
│   │   │   │   │   ├── user.service.js
│   │   │   │   │   ├── user.repository.js
│   │   │   │   │   └── user.validation.js
│   │   │   │   ├── content/
│   │   │   │   │   ├── content.routes.js
│   │   │   │   │   ├── content.controller.js
│   │   │   │   │   ├── content.service.js
│   │   │   │   │   ├── content.repository.js
│   │   │   │   │   └── content.validation.js
│   │   │   │   ├── category/
│   │   │   │   │   ├── category.routes.js
│   │   │   │   │   ├── category.controller.js
│   │   │   │   │   ├── category.service.js
│   │   │   │   │   ├── category.repository.js
│   │   │   │   │   └── category.validation.js
│   │   │   │   ├── translation/
│   │   │   │   │   ├── translation.routes.js
│   │   │   │   │   ├── translation.controller.js
│   │   │   │   │   ├── translation.service.js
│   │   │   │   │   ├── translation.repository.js
│   │   │   │   │   └── translation.validation.js
│   │   │   │   ├── question/
│   │   │   │   │   ├── question.routes.js
│   │   │   │   │   ├── question.controller.js
│   │   │   │   │   ├── question.service.js
│   │   │   │   │   ├── question.repository.js
│   │   │   │   │   └── question.validation.js
│   │   │   │   ├── language/
│   │   │   │   │   ├── language.routes.js
│   │   │   │   │   ├── language.controller.js
│   │   │   │   │   ├── language.service.js
│   │   │   │   │   ├── language.repository.js
│   │   │   │   │   └── language.validation.js
│   │   │   │   ├── staff/
│   │   │   │   │   ├── staff.routes.js
│   │   │   │   │   ├── staff.controller.js
│   │   │   │   │   ├── staff.service.js
│   │   │   │   │   ├── staff.repository.js
│   │   │   │   │   └── staff.validation.js
│   │   │   │   ├── audit/
│   │   │   │   │   ├── audit.routes.js
│   │   │   │   │   ├── audit.controller.js
│   │   │   │   │   ├── audit.service.js
│   │   │   │   │   └── audit.repository.js
│   │   │   │   └── notification/
│   │   │   │       ├── notification.service.js
│   │   │   │       └── telegram.notifier.js
│   │   │   ├── utils/
│   │   │   │   ├── apiResponse.js     # Standard response formatter
│   │   │   │   ├── apiError.js        # Custom error classes
│   │   │   │   ├── pagination.js      # Pagination helper
│   │   │   │   └── constants.js       # Shared constants
│   │   │   └── routes.js             # Route aggregator
│   │   ├── tests/
│   │   │   ├── unit/
│   │   │   ├── integration/
│   │   │   └── helpers/
│   │   ├── package.json
│   │   └── .env.example
│   │
│   ├── bot/                       # Telegram Bot (Telegraf)
│   │   ├── src/
│   │   │   ├── index.js           # Bot entry point
│   │   │   ├── config.js          # Bot configuration
│   │   │   ├── apiClient.js       # HTTP client for backend API
│   │   │   ├── handlers/
│   │   │   │   ├── start.js       # /start command
│   │   │   │   ├── language.js    # Language selection
│   │   │   │   ├── content.js     # Content browsing
│   │   │   │   ├── question.js    # Question submission
│   │   │   │   ├── assistance.js  # Assistance requests
│   │   │   │   └── profile.js     # Profile collection
│   │   │   ├── keyboards/
│   │   │   │   ├── persistent.js  # Persistent keyboard
│   │   │   │   ├── language.js    # Language inline keyboard
│   │   │   │   └── navigation.js  # Navigation inline keyboards
│   │   │   ├── middleware/
│   │   │   │   ├── userContext.js  # Load user from API
│   │   │   │   └── errorHandler.js
│   │   │   └── utils/
│   │   │       ├── messageFormatter.js
│   │   │       └── constants.js
│   │   ├── package.json
│   │   └── .env.example
│   │
│   └── dashboard/                 # React Admin Dashboard
│       ├── public/
│       ├── src/
│       │   ├── main.jsx           # React entry point
│       │   ├── App.jsx            # Root component with routing
│       │   ├── api/
│       │   │   └── client.js      # API client with JWT handling
│       │   ├── components/
│       │   │   ├── layout/
│       │   │   ├── common/
│       │   │   └── forms/
│       │   ├── pages/
│       │   │   ├── Login.jsx
│       │   │   ├── Dashboard.jsx
│       │   │   ├── Content.jsx
│       │   │   ├── Questions.jsx
│       │   │   ├── Categories.jsx
│       │   │   ├── Staff.jsx
│       │   │   ├── Languages.jsx
│       │   │   └── AuditLogs.jsx
│       │   ├── hooks/
│       │   ├── context/
│       │   └── utils/
│       ├── package.json
│       ├── tailwind.config.js
│       └── .env.example
│
├── .env.example                   # Root environment template
├── .gitignore
├── package.json                   # Root package (workspace)
├── docker-compose.yml             # Docker Compose (future)
└── README.md                      # Project root README
```

---

## 2. Module Descriptions

### 2.1 API Modules

| Module | Domain | Key Entities | External Dependencies |
|---|---|---|---|
| **auth** | Authentication & sessions | StaffSession | jsonwebtoken, bcryptjs |
| **user** | End user management | User, UserProfile | — |
| **content** | Health content lifecycle | Content, ContentTranslation | — |
| **category** | Content categorization | Category, CategoryTranslation | — |
| **translation** | Translation workflow | ContentTranslation | — |
| **question** | User questions & responses | Question, QuestionResponse | notification module |
| **language** | Language configuration | Language | — |
| **staff** | Staff account management | Staff, StaffRole | auth module |
| **audit** | Audit trail | AuditLog | — |
| **notification** | Event notifications | — | Telegram Bot API |

### 2.2 Module Interaction Rules

1. **Modules communicate through service interfaces**, not by importing repositories from other modules
2. **Content module** calls **audit module** for lifecycle events
3. **Question module** calls **notification module** for response delivery
4. **Auth module** is called by middleware, not by other modules directly
5. **Audit module** is called by services that perform auditable actions
6. **No circular dependencies** between modules

### 2.3 Module Coupling Matrix

```
             auth  user  content  category  translation  question  language  staff  audit  notification
auth          —     —      —        —          —           —         —        ◄       —        —
user          —     —      —        —          —           —         ◄        —       —        —
content       —     —      —        ◄          ◄           —         ◄        —       ◄        —
category      —     —      —        —          —           —         ◄        —       ◄        —
translation   —     —      ◄        —          —           —         ◄        —       ◄        —
question      —     ◄      —        —          —           —         —        —       ◄        ◄
language      —     —      —        —          —           —         —        —       ◄        —
staff         ◄     —      —        —          —           —         —        —       ◄        —
audit         —     —      —        —          —           —         —        —       —        —
notification  —     —      —        —          —           —         —        —       —        —

◄ = depends on (calls service of)
```

---

## 3. Inter-Component Communication

### 3.1 Bot → API Communication

```
Bot Process                          API Server
    │                                    │
    │  POST /api/v1/users/register       │
    │──────────────────────────────────►  │
    │  { telegramChatId, langCode }      │
    │                                    │
    │  200 { user }                      │
    │◄──────────────────────────────────  │
    │                                    │
    │  GET /api/v1/categories?lang=am   │
    │──────────────────────────────────►  │
    │                                    │
    │  200 { categories[] }             │
    │◄──────────────────────────────────  │
```

**Authentication:** The bot authenticates to the API using a service API key (not JWT). This key is different from the Telegram bot token and is stored in environment variables.

### 3.2 Dashboard → API Communication

**Authentication:** Standard JWT flow with Bearer token in Authorization header.

```
Dashboard                            API Server
    │                                    │
    │  POST /api/v1/auth/login           │
    │  { email, password }               │
    │──────────────────────────────────►  │
    │                                    │
    │  200 { accessToken, refreshToken } │
    │◄──────────────────────────────────  │
    │                                    │
    │  GET /api/v1/content               │
    │  Authorization: Bearer <token>     │
    │──────────────────────────────────►  │
    │                                    │
    │  200 { content[], pagination }     │
    │◄──────────────────────────────────  │
```

---

## 4. Shared Infrastructure

### 4.1 Database Client (Singleton)

A single Prisma client instance is created at application startup and shared across all repositories:

```
src/config/database.js → exports prisma client instance
                       → imported by all *.repository.js files
```

### 4.2 Logger (Singleton)

A single Pino logger instance with child loggers per module:

```
src/config/logger.js → exports root logger
                     → each module creates child: logger.child({ module: 'content' })
```

### 4.3 Configuration

Environment-based configuration loaded once at startup:

```
src/config/index.js → reads process.env
                    → validates required variables
                    → exports frozen config object
```
