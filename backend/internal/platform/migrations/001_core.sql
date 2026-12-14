CREATE TABLE civora_users (
    id            text PRIMARY KEY,
    username      text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9][a-z0-9._-]{2,59}$'),
    display_name  text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 100),
    role          text NOT NULL CHECK (role IN ('warga','komunitas','petugas','admin')),
    agency_id     text NOT NULL DEFAULT '',
    district      text NOT NULL DEFAULT '' CHECK (char_length(district) <= 100),
    password_hash text NOT NULL,
    enabled       boolean NOT NULL DEFAULT true,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT civora_agency_scope CHECK (
        (role = 'petugas' AND agency_id IN ('dpu','dishub','dlh','disperkim','disdukcapil','dinkes','bapenda','dpmptsp'))
        OR (role <> 'petugas' AND agency_id = '')
    )
);
CREATE INDEX civora_active_assignments ON civora_users(role,agency_id,district) WHERE enabled;

CREATE TABLE civora_sessions (
    token_hash bytea PRIMARY KEY CHECK(octet_length(token_hash) = 32),
    user_id    text NOT NULL REFERENCES civora_users(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX civora_session_owner ON civora_sessions (user_id,created_at DESC);
CREATE INDEX civora_session_expiry ON civora_sessions (expires_at);

CREATE TABLE civora_rate_limits (
    fingerprint bytea PRIMARY KEY CHECK (octet_length(fingerprint) = 32),
    hits integer NOT NULL CHECK(hits > 0),
    expires_at timestamptz NOT NULL
);
CREATE INDEX civora_rate_expiry ON civora_rate_limits (expires_at);

-- Domain aggregates are versioned in Go, not browser state snapshots. Store one
-- independently keyed object per unit, including separately addressed attachments.
CREATE TABLE civora_records (
    bucket text NOT NULL CHECK (octet_length(bucket) BETWEEN 1 AND 160),
    record_key text NOT NULL CHECK (octet_length(record_key) BETWEEN 1 AND 400),
    body jsonb NOT NULL CHECK (octet_length(body::text) <= 16777216),
    revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (bucket,record_key)
);
CREATE TABLE civora_notifications (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES civora_users(id) ON DELETE CASCADE,
    title text NOT NULL,
    message text NOT NULL,
    link text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    read_at timestamptz
);
CREATE INDEX civora_inbox ON civora_notifications(user_id,created_at DESC,id DESC);
