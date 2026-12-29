# Docker deployment

This project is deployed as one Docker Compose application containing the API,
Telegram bot, dashboard, and PostgreSQL database.

## Before starting

1. Install Docker Engine and the Docker Compose plugin on the server.
2. Copy `.env.example` to `.env` on the server.
3. Set every required production secret in `.env`. Do not commit `.env`.
4. Set `POSTGRES_PASSWORD` to a strong password.
5. Set `CORS_ORIGIN`, `DASHBOARD_URL`, and `GOOGLE_REDIRECT_URI` to the public
   dashboard/API URLs.
6. Set `VITE_API_BASE_URL` to the public API URL because the dashboard API URL
   is compiled into the browser bundle.

## First deployment

```bash
docker compose build
docker compose up -d postgres
docker compose run --rm api npx prisma migrate deploy
docker compose up -d api bot dashboard
docker compose ps
```

Check the services:

```bash
curl http://localhost:3000/health
curl http://localhost:8080/health
docker compose logs -f api bot
```

Seed data only when required by the environment:

```bash
docker compose run --rm api node prisma/seed.js
```

## Updates

```bash
docker compose build
docker compose run --rm api npx prisma migrate deploy
docker compose up -d
```

The `postgres_data` volume must not be removed. It contains the database.
Back it up before upgrades and configure regular `pg_dump` backups on the
deployment server.

## Reverse proxy

Put the deployment team's Nginx, load balancer, or cloud ingress in front of:

- API: `api` on port `3000`
- Dashboard: `dashboard` on port `80`

Only the API and dashboard need public access. PostgreSQL and the bot should
remain on the internal Docker network.
