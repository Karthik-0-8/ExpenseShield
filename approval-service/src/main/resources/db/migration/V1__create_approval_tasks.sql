CREATE TABLE IF NOT EXISTS approval_tasks (
    id                      UUID          PRIMARY KEY,
    expense_id              UUID          NOT NULL UNIQUE,
    employee_id             VARCHAR(100)  NOT NULL,
    category                VARCHAR(50)   NOT NULL,
    amount_inr              NUMERIC(12,2) NOT NULL,
    policy_outcome          VARCHAR(20),
    policy_violation_reason TEXT,
    status                  VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    reviewer_comment        TEXT,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT now(),
    decided_at              TIMESTAMPTZ
);

-- expense_id is UNIQUE: the consumer is idempotent, so a redelivered EXPENSE_SUBMITTED event
-- can never create a second task for the same expense.
CREATE INDEX IF NOT EXISTS idx_approval_tasks_status   ON approval_tasks (status);
CREATE INDEX IF NOT EXISTS idx_approval_tasks_employee ON approval_tasks (employee_id);
