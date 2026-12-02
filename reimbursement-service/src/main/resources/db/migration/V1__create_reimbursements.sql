CREATE TABLE IF NOT EXISTS reimbursements (
    id                 UUID          PRIMARY KEY,
    expense_id         UUID          NOT NULL UNIQUE,
    employee_id        VARCHAR(100)  NOT NULL,
    amount_inr         NUMERIC(12,2) NOT NULL,
    payment_reference  VARCHAR(100)  NOT NULL UNIQUE,
    status             VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    approval_id        UUID,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    processed_at       TIMESTAMPTZ
);

-- expense_id is UNIQUE so a redelivered APPROVAL_APPROVED event can never create a second
-- reimbursement for the same expense; payment_reference is UNIQUE as a generated payment id.
CREATE INDEX IF NOT EXISTS idx_reimbursements_status   ON reimbursements (status);
CREATE INDEX IF NOT EXISTS idx_reimbursements_employee ON reimbursements (employee_id);
