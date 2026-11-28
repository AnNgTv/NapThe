import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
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

app.disable("x-powered-by");
app.use(helmet());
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
    payments: { card: false, bank_transfer: false },
    notice: "Payment provider is not configured yet."
  });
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

// Website payment submission stays disabled until an official provider adapter,
// signed callback verification and idempotent transaction flow are implemented.
app.post("/api/v1/topups", (_req, res) => {
  res.status(503).json({
    error: "payments_unavailable",
    message: "This server has not enabled a verified payment provider."
  });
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
