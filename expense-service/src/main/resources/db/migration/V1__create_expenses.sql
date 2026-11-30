CREATE TABLE IF NOT EXISTS expenses (
    id                      UUID          PRIMARY KEY,
    employee_id             VARCHAR(100)  NOT NULL,
    category                VARCHAR(50)   NOT NULL,
    amount_inr              NUMERIC(12,2) NOT NULL,
    description             TEXT          NOT NULL,
    receipt_reference       VARCHAR(200)  NOT NULL,
    status                  VARCHAR(30)   NOT NULL DEFAULT 'DRAFT',
    policy_outcome          VARCHAR(20),
    policy_violation_reason TEXT,
    submitted_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_employee ON expenses (employee_id);
CREATE INDEX IF NOT EXISTS idx_expenses_status    ON expenses (status);
