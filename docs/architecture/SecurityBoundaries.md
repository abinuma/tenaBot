# Security Boundaries

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. Trust Zones

### Zone 1: Public / Untrusted

| Component | Trust Level | Threats | Controls |
|---|---|---|---|
| End User (Telegram) | Untrusted | Malicious input, impersonation, bot abuse | Input validation, rate limiting, user registration |
| Admin Staff (Browser) | Untrusted until authenticated | Credential theft, XSS, session hijacking | JWT auth, HTTPS, HttpOnly cookies, CORS |
| Public Internet | Untrusted | MITM, DDoS, scanning | HTTPS, firewall, rate limiting |

### Zone 2: Semi-Trusted

| Component | Trust Level | Threats | Controls |
|---|---|---|---|
| Telegram Bot Process | Semi-trusted | Compromised bot token, API abuse | Bot API key rotation, least-privilege API access |
| React Dashboard (Static) | Semi-trusted | XSS, code injection | CSP headers, input sanitization, no secrets in client code |

### Zone 3: Trusted

| Component | Trust Level | Threats | Controls |
|---|---|---|---|
| Backend API Server | Trusted (after hardening) | Server compromise, dependency vulnerabilities | Minimal attack surface, dependency audits, security headers |
| PostgreSQL Database | Trusted (internal) | SQL injection, unauthorized access | Prisma ORM (parameterized queries), network isolation |

---

## 2. Authentication Boundaries

### 2.1 End User Authentication

```
Telegram User → Telegram API → Bot Process → Backend API

Authentication Method:
- Telegram provides a unique chat ID per user
- Bot authenticates to API using a service API key (X-API-Key header)
- User identity is established by chat ID mapping in the user table
- No password-based auth for end users
```

**Security Controls:**
- Bot API key is a high-entropy secret stored in environment variables
- Chat IDs are validated as positive integers
- User records are created on first interaction (no pre-registration)

### 2.2 Staff Authentication

```
Staff Member → Browser → Dashboard → Backend API

Authentication Method:
- Email + Password authentication
- Backend issues JWT access token (short-lived, 15 min) + refresh token (longer-lived, 7 days)
- Access token sent in Authorization header for API calls
- Refresh token used to obtain new access tokens
```

**Security Controls:**
- Passwords hashed with bcrypt (cost factor ≥ 12)
- JWT signed with RS256 or HS256 (from environment secret)
- Refresh tokens stored in database, revocable
- Failed login rate limiting (10 attempts / 15 min per IP)

---

## 3. Authorization Boundaries

### 3.1 API Endpoint Protection Matrix

| Endpoint Pattern | Auth Required | Roles Allowed | Rate Limited |
|---|---|---|---|
| `POST /api/v1/auth/login` | No | — | Yes (10/15min/IP) |
| `POST /api/v1/auth/refresh` | Refresh token | — | Yes |
| `GET /api/v1/content/published` | Bot API key | — | Yes (100/min) |
| `GET /api/v1/categories` | Bot API key | — | Yes (100/min) |
| `POST /api/v1/users/register` | Bot API key | — | Yes (30/min) |
| `POST /api/v1/questions` | Bot API key | — | Yes (10/min/user) |
| `GET /api/v1/content` | JWT | Content Manager, Super Admin | No |
| `POST /api/v1/content` | JWT | Content Manager, Super Admin | No |
| `PUT /api/v1/content/:id/status` | JWT | Role depends on transition | No |
| `GET /api/v1/questions` | JWT | Support Agent, Super Admin | No |
| `POST /api/v1/questions/:id/response` | JWT | Support Agent, Super Admin | No |
| `GET /api/v1/staff` | JWT | Super Admin | No |
| `POST /api/v1/staff` | JWT | Super Admin | No |
| `GET /api/v1/audit-logs` | JWT | Super Admin, Analyst | No |

### 3.2 Data Access Boundaries

| Data | End User Access | Support Agent | Content Manager | Translator | Reviewer | Super Admin |
|---|---|---|---|---|---|---|
| Published content | Read (own language) | Read (all) | Read/Write | Read (assigned) | Read (all) | Full |
| Draft content | None | None | Own + managed | None | Assigned for review | Full |
| User questions | Own only | Read + respond | None | None | None | Full |
| Staff accounts | None | Read own | Read own | Read own | Read own | Full CRUD |
| Audit logs | None | None | None | None | None | Read |
| System config | None | None | None | None | None | Full |

---

## 4. Data Flow Security

### 4.1 Sensitive Data Classification

| Data Type | Classification | Storage | Transmission | Logging Allowed |
|---|---|---|---|---|
| Bot token | Secret | Environment variable | Never transmitted to clients | Never |
| Staff passwords | Secret | bcrypt hash in DB | HTTPS only (login request) | Never |
| JWT secrets | Secret | Environment variable | Never transmitted | Never |
| Database credentials | Secret | Environment variable | Never transmitted | Never |
| User chat IDs | Internal | PostgreSQL | HTTPS (API only) | As identifiers only |
| User questions | Sensitive | PostgreSQL | HTTPS (API only) | Question IDs only |
| Health content | Public (when published) | PostgreSQL | HTTPS | Yes |
| Audit logs | Internal | PostgreSQL | HTTPS (admin only) | Yes |

### 4.2 Secret Management

| Secret | Storage Location | Access | Rotation |
|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` | `.env` / environment | Bot process only | On compromise; via @BotFather |
| `BOT_API_KEY` | `.env` / environment | Bot + API processes | Quarterly or on compromise |
| `JWT_SECRET` | `.env` / environment | API process only | On compromise; invalidates all sessions |
| `DATABASE_URL` | `.env` / environment | API process only | On credential change |
| Staff passwords | PostgreSQL (hashed) | Via auth flow only | User-initiated or admin forced |

---

## 5. Network Security Boundaries

### 5.1 Production Network Topology

```
┌──────────────────────────────────────────────────┐
│                   PUBLIC INTERNET                 │
│                                                  │
│  Users (Telegram) ◄─── HTTPS ───► Telegram API  │
│  Admin (Browser)  ◄─── HTTPS ───► Dashboard CDN │
│                                                  │
└──────────┬───────────────────────┬───────────────┘
           │                       │
     ──────┼───── FIREWALL ────────┼───────────
           │                       │
     Port 443 (HTTPS)        Port 443 (HTTPS)
           │                       │
┌──────────┼───────────────────────┼──────────────┐
│          │    APPLICATION ZONE   │               │
│  ┌───────▼───────┐    ┌─────────▼──────┐        │
│  │  Bot Process  │    │  API Server    │        │
│  │  (Port 3001)  │────│  (Port 3000)   │        │
│  └───────────────┘    └────────┬───────┘        │
│                                │                 │
│          Reverse Proxy (Nginx) handles TLS       │
└────────────────────────────────┬─────────────────┘
                                 │
     ────────────────── FIREWALL ┼─────────────
                                 │
                           Port 5432 (internal)
                                 │
┌────────────────────────────────┼─────────────────┐
│                                │   DATABASE ZONE │
│                     ┌──────────▼──────┐          │
│                     │   PostgreSQL    │          │
│                     │   (Port 5432)   │          │
│                     │   Internal only │          │
│                     └─────────────────┘          │
└──────────────────────────────────────────────────┘
```

### 5.2 Port Exposure

| Port | Service | Exposed To |
|---|---|---|
| 443 | HTTPS (Nginx reverse proxy) | Public internet |
| 3000 | API Server (Express) | Internal (via reverse proxy) |
| 3001 | Bot Process | Internal only |
| 5432 | PostgreSQL | Internal only (API server) |
| 5173 | Dashboard dev server | Development only |

---

## 6. Input Validation Boundaries

All input crosses a trust boundary and must be validated:

| Input Source | Validation Point | Method |
|---|---|---|
| Telegram user text | Bot handler + API middleware | Length limits, character sanitization, Zod schema |
| Telegram callback data | Bot handler | Whitelist of known callback patterns |
| Dashboard form data | Client-side (UX) + API middleware | Zod schema validation at API |
| URL parameters | API middleware | Zod schema with type coercion |
| Query parameters | API middleware | Zod schema with type coercion |
| File uploads (future) | API middleware | File type whitelist, size limits, virus scan |

**Rule:** Client-side validation is for user experience only. Server-side validation is authoritative and cannot be bypassed.
