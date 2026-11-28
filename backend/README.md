# NapThe 2.0 Backend (foundation)

This directory contains the first self-hosted backend and website foundation. Deploy one copy per Minecraft server. It is not yet a production payment gateway.

## Requirements

- Node.js 20+
- PostgreSQL 14+
- HTTPS termination at the hosting platform or reverse proxy

## Run locally

1. Copy .env.example to .env.
2. Set DATABASE_URL, PGSSL and a unique PLUGIN_TOKEN of at least 32 characters.
3. Run npm install.
4. Run npm run check.
5. Run npm start.
6. Open http://localhost:3000.

The backend creates its initial tables at startup. Use a separate database for each server instance.

## Current endpoints

- GET /health
- GET /api/v1/server
- GET /api/v1/leaderboard?period=day|week|month|all
- GET /api/v1/plugin/health (Bearer plugin token)
- GET /api/v1/plugin/rewards/pending (Bearer plugin token)
- POST /api/v1/plugin/rewards/:id/ack (Bearer plugin token)

POST /api/v1/topups intentionally returns HTTP 503 until a payment provider adapter and callback verification are implemented. Do not advertise card or bank payments as enabled yet.

## Important

- Keep .env private and out of Git.
- Use HTTPS in production.
- Give every server its own plugin token and database.
- The Minecraft plugin bridge polls pending rewards asynchronously and dispatches configured Bukkit reward commands on the server main thread.
- Configure `backend.enabled`, `backend.url` and the per-server `backend.token` in `plugins/NapThe/config.yml`. Use HTTPS outside localhost.
- Polling is at-least-once: if commands run but the acknowledgement request fails or the server crashes, a reward may be offered again. Use idempotent reward commands or a points system that supports transaction IDs before enabling real payments.
- Do not enable the bridge for real-money transactions until provider callback verification and durable duplicate protection have been completed.
- Provider callback verification, transaction creation, admin authentication, player transaction history and deployment automation remain future milestones.
