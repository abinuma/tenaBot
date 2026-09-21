# Deployment Architecture

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. Deployment Topology

### 1.1 Development Environment

```
Developer Machine
├── Node.js 18+
├── PostgreSQL 15+ (local or Docker)
├── API Server (npm run dev → port 3000)
├── Bot Process (npm run dev → port 3001)
├── Dashboard (npm run dev → port 5173)
└── .env (local environment variables)
```

### 1.2 Production Environment (MVP)

```
Single Server (VPS)
├── Nginx (Reverse Proxy + TLS)
│   ├── tenalink-api.example.com → localhost:3000
│   └── admin.tenalink.example.com → static dashboard build
├── PM2 (Process Manager)
│   ├── tenalink-api (Express.js, port 3000)
│   └── tenalink-bot (Telegraf, internal)
├── PostgreSQL 15 (systemd service, port 5432 internal)
└── Environment Variables (systemd env file or PM2 ecosystem)
```

### 1.3 Production Environment (Future — Docker)

```
Docker Host
├── docker-compose.yml
├── nginx (container)
│   ├── Reverse proxy + TLS termination
│   └── Serves dashboard static files
├── api (container)
│   ├── Node.js + Express
│   └── Port 3000 (internal network)
├── bot (container)
│   ├── Node.js + Telegraf
│   └── Internal network only
├── postgres (container)
│   ├── PostgreSQL 15
│   ├── Port 5432 (internal network)
│   └── Volume mount for data persistence
└── .env (environment file)
```

---

## 2. Environment Strategy

### 2.1 Environments

| Environment | Purpose | Database | Bot Token | Deployment |
|---|---|---|---|---|
| **Development** | Local development and testing | Local PostgreSQL | Test bot token | Manual (npm run dev) |
| **Staging** | Pre-production verification | Staging PostgreSQL | Staging bot token | Manual or CI/CD |
| **Production** | Live platform | Production PostgreSQL | Production bot token | CI/CD or manual with checklist |

### 2.2 Environment Variables

| Variable | Required | Description | Example |
|---|---|---|---|
| `NODE_ENV` | Yes | Runtime environment | `development`, `production` |
| `PORT` | Yes | API server port | `3000` |
| `DATABASE_URL` | Yes | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/tenalink` |
| `TELEGRAM_BOT_TOKEN` | Yes | Telegram bot token from @BotFather | `123456:ABC-DEF...` |
| `BOT_API_KEY` | Yes | Secret key for bot-to-API authentication | `sk_bot_...` (generate with crypto) |
| `JWT_SECRET` | Yes | Secret for signing JWT tokens | `min 32 chars, random` |
| `JWT_EXPIRY` | No | Access token expiration | `15m` (default) |
| `JWT_REFRESH_EXPIRY` | No | Refresh token expiration | `7d` (default) |
| `CORS_ORIGIN` | Yes | Allowed origin for CORS | `https://admin.tenalink.example.com` |
| `LOG_LEVEL` | No | Pino log level | `info` (default) |
| `API_BASE_URL` | Yes (bot) | Backend API URL for bot client | `http://localhost:3000/api/v1` |
| `RATE_LIMIT_WINDOW_MS` | No | Rate limit window | `900000` (15 min) |
| `RATE_LIMIT_MAX` | No | Max requests per window | `100` |

---

## 3. Scaling Strategy

### 3.1 MVP (Single Server)

- **Vertical scaling:** Increase server resources (CPU, RAM) as needed
- **Process management:** PM2 with cluster mode for the API (utilize all CPU cores)
- **Database connection pooling:** Prisma connection pool (default: 10 connections)

### 3.2 Growth Phase

- **Horizontal API scaling:** Run multiple API instances behind a load balancer
- **Bot scaling:** Single bot process (Telegram long polling limitation) or switch to webhook mode
- **Database scaling:** Read replicas for analytics queries
- **CDN:** Serve dashboard static files from CDN

### 3.3 When to Consider Service Extraction

| Signal | Action |
|---|---|
| Bot needs independent scaling | Extract bot to separate service |
| Content API has different load pattern | Separate content service |
| Analytics queries slow down main DB | Add read replica or separate analytics DB |
| Team grows to 5+ developers | Consider domain-aligned services |

---

## 4. TLS / HTTPS Configuration

### 4.1 Certificate Management

| Option | Recommended For | Tool |
|---|---|---|
| Let's Encrypt | Production | Certbot with auto-renewal |
| Self-signed | Development only | OpenSSL |
| Managed TLS | Cloud deployment | Cloud provider's certificate manager |

### 4.2 Nginx Configuration Highlights

- TLS 1.2+ only (disable TLS 1.0 and 1.1)
- Strong cipher suites (ECDHE + AES-GCM)
- HSTS header enabled
- Proxy pass to API with `X-Forwarded-For` and `X-Forwarded-Proto` headers
- Static file serving for dashboard with cache headers

---

## 5. Database Deployment

### 5.1 Development

```
# Local PostgreSQL
DATABASE_URL="postgresql://postgres:password@localhost:5432/tenalink_dev"
```

### 5.2 Production Considerations

| Aspect | Implementation |
|---|---|
| Backups | Automated daily pg_dump; retained for 30 days |
| Connection pooling | Prisma built-in pool; consider PgBouncer for high load |
| Monitoring | pg_stat_activity for connection monitoring |
| Migrations | Run `npx prisma migrate deploy` as part of deployment |
| Data encryption | Enable PostgreSQL SSL; consider volume encryption |

---

## 6. Monitoring Endpoints

### 6.1 Health Check

```
GET /health

Response (200):
{
  "status": "healthy",
  "timestamp": "2026-09-21T08:00:00Z",
  "uptime": 86400,
  "database": "connected"
}

Response (503):
{
  "status": "unhealthy",
  "timestamp": "2026-09-21T08:00:00Z",
  "database": "disconnected"
}
```

### 6.2 Readiness Check

```
GET /ready

Checks:
- Database connection is live
- Required configuration is loaded
- Returns 200 when ready, 503 when not
```

---

## 7. Deployment Workflow

See [DeploymentChecklist.md](../operations/DeploymentChecklist.md) for the step-by-step production deployment process.
