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
- The Minecraft plugin bridge is not yet implemented in this milestone.
- The pending reward/ack API is a contract draft; the plugin must persist processed reward IDs locally before this flow can be considered resilient to retries.
- Provider callback verification, transaction creation, admin authentication, player transaction history and deployment automation remain future milestones.
