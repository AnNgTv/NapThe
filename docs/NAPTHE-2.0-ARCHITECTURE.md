# NapThe 2.0 Architecture

## Product model

NapThe is a self-hosted product. Each Minecraft server owner deploys one independent instance:

- One Minecraft plugin installation.
- One website deployment.
- One backend/API deployment.
- One database.
- One set of payment-provider credentials and one private plugin token.

There is no shared public tenant database in the default deployment. A server owner controls their own domain, hosting, database and provider account.

## Request flow

1. A player opens that server's website and submits a top-up request.
2. The website sends the request to that server's backend over HTTPS.
3. The backend validates the request and creates a transaction with a unique internal ID.
4. A payment-provider adapter sends the request using credentials stored only on the backend.
5. The backend verifies the provider's callback/signature using the provider's documented protocol.
6. The backend records the provider result in a database transaction. A unique provider transaction ID prevents duplicate processing.
7. The plugin makes an authenticated outbound request to fetch/acknowledge pending rewards, then executes the configured Minecraft reward on the server thread.
8. The backend marks the reward as delivered only after the plugin acknowledges it.

The Minecraft server should not need an inbound public port. The plugin connects outbound to the backend.

## Security requirements

- HTTPS for every public website/API endpoint.
- Never put provider API keys, callback secrets or plugin tokens in frontend JavaScript.
- Never log card PINs, serials, authorization headers or callback secrets.
- Verify provider callback signatures according to the provider's official documentation. Never trust a callback merely because it contains status=success.
- Make transaction processing idempotent with unique transaction IDs and database constraints.
- Validate player names, allowed denominations, request sizes and rate limits.
- Store passwords/tokens as hashes where they only need to be verified; keep operational secrets in environment variables.
- Use a separate random plugin token for each server instance and support token rotation.
- Restrict admin endpoints and use secure authentication.

## Suggested API surface

Public:
- GET /api/v1/server - public server name, branding and enabled payment methods.
- GET /api/v1/leaderboard?period=weekly - public ranking.
- POST /api/v1/topups - create a top-up request; only enabled after a provider adapter is implemented and verified.
- GET /api/v1/topups/:id - retrieve the player's transaction status using an appropriate ownership proof.

Plugin-authenticated:
- GET /api/v1/plugin/rewards/pending - retrieve confirmed, undelivered rewards.
- POST /api/v1/plugin/rewards/:id/ack - acknowledge a reward after execution.
- GET /api/v1/plugin/health - report plugin connection status.

Admin-authenticated:
- Manage server branding, conversion rules, reward commands, provider settings and transaction records.

## Implementation milestones

1. Foundation and safety: isolate development on a feature branch, disable the fake web submit endpoint and unverified legacy callback, document the self-hosted model.
2. Backend core: database migrations, server configuration, transaction state machine, plugin authentication and health checks.
3. Website: responsive per-server top-up page, transaction status, history and leaderboard.
4. Provider integration: implement only against current official provider documentation; verify callback signatures and idempotency.
5. Plugin bridge: initial outbound polling/acknowledgement adapter is implemented; durable exactly-once reward delivery, lease/recovery design, reconnect/backoff tuning and token rotation remain.
6. Admin and release: protected dashboard, deployment templates, tests, migration guide and release packaging.

## Current limitations

The existing repository is a prototype. The old /submit handler returned a fake success response and the old callback handler rewarded players based on unverified query parameters. Both paths are disabled. The plugin now has an initial asynchronous polling bridge: it receives confirmed reward rows and runs configured Bukkit commands on the main thread, then acknowledges them. Delivery is currently at-least-once, not exactly-once: a crash or failed acknowledgement after command execution can cause a retry. Use idempotent reward commands and do not connect real payments until durable duplicate protection is implemented.

No production website payment flow is enabled. Provider callback verification, transaction creation, admin authentication and player transaction history remain unfinished.
