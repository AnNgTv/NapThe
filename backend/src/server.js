import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import pg from "pg";

const { Pool } = pg;
const required = ["DATABASE_URL", "PLUGIN_TOKEN"];
for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}
if (process.env.PLUGIN_TOKEN.length < 32) {
  throw new Error("PLUGIN_TOKEN must contain at least 32 characters.");
}
if (process.env.ADMIN_API_TOKEN && process.env.ADMIN_API_TOKEN.length < 32) {
  throw new Error("ADMIN_API_TOKEN must contain at least 32 characters when configured.");
}

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: true } : undefined,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, "../public");
const adapterPath = process.env.PAYMENT_ADAPTER_MODULE
  ? path.resolve(here, "..", process.env.PAYMENT_ADAPTER_MODULE)
  : null;
let paymentAdapter = null;

app.disable("x-powered-by");
app.use(helmet());
app.use("/api/v1/providers/", express.raw({ type: "*/*", limit: "32kb" }));
app.use(express.json({ limit: "16kb", strict: true }));
app.use("/api/", rateLimit({
  windowMs: 60 * 1000,
  limit: 90,
  standardHeaders: "draft-7",
  legacyHeaders: false
}));

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
  if (!process.env.ADMIN_API_TOKEN) return res.status(503).json({ error: "admin_api_not_configured" });
  const token = req.get("authorization")?.replace(/^Bearer\\s+/i, "");
  if (!safeEqual(token, process.env.ADMIN_API_TOKEN)) return res.status(401).json({ error: "unauthorized" });
  next();
}
function requirePlugin(req, res, next) {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!safeEqual(token, process.env.PLUGIN_TOKEN)) {
    return res.status(401).json({ error: "unauthorized" });
  }
  next();
}

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "degraded", database: "unavailable" });
  }
});

app.get("/api/v1/server", (_req, res) => {
  res.set("Cache-Control", "public, max-age=60");
  res.json({
    name: process.env.SERVER_NAME || "Minecraft Server",
    description: process.env.SERVER_DESCRIPTION || "",
    currency: process.env.SERVER_CURRENCY || "VND",
    payments: { enabled: Boolean(paymentAdapter), provider: paymentAdapter?.id || null },
    notice: paymentAdapter ? "Thanh toán qua cổng do quản trị viên cấu hình." : "Quản trị viên chưa cấu hình cổng thanh toán."
  });
});

app.get("/api/v1/events/active", async (req, res, next) => {
  const channel = String(req.query.channel || "bank").toLowerCase();
  if (!["card", "bank"].includes(channel)) return res.status(400).json({ error: "invalid_channel" });
  try {
    const result = await pool.query("SELECT id, name, bonus_percent, starts_at, ends_at FROM topup_events WHERE enabled = TRUE AND starts_at <= NOW() AND ends_at > NOW() AND $1 = ANY(channels) ORDER BY bonus_percent DESC, starts_at DESC LIMIT 1", [channel]);
    res.set("Cache-Control", "no-store");
    res.json({ event: result.rows[0] || null });
  } catch (error) { next(error); }
});
app.post("/api/v1/admin/events", requireAdmin, async (req, res, next) => {
  const name = String(req.body?.name || "").trim();
  const bonus = Number(req.body?.bonus_percent);
  const channels = Array.isArray(req.body?.channels) ? [...new Set(req.body.channels.map(String))] : [];
  const starts = new Date(req.body?.starts_at);
  const ends = new Date(req.body?.ends_at);
  const enabled = req.body?.enabled === true;
  if (!name || name.length > 100 || !Number.isFinite(bonus) || bonus < 0 || bonus > 500 || !channels.length || channels.some(c => !["card", "bank"].includes(c)) || !Number.isFinite(starts.getTime()) || !Number.isFinite(ends.getTime()) || ends <= starts) return res.status(400).json({ error: "invalid_event" });
  try {
    const id = crypto.randomUUID();
    const result = await pool.query("INSERT INTO topup_events (id, name, bonus_percent, channels, starts_at, ends_at, enabled) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, name, bonus_percent, channels, starts_at, ends_at, enabled", [id, name, bonus, channels, starts, ends, enabled]);
    res.status(201).json({ event: result.rows[0] });
  } catch (error) { next(error); }
});
app.get("/api/v1/admin/events", requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.query("SELECT id, name, bonus_percent, channels, starts_at, ends_at, enabled FROM topup_events ORDER BY created_at DESC LIMIT 100");
    res.json({ events: result.rows });
  } catch (error) { next(error); }
});
app.patch("/api/v1/admin/events/:id", requireAdmin, async (req, res, next) => {
  if (typeof req.body?.enabled !== "boolean") return res.status(400).json({ error: "enabled_boolean_required" });
  try {
    const result = await pool.query("UPDATE topup_events SET enabled = $2 WHERE id = $1 RETURNING id, name, bonus_percent, channels, starts_at, ends_at, enabled", [req.params.id, req.body.enabled]);
    if (!result.rowCount) return res.status(404).json({ error: "event_not_found" });
    res.json({ event: result.rows[0] });
  } catch (error) { next(error); }
});
app.get("/api/v1/leaderboard", async (req, res, next) => {
  const period = String(req.query.period || "all").toLowerCase();
  const intervals = {
    day: "1 day",
    week: "7 days",
    month: "30 days"
  };
  if (period !== "all" && !Object.hasOwn(intervals, period)) {
    return res.status(400).json({ error: "period must be day, week, month or all" });
  }

  try {
    const values = [];
    let dateFilter = "";
    if (period !== "all") {
      values.push(intervals[period]);
      dateFilter = "AND confirmed_at >= NOW() - ($1::text)::interval";
    }
    const result = await pool.query(
      `SELECT player_name, SUM(reward_points)::bigint AS points,
              COUNT(*)::int AS transactions
         FROM topups
        WHERE status = 'confirmed' AND confirmed_at IS NOT NULL ${dateFilter}
        GROUP BY player_name
        ORDER BY SUM(reward_points) DESC, player_name ASC
        LIMIT 10`,
      values
    );
    res.set("Cache-Control", "public, max-age=30");
    res.json({ period, entries: result.rows });
  } catch (error) {
    next(error);
  }
});

// Generic provider adapter contract: no payment company is hard-coded here.
// Each server owner installs and configures a trusted adapter on their backend.
app.post("/api/v1/topups", async (req, res, next) => {
  if (!paymentAdapter) {
    return res.status(503).json({ error: "payments_unavailable", message: "No payment adapter is configured." });
  }
  const playerName = String(req.body?.player_name || "");
  const channel = String(req.body?.channel || "bank").toLowerCase();
  const nominalAmount = Number(req.body?.amount);
  if (!/^[A-Za-z0-9_]{1,16}$/.test(playerName) || !["card", "bank"].includes(channel) ||
      !Number.isSafeInteger(nominalAmount) || nominalAmount <= 0 ||
      nominalAmount > Number(process.env.MAX_TOPUP_AMOUNT || 5000000)) {
    return res.status(400).json({ error: "invalid_topup_request" });
  }

  const id = crypto.randomUUID();
  const transferContent = paymentAdapter.id === "sepay"
    ? `NAP${crypto.randomBytes(10).toString("hex").toUpperCase()}`
    : null;
  try {
    await pool.query(
      `INSERT INTO topups (id, player_name, provider, nominal_amount, channel, transfer_content)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, playerName, paymentAdapter.id, nominalAmount, channel, transferContent]
    );
    const checkout = await paymentAdapter.createPayment({
      transactionId: id,
      playerName,
      nominalAmount,
      currency: process.env.SERVER_CURRENCY || "VND",
      returnUrl: process.env.PAYMENT_RETURN_URL || null,
      transferContent
    });
    if (!checkout || typeof checkout.checkoutUrl !== "string" ||
        !checkout.checkoutUrl.startsWith("https://")) {
      throw new Error("Adapter must return an HTTPS checkoutUrl.");
    }
    await pool.query(
      "UPDATE topups SET payment_url = $2, provider_reference = $3 WHERE id = $1",
      [id, checkout.checkoutUrl, checkout.providerReference || null]
    );
    res.status(201).json({
      id,
      checkout_url: checkout.checkoutUrl,
      payment_details: checkout.paymentDetails || null,
      status: "pending"
    });
  } catch (error) {
    await pool.query("UPDATE topups SET status = 'failed' WHERE id = $1 AND status = 'pending'", [id]).catch(() => {});
    next(error);
  }
});

app.post("/api/v1/providers/:provider/webhook", async (req, res, next) => {
  if (!paymentAdapter || req.params.provider !== paymentAdapter.id) {
    return res.status(404).json({ error: "provider_not_found" });
  }
  try {
    const context = { rawBody: req.body, headers: req.headers, query: req.query };
    const verified = await paymentAdapter.verifyWebhook(context);
    if (verified !== true) return res.status(401).json({ error: "invalid_provider_signature" });

    const event = await paymentAdapter.parseWebhook(context);
    if (event?.transferContent && !event.transactionId) {
      const matched = await pool.query(
        "SELECT id FROM topups WHERE transfer_content = $1 AND provider = $2 LIMIT 1",
        [event.transferContent, paymentAdapter.id]
      );
      if (!matched.rowCount) return res.status(404).json({ error: "transfer_reference_not_found" });
      event.transactionId = matched.rows[0].id;
    }
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!event || !uuidPattern.test(String(event.transactionId || "")) ||
        !["confirmed", "failed"].includes(event.status)) {
      return res.status(400).json({ error: "invalid_provider_event" });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const current = await client.query(
        "SELECT id, status, provider_transaction_id, credited_amount, nominal_amount, channel FROM topups WHERE id = $1 AND provider = $2 FOR UPDATE",
        [event.transactionId, paymentAdapter.id]
      );
      if (!current.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "transaction_not_found" });
      }
      if (current.rows[0].status === "confirmed") {
        const sameEvent = event.status === "confirmed" &&
          String(current.rows[0].provider_transaction_id) === String(event.providerTransactionId || "") &&
          Number(current.rows[0].credited_amount) === Number(event.creditedAmount);
        await client.query("COMMIT");
        if (sameEvent) return res.json({ accepted: true, duplicate: true });
        return res.status(409).json({ error: "transaction_already_finalized" });
      }
      if (current.rows[0].status === "failed") {
        await client.query("COMMIT");
        if (event.status === "failed") return res.json({ accepted: true, duplicate: true });
        return res.status(409).json({ error: "transaction_already_failed" });
      }
      if (event.status === "failed") {
        await client.query(
          "UPDATE topups SET status = 'failed' WHERE id = $1 AND status = 'pending'",
          [event.transactionId]
        );
      } else {
        const creditedAmount = Number(event.creditedAmount);
        const providerTransactionId = String(event.providerTransactionId || "");
        if (!Number.isSafeInteger(creditedAmount) || creditedAmount <= 0 || creditedAmount !== Number(current.rows[0].nominal_amount) ||
            !providerTransactionId || providerTransactionId.length > 160) {
          await client.query("ROLLBACK");
          return res.status(400).json({ error: "invalid_confirmed_event" });
        }
        const conversionRate = Number(process.env.POINTS_PER_VND || 0.01);
        const basePoints = Math.floor(creditedAmount * conversionRate);
        const activeEventResult = await client.query("SELECT id, bonus_percent FROM topup_events WHERE enabled = TRUE AND starts_at <= NOW() AND ends_at > NOW() AND $1 = ANY(channels) ORDER BY bonus_percent DESC, starts_at DESC LIMIT 1", [current.rows[0].channel]);
        const activeEvent = activeEventResult.rows[0] || null;
        const bonusPoints = activeEvent ? Math.floor(basePoints * Number(activeEvent.bonus_percent) / 100) : 0;
        const points = basePoints + bonusPoints;
        if (!Number.isFinite(conversionRate) || conversionRate < 0 ||
            !Number.isSafeInteger(points) || points < 0) {
          await client.query("ROLLBACK");
          return res.status(400).json({ error: "invalid_reward_conversion" });
        }
        await client.query(
          `UPDATE topups SET status = 'confirmed', provider_transaction_id = $2,
             credited_amount = $3, base_reward_points = $4, event_id = $5,
             event_bonus_points = $6, reward_points = $7, confirmed_at = NOW()
           WHERE id = $1 AND status = 'pending'`,
          [event.transactionId, providerTransactionId, creditedAmount, basePoints, activeEvent?.id || null, bonusPoints, points]
        );
      }
      await client.query("COMMIT");
      res.json({ accepted: true });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    next(error);
  }
});

app.get("/api/v1/plugin/health", requirePlugin, (_req, res) => {
  res.json({ status: "connected" });
});

app.get("/api/v1/plugin/rewards/pending", requirePlugin, async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, player_name, reward_points, credited_amount, confirmed_at
         FROM topups
        WHERE status = 'confirmed' AND reward_delivered = FALSE
        ORDER BY confirmed_at ASC
        LIMIT 50`
    );
    res.json({ rewards: result.rows });
  } catch (error) {
    next(error);
  }
});

app.post("/api/v1/plugin/rewards/:id/ack", requirePlugin, async (req, res, next) => {
  const id = String(req.params.id || "");
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(id)) {
    return res.status(400).json({ error: "invalid_reward_id" });
  }

  try {
    const result = await pool.query(
      `UPDATE topups
          SET reward_delivered = TRUE
        WHERE id = $1 AND status = 'confirmed' AND reward_delivered = FALSE
        RETURNING id`,
      [id]
    );
    if (result.rowCount > 0) {
      return res.json({ acknowledged: true, already_acknowledged: false, id });
    }

    const existing = await pool.query(
      `SELECT id FROM topups
        WHERE id = $1 AND status = 'confirmed' AND reward_delivered = TRUE`,
      [id]
    );
    if (existing.rowCount > 0) {
      return res.json({ acknowledged: true, already_acknowledged: true, id });
    }
    return res.status(404).json({ error: "reward_not_found_or_not_confirmed" });
  } catch (error) {
    next(error);
  }
});

app.use(express.static(publicDir, {
  extensions: ["html"],
  index: "index.html",
  maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
}));

app.use((error, _req, res, _next) => {
  // Do not leak SQL errors, secrets or request payloads to clients.
  console.error("Request failed:", error.message);
  res.status(500).json({ error: "internal_server_error" });
});

async function start() {
  if (adapterPath) {
    const loaded = await import(pathToFileURL(adapterPath).href);
    paymentAdapter = loaded.default;
    if (!paymentAdapter || !/^[a-z0-9_-]{2,40}$/.test(paymentAdapter.id || "") ||
        typeof paymentAdapter.createPayment !== "function" ||
        typeof paymentAdapter.verifyWebhook !== "function" ||
        typeof paymentAdapter.parseWebhook !== "function") {
      throw new Error("Payment adapter must export id, createPayment, verifyWebhook and parseWebhook.");
    }
    console.log("Payment adapter loaded:", paymentAdapter.id);
  } else {
    console.log("No payment adapter configured; website payments remain disabled.");
  }
  const schema = await fs.readFile(path.join(here, "schema.sql"), "utf8");
  await pool.query(schema);
  app.listen(port, host, () => {
    console.log(`NapThe backend listening on ${host}:${port}`);
  });
}

start().catch(async (error) => {
  console.error("NapThe backend failed to start:", error.message);
  await pool.end();
  process.exit(1);
});

process.on("SIGTERM", async () => {
  await pool.end();
  process.exit(0);
});
