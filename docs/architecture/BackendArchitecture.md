# Backend Architecture

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. Layered Architecture Detail

### 1.1 Layer Diagram

```
 ──────────── INCOMING REQUEST ────────────
 │
 ▼
┌────────────────────────────────────────┐
│           Route Layer                  │
│  • URL pattern matching                │
│  • HTTP method binding                 │
│  • Middleware chain assignment          │
│  • No logic                           │
└──────────────┬─────────────────────────┘
               │
               ▼
┌────────────────────────────────────────┐
│         Middleware Layer               │
│  • requestLogger (all requests)       │
│  • authenticate (protected routes)    │
│  • authorize(roles) (RBAC check)      │
│  • validate(schema) (input validation)│
│  • rateLimiter (auth endpoints)       │
└──────────────┬─────────────────────────┘
               │
               ▼
┌────────────────────────────────────────┐
│         Controller Layer               │
│  • Extract data from req               │
│  • Call service method                 │
│  • Format response using apiResponse   │
│  • Handle HTTP status codes            │
│  • NO business logic                   │
└──────────────┬─────────────────────────┘
               │
               ▼
┌────────────────────────────────────────┐
│          Service Layer                 │
│  • ALL business logic lives here       │
│  • Orchestrates multiple repos         │
│  • Input transformation                │
│  • Permission-agnostic (already checked│
│    by middleware)                       │
│  • Calls audit service for logging     │
│  • Throws domain-specific errors       │
└──────────────┬─────────────────────────┘
               │
               ▼
┌────────────────────────────────────────┐
│        Repository Layer                │
│  • Prisma query construction           │
│  • Data access ONLY                    │
│  • Returns plain objects               │
│  • NO business rules                   │
│  • Handles Prisma-specific errors      │
└──────────────┬─────────────────────────┘
               │
               ▼
┌────────────────────────────────────────┐
│         Database (PostgreSQL)          │
│  • Data persistence                    │
│  • Referential integrity               │
│  • Transactional guarantees            │
└────────────────────────────────────────┘
```

---

## 2. Middleware Chain

Middleware executes in order. Each middleware either passes to the next or terminates the request with an error response.

### 2.1 Global Middleware (Applied to All Routes)

```
app.use(express.json({ limit: '1mb' }))
app.use(cors(corsConfig))
app.use(requestLogger)        // Log every request with Pino
app.use(helmet())             // Security headers
```

### 2.2 Route-Level Middleware

```
Protected Route Example:
router.post('/content',
  authenticate,                // Verify JWT, attach staff to req
  authorize('CONTENT_MANAGER', 'SUPER_ADMIN'),  // Check role
  validate(createContentSchema),                  // Validate body
  contentController.create                        // Handle request
)

Public Route Example (Bot):
router.get('/content/published',
  authenticateBot,             // Verify bot API key
  validate(getContentSchema),  // Validate query params
  contentController.getPublished
)
```

### 2.3 Authentication Middleware

Two authentication strategies:

| Strategy | Used By | Token Type | Validation |
|---|---|---|---|
| **JWT Authentication** | Admin Dashboard | Bearer token in `Authorization` header | Verify JWT signature; check expiration; load staff record |
| **Bot API Key** | Telegram Bot | `X-API-Key` header | Compare against hashed key stored in environment |

### 2.4 Authorization Middleware

```
authorize(...allowedRoles) → middleware function

Behavior:
1. Reads req.staff (set by authenticate middleware)
2. Checks if staff has at least one of the allowedRoles
3. If yes → next()
4. If no → 403 Forbidden response
```

### 2.5 Validation Middleware

```
validate(zodSchema) → middleware function

Behavior:
1. Validates req.body (POST/PUT) or req.query (GET) against Zod schema
2. If valid → attaches validated data to req.validated; calls next()
3. If invalid → 400 Bad Request with structured error details
```

---

## 3. Error Handling Strategy

### 3.1 Custom Error Classes

```
ApiError (extends Error)
├── ValidationError (400)
├── AuthenticationError (401)
├── AuthorizationError (403)
├── NotFoundError (404)
├── ConflictError (409)
├── RateLimitError (429)
└── InternalError (500)
```

### 3.2 Centralized Error Handler

The final middleware in the Express chain catches all errors:

```
Behavior:
1. If error is an ApiError instance → use its status code and message
2. If error is a Prisma known error → map to appropriate ApiError
3. If error is unknown → log full error; return 500 with generic message
4. NEVER expose stack traces or internal details in production
5. Always log the full error server-side with request context
```

### 3.3 Standard Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "title",
        "message": "Title is required"
      }
    ]
  }
}
```

---

## 4. Standard Response Format

### 4.1 Success Response

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

### 4.2 Response Helper

```
apiResponse.success(res, data, statusCode = 200, meta = null)
apiResponse.error(res, error)
apiResponse.created(res, data)
apiResponse.noContent(res)
apiResponse.paginated(res, data, pagination)
```

---

## 5. Service Layer Patterns

### 5.1 Service Responsibilities

| Responsibility | Example |
|---|---|
| Business rule enforcement | Content cannot be published without review approval |
| Data transformation | Map DB records to API response shape |
| Cross-module coordination | Content creation triggers audit logging |
| Error handling | Throw domain-specific errors for invalid operations |
| Transaction coordination | Use Prisma transactions for multi-table writes |

### 5.2 Service Method Signature Pattern

```javascript
// Service methods receive plain objects, not req/res
class ContentService {
  async create(contentData, creatorId) { ... }
  async getById(contentId, langCode) { ... }
  async updateStatus(contentId, newStatus, actorId) { ... }
  async getPublishedByCategory(categoryId, langCode, pagination) { ... }
}
```

### 5.3 Content Lifecycle State Machine

```
                    ┌──────────┐
                    │          │
        ┌──────────│  DRAFT   │◄─────────────────┐
        │          │          │                    │
        │          └──────────┘                    │
        │               │                         │
        │     submit()  │                         │
        │               ▼                         │
        │          ┌──────────────┐              │
        │          │              │     reject() │
        │          │ UNDER_REVIEW │──────────────┘
        │          │              │
        │          └──────────────┘
        │               │
        │    approve()  │
        │               ▼
        │          ┌──────────┐
        │          │          │
        │          │ APPROVED │
        │          │          │
        │          └──────────┘
        │               │
        │    publish()  │
        │               ▼
        │          ┌──────────┐         ┌──────────┐
        │          │          │archive()│          │
        │          │PUBLISHED │────────►│ ARCHIVED │
        │          │          │         │          │
        │          └──────────┘         └──────────┘
        │               │
        │  unpublish()  │
        │               ▼
        │          ┌──────────────┐
        └──────────│ UNPUBLISHED  │
                   │              │
                   └──────────────┘
```

Valid transitions:
| From | To | Permitted Roles |
|---|---|---|
| DRAFT | UNDER_REVIEW | Content Manager, Super Admin |
| UNDER_REVIEW | APPROVED | Health Reviewer, Super Admin |
| UNDER_REVIEW | REJECTED (→ DRAFT) | Health Reviewer, Super Admin |
| APPROVED | PUBLISHED | Content Manager, Super Admin |
| PUBLISHED | UNPUBLISHED | Content Manager, Super Admin |
| PUBLISHED | ARCHIVED | Content Manager, Super Admin |
| UNPUBLISHED | DRAFT | Content Manager, Super Admin |

---

## 6. Repository Layer Patterns

### 6.1 Repository Responsibilities

- Construct and execute Prisma queries
- Handle pagination, filtering, and sorting
- Return plain JavaScript objects (not Prisma model instances with methods)
- Map Prisma errors to application errors

### 6.2 Repository Method Pattern

```javascript
class ContentRepository {
  async findById(id) { ... }
  async findPublished(filters) { ... }
  async create(data) { ... }
  async update(id, data) { ... }
  async findWithTranslations(id, langCode) { ... }
  async countByCategory(categoryId) { ... }
}
```

### 6.3 Pagination

All list queries support cursor-based or offset pagination:

```javascript
// Offset pagination via Prisma
const { skip, take } = parsePagination(query);
const [items, total] = await prisma.$transaction([
  prisma.content.findMany({ where, skip, take, orderBy }),
  prisma.content.count({ where })
]);
```

---

## 7. Process Architecture

### 7.1 Process Separation

In the MVP phase, the API and bot run as separate Node.js processes:

```
Process 1: API Server
  - Express.js HTTP server
  - Serves REST API
  - Manages database connections via Prisma

Process 2: Telegram Bot
  - Telegraf bot instance
  - Long polling for Telegram updates
  - Calls API server over HTTP
```

### 7.2 Process Communication

```
Bot Process  ──── HTTP/REST ────►  API Process  ──── Prisma ────►  PostgreSQL
```

The bot never accesses the database directly. This separation allows:
- Independent scaling of API and bot processes
- Bot can be restarted without affecting the API
- Multiple bot instances can share the same API (future scaling)

---

## 8. Startup Sequence

```
API Server Startup:
1. Load environment configuration
2. Validate required environment variables
3. Initialize Pino logger
4. Initialize Prisma client (database connection)
5. Run pending migrations (development only)
6. Register Express middleware
7. Register route modules
8. Register error handler (last middleware)
9. Start HTTP server on configured port
10. Log "API server started on port <PORT>"

Bot Startup:
1. Load environment configuration
2. Validate required environment variables (bot token, API URL)
3. Initialize API client
4. Health check: call API /health endpoint
5. Initialize i18n subsystem (fetch published system texts from API into in-memory store)
6. Initialize Telegraf bot instance
7. Register middleware (user context loader, error handler)
8. Register command and action handlers (with dynamic button patterns)
9. Start long polling
10. Log "TenaLink bot started successfully"
```
