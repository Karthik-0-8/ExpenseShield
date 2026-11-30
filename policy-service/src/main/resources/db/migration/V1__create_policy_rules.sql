CREATE TABLE IF NOT EXISTS policy_rules (
    id              UUID         PRIMARY KEY,
    category        VARCHAR(50)  NOT NULL,
    max_amount_inr  NUMERIC(12,2) NOT NULL,
    active          BOOLEAN      NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_policy_category UNIQUE (category)
);
