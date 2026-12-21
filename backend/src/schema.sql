CREATE TABLE IF NOT EXISTS topups (
    id TEXT PRIMARY KEY,
    player_name VARCHAR(16) NOT NULL,
    provider VARCHAR(40) NOT NULL,
    provider_transaction_id VARCHAR(160) UNIQUE,
    provider_reference VARCHAR(160),
    payment_url TEXT,
    nominal_amount BIGINT NOT NULL CHECK (nominal_amount > 0),
    credited_amount BIGINT NOT NULL DEFAULT 0 CHECK (credited_amount >= 0),
    reward_points BIGINT NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
    status VARCHAR(16) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'failed')),
    reward_delivered BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ
);

ALTER TABLE topups ADD COLUMN IF NOT EXISTS provider_reference VARCHAR(160);
ALTER TABLE topups ADD COLUMN IF NOT EXISTS payment_url TEXT;

CREATE INDEX IF NOT EXISTS idx_topups_leaderboard
    ON topups (status, confirmed_at DESC, player_name);

CREATE INDEX IF NOT EXISTS idx_topups_pending_rewards
    ON topups (status, reward_delivered, confirmed_at);

-- Configurable owner-managed top-up campaigns. Bonus values are snapshotted per transaction.
CREATE TABLE IF NOT EXISTS topup_events (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    bonus_percent NUMERIC(5,2) NOT NULL CHECK (bonus_percent >= 0 AND bonus_percent <= 500),
    channels TEXT[] NOT NULL DEFAULT ARRAY['card','bank']::TEXT[],
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at > starts_at),
    CHECK (channels <@ ARRAY['card','bank']::TEXT[])
);

ALTER TABLE topups ADD COLUMN IF NOT EXISTS channel VARCHAR(12) NOT NULL DEFAULT 'card';
ALTER TABLE topups ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES topup_events(id);
ALTER TABLE topups ADD COLUMN IF NOT EXISTS base_reward_points BIGINT NOT NULL DEFAULT 0;
ALTER TABLE topups ADD COLUMN IF NOT EXISTS event_bonus_points BIGINT NOT NULL DEFAULT 0;
ALTER TABLE topups ADD COLUMN IF NOT EXISTS transfer_content VARCHAR(120);
ALTER TABLE topups ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_topup_events_active ON topup_events (enabled, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_topups_channel_event ON topups (channel, event_id, confirmed_at DESC);
